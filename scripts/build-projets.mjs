// Génère les pages de projets (projets/*.html), le plan du site (sitemap.xml) et robots.txt
// à partir de data/projets.mjs. Lancer : npm run projets
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMAINES, PROJETS } from '../data/projets.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://portefolio-aboubacrs-projects.vercel.app';
const NOM = 'KABORE Aboubacar Sany';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const domaine = (id) => DOMAINES.find((d) => d.id === id).titre;
const vtName = (p) => `projet-${p.slug}`;

// Dimensions d'un JPEG (lecture du marqueur SOF), pour réserver la place de l'image et éviter les sauts de mise en page.
function jpegSize(file) {
  const b = readFileSync(file);
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  throw new Error('Dimensions introuvables : ' + file);
}

// Titre découpé mot par mot (animation d'apparition en CSS, sans JavaScript).
const splitWords = (t) => t.split(/\s+/).map((w, i) => `<span class="w" style="--i:${i}"><span>${esc(w)}</span></span>`).join(' ');

const head = ({ title, description, path, image }) => `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}${image || '/assets/images/bouba.jpeg'}">
<link rel="icon" href="/assets/images/ak-monogram.svg" type="image/svg+xml">
<script>
  (function () {
    var d = document.documentElement, t = null;
    try { t = localStorage.getItem('theme'); } catch (e) {}
    if (t !== 'clair' && t !== 'sombre') t = matchMedia('(prefers-color-scheme: light)').matches ? 'clair' : 'sombre';
    d.setAttribute('data-theme', t);
  })();
</script>
<link rel="stylesheet" href="/assets/css/theme.css">
<link rel="stylesheet" href="/assets/css/projets.css">
<script src="/assets/js/theme.js" defer></script>
</head>
<body>
<a class="skip" href="#contenu">Aller au contenu</a>
<header class="top">
  <a class="back" href="/#realisations"><span aria-hidden="true">←</span> Accueil</a>
  <nav class="top-nav" aria-label="Navigation">
    <a href="/projets/">Tous les projets</a>
    <a href="/#contact">Contact</a>
  </nav>
  <button class="icon-btn theme-btn" type="button" aria-label="Changer de mode (clair ou sombre)">
    <svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
    <svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
  </button>
</header>
`;

const footer = () => `<footer class="foot">
  <nav aria-label="Tous les projets">
    <h2>Projets</h2>
    <ul>
${PROJETS.map((p) => `      <li><a href="/projets/${p.slug}.html">${esc(p.titre)}</a></li>`).join('\n')}
    </ul>
  </nav>
  <p><a href="/">Accueil</a> · <a href="/#contact">Contact</a> · <a href="/assets/images/Curriculum_Vitae.pdf" download>CV</a></p>
  <p>© 2026 ${NOM} · Ouagadougou</p>
</footer>
</body>
</html>
`;

function pageProjet(p, i) {
  const prev = PROJETS[(i - 1 + PROJETS.length) % PROJETS.length];
  const next = PROJETS[(i + 1) % PROJETS.length];
  const file = p.image || p.logo;
  const img = file ? { src: `/assets/images/projets/${file}`, ...jpegSize(join(ROOT, 'assets/images/projets', file)) } : null;
  const facts = [['Client', p.client], ['Pays', p.pays], ['Domaine', domaine(p.domaine)]].filter(([, v]) => v);
  let d = 0; const delay = () => `style="--d:${(d++ * 0.08 + 0.25).toFixed(2)}s"`;
  return head({
    title: `${p.titre} — ${p.sousTitre} · ${NOM}`,
    description: `${p.mission} ${p.impact}`,
    path: `/projets/${p.slug}.html`,
    image: img?.src,
  }) + `
<main id="contenu" class="page">
  <nav class="crumbs rise" ${delay()} aria-label="Fil d'Ariane"><a href="/">Accueil</a> <span aria-hidden="true">/</span> <a href="/projets/">Projets</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(p.titre)}</span></nav>
  <p class="eyebrow rise" ${delay()}>${esc(domaine(p.domaine))}</p>
  <h1 class="title" style="view-transition-name: ${vtName(p)}" aria-label="${esc(p.titre)}">${splitWords(p.titre)}</h1>
  <p class="subtitle rise" ${delay()}>${esc(p.sousTitre)}</p>
  <dl class="facts rise" ${delay()}>
${facts.map(([k, v]) => `    <div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('\n')}
  </dl>
${img && p.image ? `  <figure class="shot rise" ${delay()}>
    <img src="${img.src}" alt="Page d'accueil publique de ${esc(p.titre)}" width="${img.w}" height="${img.h}">
    <figcaption>Page d'accueil publique de la plateforme.</figcaption>
  </figure>
` : ''}${img && !p.image ? `  <figure class="shot shot-logo rise" ${delay()}>
    <img src="${img.src}" alt="Logo du client : ${esc(p.client)}" width="${img.w}" height="${img.h}">
    <figcaption>Logo du client : ${esc(p.client)}.</figcaption>
  </figure>
` : ''}  <div class="blocks">
    <section class="block rise" ${delay()}>
      <h2>Mission</h2>
      <p>${esc(p.mission)}</p>
    </section>
    <section class="block rise" ${delay()}>
      <h2>Ce que j'ai réalisé</h2>
      <ul class="done">
${p.realisation.map((r) => `        <li>${esc(r)}</li>`).join('\n')}
      </ul>
    </section>
    <section class="block impact rise" ${delay()}>
      <h2>Impact</h2>
      <p>${esc(p.impact)}</p>
    </section>
${p.stack?.length ? `    <section class="block rise" ${delay()}>
      <h2>Technologies</h2>
      <ul class="chips">
${p.stack.map((t) => `        <li>${esc(t)}</li>`).join('\n')}
      </ul>
    </section>
` : ''}  </div>
  <aside class="cta rise" ${delay()}>
    <p>Vous avez un projet de ce type ?</p>
    <div class="actions">
      <a class="btn btn-primary" href="/#contact">Me contacter</a>
      <a class="btn btn-ghost" href="/assets/images/Curriculum_Vitae.pdf" download>Télécharger le CV</a>
    </div>
  </aside>
  <nav class="pager" aria-label="Autres projets">
    <a rel="prev" href="/projets/${prev.slug}.html"><small>Projet précédent</small>${esc(prev.titre)}</a>
    <a rel="next" href="/projets/${next.slug}.html"><small>Projet suivant</small>${esc(next.titre)}</a>
  </nav>
</main>
` + footer();
}

function pageListe() {
  let d = 0; const delay = () => `style="--d:${(d++ * 0.06 + 0.2).toFixed(2)}s"`;
  return head({
    title: `Réalisations · ${NOM}`,
    description: 'Onze projets en fintech, e-gouvernance, data et web : SMPay, e-BDT-BF, ONI-BF, LANAYA, SIGASPE, Chaîne pénale, ITIE-BF, RRSA (CEDEAO), ZI-DATA, SIG-OQSF-BF et CEPI-CI.',
    path: '/projets/',
  }) + `
<main id="contenu" class="page">
  <nav class="crumbs rise" ${delay()} aria-label="Fil d'Ariane"><a href="/">Accueil</a> <span aria-hidden="true">/</span> <span aria-current="page">Projets</span></nav>
  <h1 class="title" aria-label="Réalisations">${splitWords('Réalisations')}</h1>
  <p class="subtitle rise" ${delay()}>Onze projets, quatre domaines : des plateformes pour le Trésor, la Justice, l'identité nationale, la CEDEAO et la fintech.</p>
${DOMAINES.map((dom) => `  <section class="domain rise" ${delay()} aria-labelledby="d-${dom.id}">
    <h2 id="d-${dom.id}">${esc(dom.titre)}</h2>
    <ul class="grid">
${PROJETS.filter((p) => p.domaine === dom.id).map((p) => `      <li><a class="tile" href="/projets/${p.slug}.html">
        ${p.image ? `<img src="/assets/images/projets/${p.image}" alt="" loading="lazy" width="400" height="225">` : p.logo ? `<img class="logo" src="/assets/images/projets/${p.logo}" alt="" loading="lazy" width="400" height="225">` : `<span class="noimg" aria-hidden="true">${esc(p.titre.slice(0, 2))}</span>`}
        <strong style="view-transition-name: ${vtName(p)}">${esc(p.titre)}</strong>
        <span>${esc(p.sousTitre)}</span>
      </a></li>`).join('\n')}
    </ul>
  </section>`).join('\n')}
</main>
` + footer();
}

mkdirSync(join(ROOT, 'projets'), { recursive: true });
PROJETS.forEach((p, i) => writeFileSync(join(ROOT, 'projets', `${p.slug}.html`), pageProjet(p, i)));
writeFileSync(join(ROOT, 'projets', 'index.html'), pageListe());

const urls = ['/', '/projets/', ...PROJETS.map((p) => `/projets/${p.slug}.html`)];
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync(join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`${PROJETS.length} pages de projets, la liste, sitemap.xml et robots.txt générés.`);
