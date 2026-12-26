{
// رقم الواتساب: بدون + وبدون صفر
const WHATSAPP = '9647838448708';
const REPO = 'MurtadaFrontDev/oddatak-downloads';
const wa = t => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(t)}`;
const $ = s => [...document.querySelectorAll(s)];

$('[data-msg]').forEach(a => { a.href = wa(a.dataset.msg); });
const num = document.getElementById('num');
if (num) { const s = document.createElement('bdi'); s.dir = 'ltr'; s.textContent = '+' + WHATSAPP; num.append('واتساب: ', s); }

// أزرار التحميل: إذا الملف موجود بآخر إصدار على GitHub ينزل مباشرة، وإذا بعده ما مرفوع يصير الزر طلب واتساب
const files = $('[data-file]');
if (files.length) fetch(`https://api.github.com/repos/${REPO}/releases/latest`).then(async r => {
  if (!r.ok && r.status !== 404) return;
  const list = r.ok ? (await r.json()).assets : [];
  files.forEach(a => {
    const f = list.find(x => x.name === a.dataset.file);
    if (f) a.href = f.browser_download_url;
    else { a.href = wa(a.dataset.ask); a.textContent = 'اطلب نسختك واتساب'; }
  });
}).catch(() => {});

$('.list li').forEach(l => l.insertAdjacentHTML('afterbegin', '<svg viewBox="-44 -50 88 100" aria-hidden="true"><use href="#nut"/></svg>'));
$('.steps li').forEach(l => l.insertAdjacentHTML('afterbegin', '<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="22" fill="#1d35e0"/><use href="#nut" fill="#ff5c38"/></svg>'));

const card = (w, h) => { const k = Math.min(w * .5 / 434, h * .62 / 356); return `<rect width="${w}" height="${h}" fill="#1d35e0"/><g transform="translate(${w / 2 - 857 * k} ${h / 2 + 178 * k}) scale(${k})"><use href="#ain" fill="#f6f3ec"/></g>`; };
const face = (w, h, i) => { const k = Math.max(w / 35, h / 45); return `<svg width="${w}" height="${h}" viewBox="${(35 - w / k) / 2} ${45 - h / k} ${w / k} ${h / k}"><use href="#face${i ? 2 : ''}"/></svg>`; };
function sheet(w, h, W, H, gap, edge, art, bleed) {
  const fit = (a, b) => [Math.floor((W - 2 * edge + gap) / (a + gap)), Math.floor((H - 2 * edge + gap) / (b + gap))];
  const A = fit(w, h), B = fit(h, w), rot = B[0] * B[1] > A[0] * A[1], [c, r] = rot ? B : A;
  const pw = rot ? h : w, ph = rot ? w : h, cw = pw + gap, ch = ph + gap;
  const x0 = (W - c * cw + gap) / 2, y0 = (H - r * ch + gap) / 2;
  let o = `<rect width="${W}" height="${H}" fill="#fff"/>`;
  for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
    const x = x0 + i * cw, y = y0 + j * ch;
    if (bleed) o += `<rect x="${x - bleed}" y="${y - bleed}" width="${pw + 2 * bleed}" height="${ph + 2 * bleed}" fill="#5f71ef"/>`;
    o += `<g transform="translate(${x} ${y})${rot ? ` translate(${h} 0) rotate(90)` : ''}">${art(w, h, i * 2 >= c)}</g>`;
    if (bleed) o += `<rect x="${x}" y="${y}" width="${pw}" height="${ph}" fill="none" stroke="#fff" stroke-width=".7" stroke-dasharray="3 2"/>`;
  }
  return [o, c * r];
}
const put = (id, W, H, o) => { const s = document.getElementById(id); if (s) s.innerHTML = `<svg width="450" height="260" viewBox="0 0 ${W} ${H}">${o}</svg>`; };
put('art1', 420, 243, sheet(90, 50, 420, 243, 6, 8, card, 3)[0]);
put('art2', 150, 100, sheet(35, 45, 150, 100, 1, 2, face)[0]);

const DEMO = {
  rasef: { items: [['كارت 9×5 سم', 90, 50, 'كارت'], ['ستيكر 5×5 سم', 50, 50, 'ستيكر'], ['فلاير A6', 148, 105, 'فلاير']], papers: [['A4', 297, 210], ['A3', 420, 297], ['SRA3', 450, 320]], start: [0, 2], set: [6, 8, card, 3] },
  photo: { items: [['3.5×4.5 سم', 35, 45, 'صور'], ['5.1×5.1 سم', 51, 51, 'صور'], ['4×6 سم', 40, 60, 'صور'], ['3×4 سم', 30, 40, 'صور']], papers: [['10×15 سم', 150, 100], ['A4', 297, 210]], start: [0, 0], set: [1, 2, face] },
}[document.body.dataset.page];
if (DEMO) {
  let [it, pa] = DEMO.start;
  const el = id => document.getElementById(id), svg = el('sheet');
  const draw = () => {
    const [, w, h, name] = DEMO.items[it], [pn, W, H] = DEMO.papers[pa], [o, n] = sheet(w, h, W, H, ...DEMO.set);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = o;
    el('n').textContent = n; el('what').textContent = `${name} على ورقة ${pn}`;
    svg.setAttribute('aria-label', `${n} ${name} مرتبة على ورقة ${pn}`);
    [['items', it], ['papers', pa]].forEach(([id, k]) => $(`#${id} button`).forEach((b, i) => b.setAttribute('aria-pressed', i === k)));
  };
  const make = (id, list, set) => list.forEach((x, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.onclick = () => { set(i); draw(); }; el(id).append(b); });
  make('items', DEMO.items, i => it = i); make('papers', DEMO.papers, i => pa = i); draw();
}
}
