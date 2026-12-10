import { test, expect } from '@playwright/test';
import { PROJETS } from '../data/projets.mjs';

test('chaque page de projet se charge sans erreur', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  for (const p of PROJETS) {
    const res = await page.goto(`/projets/${p.slug}.html`);
    expect(res.status(), p.slug).toBe(200);
    await expect(page.locator('h1')).toHaveText(p.titre);
    await expect(page).toHaveTitle(new RegExp(p.titre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    if (p.image) {
      const ok = await page.locator('.shot img').evaluate((img) => img.complete && img.naturalWidth > 0);
      expect(ok, `image ${p.slug}`).toBe(true);
    }
  }
  expect(errors).toEqual([]);
});

test('la liste mène à chaque projet', async ({ page }) => {
  await page.goto('/projets/');
  const hrefs = await page.locator('main a[href^="/projets/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  for (const p of PROJETS) expect(hrefs).toContain(`/projets/${p.slug}.html`);
});

test("l'accueil renvoie vers chaque page de projet", async ({ page }) => {
  await page.goto('/');
  const hrefs = await page.locator('#realisations a.plink').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs.sort()).toEqual(PROJETS.map((p) => `/projets/${p.slug}.html`).sort());
});

test('le thème choisi est gardé sur les pages de projets', async ({ page }) => {
  await page.goto('/projets/smpay.html');
  const avant = await page.locator('html').getAttribute('data-theme');
  await page.locator('.theme-btn').first().click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', avant ?? '');
  const apres = await page.locator('html').getAttribute('data-theme');
  await page.goto('/projets/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', apres);
});
