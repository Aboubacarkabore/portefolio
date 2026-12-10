import { test, expect } from '@playwright/test';

const URL = '/prototype/';
const SCENES = ['parcours', 'architecture', 'realisations', 'methode', 'contact'];

async function openStory(page) {
  const errors = [], logs = [], pending = new Map();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { logs.push(`${m.type()}: ${m.text()}`); if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => pending.set(r, r.url()));
  page.on('requestfinished', (r) => pending.delete(r));
  page.on('requestfailed', (r) => { logs.push(`échec ${r.url()} ${r.failure()?.errorText}`); pending.delete(r); });
  await page.goto(URL);
  try {
    await page.waitForFunction(() => window.__story?.ready, null, { timeout: 15_000 });
  } catch (err) {
    // Blocage rare et non reproduit : on note l'état pour pouvoir l'expliquer la prochaine fois.
    const cls = await page.evaluate(() => document.documentElement.className).catch(() => '?');
    throw new Error(`La 3D n'a pas démarré. Classes : ${cls}\nRequêtes en attente : ${JSON.stringify([...pending.values()])}\nConsole : ${JSON.stringify(logs)}`, { cause: err });
  }
  return errors;
}

// Part des pixels qui diffèrent nettement du fond dans une capture d'écran (on analyse l'image, pas le tampon WebGL).
async function drawnPixelRatio(page, clip) {
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    const [br, bgG, bb] = [1, 3, 5].map((k) => parseInt(bg.slice(k, k + 2), 16));
    let drawn = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - br) + Math.abs(d[i + 1] - bgG) + Math.abs(d[i + 2] - bb) > 90) drawn++;
    return drawn / (d.length / 4);
  }, png);
}

test('la 3D démarre sans erreur', async ({ page }) => {
  const errors = await openStory(page);
  await expect(page.locator('html')).toHaveClass(/anim/);
  await expect(page.locator('#scene-canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('le portrait 3D est réellement dessiné', async ({ page }) => {
  await openStory(page);
  await page.waitForTimeout(2500); // fin de l'introduction
  const vp = page.viewportSize();
  const mobile = vp.width < 860;
  const clip = mobile
    ? { x: 0, y: 80, width: vp.width, height: vp.height * 0.4 }
    : { x: vp.width * 0.55, y: 150, width: vp.width * 0.45, height: 600 };
  expect(await drawnPixelRatio(page, clip)).toBeGreaterThan(0.15);
});

test('le défilement fait apparaître chaque scène', async ({ page }) => {
  await openStory(page);
  for (const id of SCENES) {
    await page.evaluate((id) => {
      const stops = { parcours: 1.7, architecture: 1.5, realisations: 0.75, methode: 1.3, contact: 1 };
      scrollTo(0, document.getElementById(id).offsetTop + stops[id] * innerHeight);
    }, id);
    await page.waitForTimeout(2200); // le scrub rattrape le défilement
    const heading = page.locator(`#${id} h2`);
    await expect(heading).toBeInViewport();
    const visible = await heading.evaluate((h) => {
      const o = (el) => +getComputedStyle(el).opacity;
      return o(h.closest('.panel')) > 0.95 && o(h.querySelector('.w > span') || h) > 0.95;
    });
    expect(visible, `titre visible dans ${id}`).toBe(true);
  }
});

test('le menu fait défiler jusqu\'à chaque scène', async ({ page, isMobile }) => {
  await openStory(page);
  for (const id of SCENES) {
    if (isMobile) await page.locator('.menu-btn').click();
    const link = page.locator(`.nav a[data-nav="${id}"]`);
    await expect(link).toHaveAttribute('href', `#${id}`); // vrai lien : Ctrl/Cmd + clic fonctionne
    await link.click();
    await page.waitForTimeout(3600);
    await expect(page.locator(`#${id} h2`)).toBeInViewport();
    await expect(link).toHaveClass(/active/);
  }
});

test('version simplifiée si le mouvement est réduit', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL);
  await expect(page.locator('html')).toHaveClass(/static/);
  await expect(page.locator('#scene-canvas')).toBeHidden();
  await expect(page.locator('#accueil .static-logo')).toBeVisible();
  for (const id of SCENES) await expect(page.locator(`#${id} h2`)).toBeVisible();
  await ctx.close();
});

test('version simplifiée avec message si WebGL est absent', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) {
      return /webgl/.test(type) ? null : orig.call(this, type, ...a);
    };
  });
  await page.goto(URL);
  await expect(page.locator('html')).toHaveClass(/no-webgl/);
  await expect(page.locator('.notice')).toBeVisible();
  await expect(page.locator('#contact h2')).toBeAttached();
});

test('changement de mode clair / sombre mémorisé', async ({ page }) => {
  await openStory(page);
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.locator('.theme-btn').click();
  const after = before === 'clair' ? 'sombre' : 'clair';
  await expect(html).toHaveAttribute('data-theme', after);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(after);
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', after);
});

test('le formulaire de contact envoie le message', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Sur mobile, la scène contact propose les boutons ; le formulaire est sur ordinateur.');
  await page.route('https://formsubmit.co/ajax/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":"true"}' }));
  await openStory(page);
  await page.locator('.nav a[data-nav="contact"]').click();
  await page.waitForTimeout(3600);
  await page.fill('input[name="nom"]', 'Test Recruteur');
  await page.fill('input[name="email"]', 'test@example.com');
  await page.fill('textarea[name="message"]', 'Bonjour, test automatique.');
  await page.locator('.contact-form button[type="submit"]').click();
  await expect(page.locator('.form-status')).toContainText('Merci');
});
