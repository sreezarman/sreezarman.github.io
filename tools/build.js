// Converts the Claude Design boards into a static site.
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const DESIGN = path.join(__dirname, 'design');
const OUT = process.argv[2] || path.join(__dirname, '..', 'site-build');
const SITE = 'https://sreezarman.github.io';
const CAL = 'https://calendly.com/sreezarman/free-30-min-google-ads-account-scan';
const CONTACT = process.env.SITE_CONTACT || ''; // set by the site owner; email links are dropped when empty
const LINKEDIN = 'https://www.linkedin.com/in/arman01/';
const RECS = 'https://www.linkedin.com/in/arman01/details/recommendations/';
const HIDE_WORKFLOWS = true; // AI Workflows page is hidden until its forms are connected
const UPWORK = 'https://www.upwork.com/freelancers/~01d7b6cf6fdaa5513d';
const HEADSHOT = '/assets/img/arman.jpg';
const IMAGES = JSON.parse(fs.readFileSync(path.join(__dirname, 'images.json'), 'utf8'));

const CASES = {
  'Case-88K-Tracking': 'server-side-tracking',
  'Case-Medical-Scaling': 'medical-ad-spend',
  'Case-Event-Automation': 'event-listing-automation',
  'Case-Retargeting-14x': 'email-retargeting-campaign',
  'Case-Viral-Scaling': 'viral-ecommerce-scaling',
  'Case-Holiday-Campaign': 'omnichannel-holiday-campaign',
  'Case-Event-Lead-Gen': 'personalized-event-lead-gen',
  'Case-Real-Estate': 'real-estate-lead-gen',
  'Case-Looker-Dashboards': 'looker-studio-dashboards',
  'Case-Shopify-Migration': 'ror-to-shopify-migration',
};
const ROUTES = {
  Main: '/', 'Home-Mobile': '/', Services: '/services/', Results: '/results/',
  'AI-Workflows': '/ai-workflows/', About: '/about/', Book: '/book/',
};
for (const [k, v] of Object.entries(CASES)) ROUTES[k] = `/projects/${v}/`;
const route = (board) => ROUTES[board] || ROUTES[board.replace(/-Mobile$/, '')];

const read = (b) => fs.readFileSync(path.join(DESIGN, b + '.dc.html'), 'utf8');
const bodyOf = (t) => t.match(/<\/helmet>([\s\S]*?)<\/x-dc>/)[1];
const scriptOf = (t) => t.match(/data-dc-script[^>]*>([\s\S]*?)<\/script>/)[1];
const cssOf = (t) => t.match(/<style>([\s\S]*?)<\/style>/)[1];

const RUNTIME = `
class DCLogic{constructor(p){this.props=p||{};this.state={}}setState(o){Object.assign(this.state,o);window.__dcRender&&window.__dcRender()}}
`;
const CLIENT = `
(function(){
var C=new Component({});var vals={};
function tpl(s){return s.replace(/\\{\\{(\\w+)\\}\\}/g,function(_,k){var v=vals[k];return v==null?'':String(v)})}
function render(){vals=C.renderVals();
document.querySelectorAll('[data-dc-attrs]').forEach(function(el){var m=JSON.parse(el.getAttribute('data-dc-attrs'));for(var a in m){el.setAttribute(a,tpl(m[a]))}});
document.querySelectorAll('[data-dc-text]').forEach(function(el){el.textContent=tpl(el.getAttribute('data-dc-text'))});
document.querySelectorAll('sc-if').forEach(function(el){var k=el.getAttribute('data-k');if(vals[k])el.removeAttribute('hidden');else el.setAttribute('hidden','')});
var s=C.state;document.body.classList.toggle('noscroll',!!(s.menu||s.modal>=0||s.lb>=0));}
window.__dcRender=render;
document.addEventListener('click',function(e){var t=e.target.closest('[data-dc-click]');if(!t)return;var f=vals[t.getAttribute('data-dc-click')];if(typeof f==='function'){e.preventDefault();f()}});
document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;var s=C.state,o={};if(s.menu)o.menu=false;if(s.modal>=0)o.modal=-1;if(s.lb>=0)o.lb=-1;if(Object.keys(o).length)C.setState(o)});
render();})();
`;

function initialVals(script) {
  return new Function(RUNTIME + script + '; return new Component({}).renderVals();')();
}

function transform(html, script, board, imgs) {
  const dom = new JSDOM(`<!DOCTYPE html><body>${html}</body>`);
  const doc = dom.window.document;
  const vals = initialVals(script);
  const tpl = (s) => s.replace(/\{\{(\w+)\}\}/g, (_, k) => (vals[k] == null ? '' : String(vals[k])));

  doc.querySelectorAll('sc-if').forEach((el) => {
    const k = (el.getAttribute('value') || '').replace(/[{}]/g, '');
    [...el.attributes].forEach((a) => el.removeAttribute(a.name));
    el.setAttribute('data-k', k);
    if (!vals[k]) el.setAttribute('hidden', '');
  });
  doc.querySelectorAll('*').forEach((el) => {
    const m = {};
    for (const a of [...el.attributes]) {
      if (!a.value.includes('{{')) continue;
      if (/^on/i.test(a.name)) {
        el.setAttribute('data-dc-click', a.value.replace(/[{}]/g, ''));
        el.removeAttribute(a.name);
        continue;
      }
      m[a.name] = a.value;
      el.setAttribute(a.name, tpl(a.value));
    }
    if (Object.keys(m).length) el.setAttribute('data-dc-attrs', JSON.stringify(m));
  });
  const walker = doc.createTreeWalker(doc.body, 4);
  const texts = [];
  while (walker.nextNode()) if (walker.currentNode.nodeValue.includes('{{')) texts.push(walker.currentNode);
  texts.forEach((n) => {
    const span = doc.createElement('span');
    span.setAttribute('data-dc-text', n.nodeValue);
    span.textContent = tpl(n.nodeValue);
    n.replaceWith(span);
  });

  doc.querySelectorAll('a[href]').forEach((a) => {
    const h = a.getAttribute('href');
    const m = h.match(/^([\w-]+)\.dc\.html(#.*)?$/);
    if (m) {
      const r = route(m[1]);
      if (!r) console.warn('unmapped link', h, 'in', board);
      a.setAttribute('href', (r || '/') + (m[2] || ''));
    } else if (h === '#') {
      const label = (a.getAttribute('aria-label') || a.textContent).trim();
      const ext = (u) => { a.setAttribute('href', u); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); };
      if (/^Email/i.test(label)) { if (CONTACT) a.setAttribute('href', 'mailto:' + CONTACT); else a.remove(); }
      else if (/Read on LinkedIn/i.test(label)) ext(RECS);
      else if (/LinkedIn/i.test(label)) ext(LINKEDIN);
      else if (/Upwork/i.test(label)) ext(UPWORK);
      else if (/^Privacy$/i.test(label)) a.remove();
      else console.warn('placeholder link', JSON.stringify(label), 'in', board);
    }
  });
  doc.querySelectorAll('img[src^="/_blob/"]').forEach((i) => i.setAttribute('src', HEADSHOT));

  let si = 0;
  doc.querySelectorAll('[data-picture-slot]').forEach((slot) => {
    if (slot.closest('.revby')) {
      const name = slot.parentElement.querySelector('.revn');
      slot.textContent = name ? name.textContent.split(/\s+/).map((w) => w[0]).join('').slice(0, 2) : '';
      slot.style.fontSize = '15px'; slot.style.fontWeight = '700';
      slot.removeAttribute('data-picture-slot');
      return;
    }
    const img = imgs && imgs[si++];
    const fig = slot.closest('figure');
    if (!img) { console.warn('no image for slot', si - 1, 'in', board); (fig || slot).remove(); return; }
    const el = doc.createElement('img');
    el.src = img.src;
    const cap = fig && fig.querySelector('figcaption');
    el.alt = cap ? cap.textContent.trim() : '';
    el.loading = 'lazy';
    el.decoding = 'async';
    el.className = 'shotimg';
    let st = slot.getAttribute('style').replace(/display:\s*flex;?/, '');
    if (img.fit === 'cover') st += ';object-fit:cover;object-position:top center';
    else st = st.replace(/aspect-ratio:[^;]*;?/, '') + ';height:auto' + (img.w ? `;max-width:${img.w}px;margin:0 auto` : '');
    el.setAttribute('style', st + ';display:block');
    slot.replaceWith(el);
  });

  if (HIDE_WORKFLOWS) {
    doc.querySelectorAll('section').forEach((sec) => {
      const h = sec.querySelector('h2');
      if (h && /workflows/i.test(h.textContent) && sec.querySelector('a[href="/ai-workflows/"]')) sec.remove();
    });
    doc.querySelectorAll('a[href="/ai-workflows/"]').forEach((a) => a.remove());
    doc.querySelectorAll('.faq').forEach((f) => { if (/free AI workflows/i.test(f.textContent)) f.remove(); });
  }
  // drop screenshot sections left without any figure
  doc.querySelectorAll('section').forEach((sec) => {
    const h = sec.querySelector('h2');
    if (h && /Inside the account/i.test(h.textContent) && !sec.querySelector('figure, svg, img')) sec.remove();
  });
  if (/^Book/.test(board)) {
    const form = doc.querySelector('form.card');
    const cal = doc.querySelector('.calframe');
    if (cal) {
      const w = doc.createElement('div');
      w.className = 'calendly-inline-widget calembed';
      w.setAttribute('data-url', CAL + '?hide_gdpr_banner=1&primary_color=1a4331');
      cal.replaceWith(w);
    }
    if (form) form.remove();
  }
  return doc.body.innerHTML;
}

function meta(html) {
  const d = new JSDOM(`<body>${html}</body>`).window.document;
  const h1 = d.querySelector('h1');
  let desc = '';
  for (const p of d.querySelectorAll('main p, section p, p')) {
    const t = p.textContent.replace(/\s+/g, ' ').trim();
    if (t.length > 60) { desc = t; break; }
  }
  if (desc.length > 158) desc = desc.slice(0, 155).replace(/\s+\S*$/, '') + '...';
  return { h1: h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '', desc };
}

const TITLES = { '/': 'Arman Ali | Google Ads Expert. Profit-first Google Ads, run on AI.' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function page({ route: r, body, script, title, desc, extraHead = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${r}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${r}">
<meta property="og:image" content="${SITE}/assets/img/arman.jpg">
<link rel="icon" href="/assets/img/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css">
${extraHead}</head>
<body>
${body}
<script>${RUNTIME}${script}${CLIENT}</script>
</body>
</html>
`;
}

// ---- build
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });

const baseCss = cssOf(read('Main'));
for (const f of fs.readdirSync(DESIGN).filter((f) => f.endsWith('.dc.html'))) {
  if (cssOf(fs.readFileSync(path.join(DESIGN, f), 'utf8')) !== baseCss) console.warn('CSS differs:', f);
}
fs.writeFileSync(path.join(OUT, 'assets/site.css'), baseCss + '\n' + fs.readFileSync(path.join(__dirname, 'extra.css'), 'utf8'));

const pages = [
  { boards: ['Main', 'Home-2'], route: '/', scriptFrom: 'Home-2' },
  { boards: ['Services'], route: '/services/' },
  { boards: ['Results'], route: '/results/' },
  ...(HIDE_WORKFLOWS ? [] : [{ boards: ['AI-Workflows'], route: '/ai-workflows/' }]),
  { boards: ['About'], route: '/about/' },
  { boards: ['Book'], route: '/book/', extraHead: '<script src="https://assets.calendly.com/assets/external/widget.js" async></script>\n' },
  ...Object.entries(CASES).map(([b, slug]) => ({ boards: [b], route: `/projects/${slug}/` })),
];

const sitemap = [];
for (const p of pages) {
  const script = scriptOf(read(p.scriptFrom || p.boards[0]));
  const html = p.boards.map((b) => transform(bodyOf(read(b)), script, b, IMAGES[b])).join('\n');
  const m = meta(html);
  const h = m.h1.replace(/\.$/, '');
  const title = TITLES[p.route] || (h.length > 45 ? `${h} | Arman Ali` : `${h} | Arman Ali, Google Ads Expert`);
  const out = page({ route: p.route, body: html, script, title, desc: m.desc, extraHead: p.extraHead });
  const dir = path.join(OUT, p.route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), out);
  sitemap.push(SITE + p.route);
  const left = body => (body.match(/\{\{\w+\}\}/g) || []).length;
  console.log(p.route.padEnd(42), '|', title.slice(0, 80), '|', m.desc.slice(0, 50));
}

fs.writeFileSync(path.join(OUT, '404.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found | Arman Ali</title><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="/assets/site.css"></head><body><main class="wrap" style="padding:120px 24px;display:flex;flex-direction:column;gap:24px;align-items:flex-start"><h1 class="d1">Page not found.</h1><p class="p">That link may have moved.</p><a class="btn" href="/">Go to the homepage <span class="arr">→</span></a></main></body></html>`);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');
console.log('done ->', OUT);
