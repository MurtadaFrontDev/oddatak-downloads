'use strict';
{
// لوحة عدّتك
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), dlg = $('#dlg');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = n => Number(n || 0).toLocaleString('en-US');
const mb = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' كيلوبايت' : (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' ميغابايت';
const when = t => t ? new Date(t).toLocaleString('ar-IQ-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) : 'ما دخل بعد';
const day = s => s ? `<bdi dir="ltr">${esc(s)}</bdi>` : '';
const ROLE = { owner: 'مالك', manager: 'مدير', editor: 'محرر' };
const ROLE_D = { owner: 'كل شي، ومنها الأدمنز', manager: 'الموقع والملفات والزباين', editor: 'الموقع والملفات بس' };
const TYPE = { app: 'تطبيق', service: 'خدمة', course: 'دورة' };
let D, tab = 'home', find = '', filt = 'all', metric = 'view', busy = 0;

const toast = (m, bad) => { const t = $('#toast'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => t.className = '', bad ? 6000 : 2800); };
async function api(path, method = 'GET', body) {
  let r;
  try { r = await fetch('/api/' + path, { method, headers: { 'x-dash': '1', ...(body ? { 'content-type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); }
  catch { throw new Error('ماكو اتصال. تأكد من الإنترنت وجرّب.'); }
  const j = await r.json().catch(() => ({ error: 'السيرفر ما جاوب صحيح. جرّب بعد شوية.' }));
  if (r.ok) return j;
  if (r.status === 401 && path !== 'login') { D = null; gate(); }
  throw new Error(j.error || 'صار خطأ.');
}
// كلمة المرور ما تطلع من المتصفح: يندز مشتق منها بس
async function key(pass, email) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('oddatak:' + email.trim().toLowerCase()), iterations: 600000 }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

// ---------- الدخول ----------
const passF = (n, l, a) => `<label>${l}<input name="${n}" type="password" required minlength="10" maxlength="200" autocomplete="${a}" dir="ltr"></label>`;
function gate() {
  if (dlg.open) dlg.close();
  app.innerHTML = `<div class="gate"><form data-form="login"><img src="/icon.svg" alt=""><h1>لوحة عدّتك</h1><label>الإيميل<input name="email" type="email" required autocomplete="username" dir="ltr"></label>${passF('pass', 'كلمة المرور', 'current-password')}<p class="err"></p><button class="b go">دخول</button><p class="hint">نسيت كلمة المرور؟ اطلب من المالك رابط جديد.</p></form></div>`;
}
async function joinPage(t) {
  try {
    const v = await api('invite/' + t);
    app.innerHTML = `<div class="gate"><form data-form="join"><img src="/icon.svg" alt=""><h1>${v.reset ? 'كلمة مرور جديدة' : 'فعّل حسابك'}</h1><p>${v.reset ? esc(v.name) : `صلاحيتك: <b>${ROLE[v.role]}</b> (${ROLE_D[v.role]})`}</p>${v.reset ? '' : '<label>الاسم<input name="name" required maxlength="80" autocomplete="name"></label>'}<label>الإيميل<input name="email" type="email" required autocomplete="username" dir="ltr" value="${esc(v.email)}"${v.reset ? ' readonly' : ''}></label>${passF('pass', 'كلمة المرور (10 أحرف أو أكثر)', 'new-password')}${passF('pass2', 'كررها', 'new-password')}<p class="err"></p><button class="b go">${v.reset ? 'احفظ وادخل' : 'فعّل وادخل'}</button></form></div>`;
    $('form', app).dataset.t = t;
  } catch (e) { gate(); $('.err').textContent = e.message; }
}

// ---------- الهيكل ----------
const left = c => c.ends ? Math.round((Date.parse(c.ends) - Date.parse(D.today)) / 864e5) : null;
const state = c => { const n = left(c); return n === null ? ['none', 'بدون موعد', ''] : n < 0 ? ['done', 'منتهي', 'bad'] : n <= 7 ? ['soon', n ? `باقي ${n} يوم` : 'ينتهي اليوم', 'mid'] : ['live', 'فعّال', 'ok']; };
const TABS = () => [['home', 'نظرة عامة'], ['items', 'الخدمات والتطبيقات'], ['files', 'الملفات'], ['people', 'الزباين', 2], ['site', 'نصوص الموقع'], ['faq', 'الأسئلة'], ['admins', 'الأدمنز', 3], ['log', 'السجل', 2], ['me', 'حسابي']].filter(t => D.me.level >= (t[2] || 0));
async function refresh() { D = await api('all'); draw(); }
function draw() {
  const soon = D.customers.filter(c => state(c)[0] === 'soon').length, sc = $('.tabs')?.scrollLeft;
  app.innerHTML = `<div class="shell"><div class="side"><div class="brand"><img src="/icon.svg" alt="">لوحة عدّتك</div><nav class="tabs" aria-label="أقسام اللوحة">${TABS().map(([k, n]) => `<button data-do="tab" data-id="${k}"${k === tab ? ' aria-current="page"' : ''}>${n}${k === 'people' && soon ? `<b>${soon}</b>` : ''}</button>`).join('')}</nav><div class="who"><b>${esc(D.me.name)}</b>${ROLE[D.me.role]}</div></div><main>${VIEW[tab]()}</main></div>`;
  if (sc) $('.tabs').scrollLeft = sc;
}
const top = (h, x = '') => `<div class="top"><h1>${h}</h1>${x}</div>`;
const sum = p => D.stats.filter(s => s.k.startsWith(p)).reduce((a, s) => a + s.n, 0);
const total = k => D.totals.find(t => t.k === k)?.n || 0;
const fileOf = id => D.files.find(f => f.id === id);
const VIEW = {
  home() {
    const apps = D.items.filter(i => i.type === 'app'), days = [...Array(30)].map((_, i) => new Date(Date.parse(D.today) - (29 - i) * 864e5).toISOString().slice(0, 10));
    const v = days.map(d => D.stats.filter(s => s.day === d && s.k.startsWith(metric)).reduce((a, s) => a + s.n, 0)), max = Math.max(1, ...v);
    const miss = apps.filter(a => !fileOf(a.data.file)), soon = D.customers.filter(c => ['soon', 'done'].includes(state(c)[0])).sort((a, b) => a.ends < b.ends ? -1 : 1);
    return top(`هلا ${esc(D.me.name)}`, '<a class="b" href="/" target="_blank" rel="noopener">افتح الموقع</a>') +
      (D.site.closed ? '<p class="card err">الموقع مغلق للزوار هسة. تفتحه من «نصوص الموقع».</p>' : '') +
      `<dl class="kpi"><div class="hot"><dt>تحميلات</dt><dd>${num(sum('get:'))}</dd></div><div><dt>فتح الصفحات</dt><dd>${num(sum('view:'))}</dd></div><div><dt>ضغطات واتساب</dt><dd>${num(sum('wa'))}</dd></div>${D.me.level > 1 ? `<div><dt>اشتراكات فعّالة</dt><dd>${num(D.customers.filter(c => ['live', 'soon'].includes(state(c)[0])).length)}</dd></div>` : `<div><dt>خدمات منشورة</dt><dd>${num(D.items.filter(i => i.published).length)}</dd></div>`}</dl><p class="hint">الأرقام لآخر 30 يوم.</p><br>` +
      (miss.length ? `<section class="card"><h2>تطبيقات ناقصها ملف التثبيت</h2><p class="hint">زر التحميل مالتها يحوّل الزائر للواتساب لحد ما ترفع الملف.</p><ul class="rows">${miss.map(a => `<li><div class="m"><b>${esc(a.name)}</b></div><button class="b go s" data-do="quick" data-id="${a.id}">ارفع ملف التثبيت</button></li>`).join('')}</ul></section>` : '') +
      `<section class="card"><div class="top"><h2 style="margin-inline-end:auto">كل يوم</h2><div class="seg">${[['view', 'فتح الصفحات'], ['get', 'تحميلات'], ['wa', 'واتساب']].map(m => `<button data-do="metric" data-id="${m[0]}" aria-pressed="${metric === m[0]}">${m[1]}</button>`).join('')}</div></div><div class="chart" dir="ltr" role="img" aria-label="المجموع ${num(v.reduce((a, b) => a + b, 0))}، وأعلى يوم ${num(Math.max(...v))}">${v.map((n, i) => `<i style="height:${n / max * 100}%" title="${days[i]}: ${n}"></i>`).join('')}</div><div class="axis" dir="ltr"><span>${days[0].slice(5)}</span><span dir="rtl">أعلى يوم: ${num(Math.max(...v))}</span><span>${days[29].slice(5)}</span></div></section>
      <div class="cols"><section class="card"><h2>كل تطبيق من البداية</h2><ul class="rows">${apps.map(a => `<li><div class="m"><b>${esc(a.name)}</b><span>${num(total('view:' + a.slug))} فتح للصفحة</span></div><b>${num(total('get:' + a.slug))} تحميل</b></li>`).join('') || '<li class="empty">ماكو تطبيقات بعد.</li>'}</ul></section>
      ${D.me.level > 1 ? `<section class="card"><h2>اشتراكات تنتهي أو انتهت</h2><ul class="rows">${soon.slice(0, 8).map(person).join('') || '<li class="empty">ماكو اشتراك قريب ينتهي.</li>'}</ul></section>` : ''}</div>`;
  },
  items() {
    return top('الخدمات والتطبيقات', '<button class="b go" data-do="item">ضيف خدمة أو تطبيق</button>') + `<section class="card"><ul class="rows">${D.items.map((x, i) => { const im = fileOf(x.data.image) || fileOf(x.data.poster), n = fileOf(x.data.file); return `<li>${im ? `<img class="th" src="${src(im)}" alt="">` : `<span class="th">${TYPE[x.type]}</span>`}<div class="m"><b>${esc(x.name)}</b><span>${TYPE[x.type]}${x.type === 'app' ? (n ? `، ملفه: ${esc(n.name)}` : '، بدون ملف تثبيت') : ''}</span></div><span class="tag ${x.published ? 'ok' : ''}">${x.published ? 'منشور' : 'مخفي'}</span><div class="act"><button class="b s icon" data-do="up" data-id="${i}" aria-label="صعّد ${esc(x.name)}"${i ? '' : ' disabled'}>↑</button><button class="b s icon" data-do="down" data-id="${i}" aria-label="نزّل ${esc(x.name)}"${i < D.items.length - 1 ? '' : ' disabled'}>↓</button><button class="b s" data-do="item" data-id="${x.id}">تعديل</button><a class="b s" href="${x.type === 'course' ? '/#dawra' : '/' + x.slug}" target="_blank" rel="noopener">شوفها</a></div></li>`; }).join('') || '<li class="empty">ضيف أول خدمة.</li>'}</ul></section>`;
  },
  files() {
    const used = D.files.reduce((a, f) => a + f.size, 0);
    return top('الملفات', '<button class="b go" data-do="upload">ارفع ملف</button>') + `<section class="card"><h2>المساحة: ${mb(used)} من ${mb(D.limit)}</h2><progress value="${used}" max="${D.limit}"></progress></section><section class="card"><ul class="rows">${D.files.map(f => { const u = D.items.filter(i => Object.values(i.data).includes(f.id)); return `<li>${f.type === 'image' ? `<img class="th" src="${src(f)}" alt="" loading="lazy">` : `<span class="th">${esc(f.name.split('.').pop().toUpperCase())}</span>`}<div class="m"><b dir="auto">${esc(f.name)}</b><span>${mb(f.size)}، ${when(f.created)}، ${esc(f.who)}</span></div>${u.length ? `<span class="tag ok">${esc(u.map(i => i.name).join('، '))}</span>` : '<span class="tag">ما مستعمل</span>'}<div class="act">${f.type !== 'file' ? `<a class="b s" href="${src(f)}" target="_blank" rel="noopener">افتح</a>` : ''}<button class="b s no" data-do="delfile" data-id="${f.id}">حذف</button></div></li>`; }).join('') || '<li class="empty">ماكو ملفات.</li>'}</ul></section>`;
  },
  people() {
    const l = D.customers.filter(c => (filt === 'all' || state(c)[0] === filt) && (c.name + c.phone + c.item + c.note).includes(find));
    return top('الزباين', '<button class="b" data-do="csv">نزّل القائمة</button><button class="b go" data-do="cust">ضيف زبون</button>') + `<section class="card"><div class="f"><label class="w">دوّر<input id="find" type="search" value="${esc(find)}" placeholder="الاسم أو الرقم"></label></div><br><div class="seg">${[['all', 'الكل'], ['live', 'فعّال'], ['soon', 'ينتهي بأسبوع'], ['done', 'منتهي']].map(f => `<button data-do="filt" data-id="${f[0]}" aria-pressed="${filt === f[0]}">${f[1]}</button>`).join('')}</div><ul class="rows" id="plist">${l.map(person).join('') || `<li class="empty">${D.customers.length ? 'ماكو نتيجة.' : 'ضيف أول زبون حتى تتابع موعد اشتراكه.'}</li>`}</ul></section><p class="hint">هنا تسجّل وتتابع بس. كود التفعيل يطلع من برنامج «مفاتيح راصف» على حاسبتك.</p>`;
  },
  site() {
    const s = D.site, i = (n, l, x = '') => `<label>${l}<input name="${n}" value="${esc(get(s, n))}" ${x}></label>`, t = (n, l) => `<label class="w">${l}<textarea name="${n}">${esc(get(s, n))}</textarea></label>`, c = (n, l) => `<label>${l}<input type="color" name="${n}" value="${esc(get(s, n))}"></label>`;
    return top('نصوص الموقع') + `<form data-form="site"><section class="card"><h2>الواتساب والحسابات</h2><div class="f">${i('whatsapp', 'رقم الواتساب <small>ويا رمز الدولة، بدون +</small>', 'inputmode="numeric" dir="ltr" required')}${i('socials.instagram', 'رابط إنستغرام', 'type="url" dir="ltr" placeholder="https://"')}${i('socials.facebook', 'رابط فيسبوك', 'type="url" dir="ltr" placeholder="https://"')}${i('socials.tiktok', 'رابط تيك توك', 'type="url" dir="ltr" placeholder="https://"')}${i('socials.telegram', 'رابط تليگرام', 'type="url" dir="ltr" placeholder="https://"')}</div></section>
    <section class="card"><h2>أول الصفحة</h2><div class="f">${i('hero.h1', 'العنوان الكبير', 'required')}${i('hero.btn', 'كلمة الزر')}${t('hero.p', 'الشرح')}</div></section>
    <section class="card"><h2>شريط إعلان فوگ الموقع</h2><div class="f"><label class="ck w"><input type="checkbox" name="notice.on"${s.notice?.on ? ' checked' : ''}>اعرض الشريط</label><label class="w">النص<input name="notice.text" value="${esc(s.notice?.text)}"></label></div></section>
    <section class="card"><h2>باقي النصوص</h2><div class="f">${i('services.h2', 'عنوان قسم الخدمات')}${i('end.h2', 'عنوان قسم الطلب')}${t('services.more', 'السطر تحت الخدمات')}${t('end.p', 'شرح قسم الطلب')}${i('footer.a', 'آخر الصفحة، يمين')}${i('footer.b', 'آخر الصفحة، يسار')}</div></section>
    <section class="card"><h2>ألوان الموقع</h2><div class="f">${c('colors.blue', 'الأزرق')}${c('colors.orange', 'البرتقالي')}${c('colors.ivory', 'الخلفية')}${c('colors.ink', 'النص')}</div><br><button type="button" class="b s" data-do="colors">رجّع ألوان الهوية</button></section>
    <section class="card"><h2>گوگل والمشاركة</h2><div class="f"><label class="w">عنوان الموقع<input name="title" value="${esc(s.title)}" required></label>${t('desc', 'وصف الموقع')}</div></section>
    <section class="card"><h2>إغلاق مؤقت</h2><label class="ck"><input type="checkbox" name="closed"${s.closed ? ' checked' : ''}>سد الموقع عن الزوار</label><p class="hint">الأدمنز يبقون يشوفونه.</p></section>
    <p class="err"></p><button class="b go">احفظ التغييرات</button></form>`;
  },
  faq() {
    return top('الأسئلة', '<button class="b go" data-do="faq">ضيف سؤال</button>') + `<section class="card"><ul class="rows">${D.faq.map((x, i) => `<li><div class="m"><b>${esc(x.q)}</b><span>${esc(x.a)}</span></div>${x.published ? '' : '<span class="tag">مخفي</span>'}<div class="act"><button class="b s icon" data-do="fup" data-id="${i}" aria-label="صعّد السؤال"${i ? '' : ' disabled'}>↑</button><button class="b s icon" data-do="fdown" data-id="${i}" aria-label="نزّل السؤال"${i < D.faq.length - 1 ? '' : ' disabled'}>↓</button><button class="b s" data-do="faq" data-id="${x.id}">تعديل</button></div></li>`).join('') || '<li class="empty">ماكو أسئلة.</li>'}</ul></section>`;
  },
  admins() {
    return top('الأدمنز', '<button class="b go" data-do="invite">ادعُ أدمن</button>') + `<section class="card"><ul class="rows">${D.admins.map(a => `<li><div class="m"><b>${esc(a.name)}${a.id === D.me.id ? ' (إنت)' : ''}</b><span><bdi dir="ltr">${esc(a.email)}</bdi>، آخر دخول: ${when(a.last)}</span></div><span class="tag ${a.active ? 'ok' : 'bad'}">${a.active ? ROLE[a.role] : 'موقوف'}</span>${a.id === D.me.id ? '' : `<button class="b s" data-do="admin" data-id="${a.id}">تعديل</button>`}</li>`).join('')}</ul></section>${D.invites.length ? `<section class="card"><h2>دعوات ما انفتحت</h2><ul class="rows">${D.invites.map(v => `<li><div class="m"><b>${ROLE[v.role]}</b><span>تنتهي ${when(v.expires)}</span></div><button class="b s no" data-do="unvite" data-id="${v.id}">الغِها</button></li>`).join('')}</ul></section>` : ''}<section class="card"><h2>شنو تعني كل صلاحية</h2><ul class="rows">${Object.keys(ROLE).map(r => `<li><div class="m"><b>${ROLE[r]}</b><span>${ROLE_D[r]}</span></div></li>`).join('')}</ul></section>`;
  },
  log() { return top('السجل') + `<section class="card"><ul class="rows">${D.log.map(l => `<li><div class="m"><b>${esc(l.what)}</b><span>${esc(l.who)}، ${when(l.at)}</span></div></li>`).join('') || '<li class="empty">ماكو شي بعد.</li>'}</ul></section>`; },
  me() {
    return top('حسابي', '<button class="b" data-do="out">تسجيل خروج</button>') + `<section class="card"><h2>${esc(D.me.name)}</h2><p><bdi dir="ltr">${esc(D.me.email)}</bdi>، ${ROLE[D.me.role]}</p></section><form class="card" data-form="pass"><h2>بدّل كلمة المرور</h2><input name="u" type="email" autocomplete="username" value="${esc(D.me.email)}" hidden><div class="f">${passF('old', 'الحالية', 'current-password')}${passF('pass', 'الجديدة (10 أحرف أو أكثر)', 'new-password')}</div><br><p class="err"></p><button class="b go">بدّلها</button></form>${D.me.level > 2 ? '<section class="card"><h2>نسخة احتياطية</h2><p class="hint">النصوص والخدمات والأسئلة والزباين بملف واحد. الملفات المرفوعة ما تدخل بيه، وبيه أرقام زباينك فاحفظه بمكان آمن.</p><br><a class="b" href="/api/backup" download>نزّل النسخة</a></section>' : ''}`;
  },
};
const src = f => `/m/${f.id}/${encodeURIComponent(f.name)}`;
const waNum = p => { p = String(p || '').replace(/\D/g, ''); return p.startsWith('00') ? p.slice(2) : p.startsWith('0') ? '964' + p.slice(1) : p; };
function person(c) {
  const s = state(c), w = waNum(c.phone), t = s[0] === 'done' ? `هلا ${c.name}، اشتراكك بـ${c.item || 'التطبيق'} انتهى يوم ${c.ends}. تحب تجدده؟` : s[0] === 'soon' ? `هلا ${c.name}، اشتراكك بـ${c.item || 'التطبيق'} ينتهي يوم ${c.ends}. تحب تجدده؟` : `هلا ${c.name}`;
  return `<li><div class="m"><b>${esc(c.name)}</b><span>${[esc(c.item), esc(c.plan), c.paid ? num(c.paid) + ' دينار' : '', c.ends ? 'ينتهي ' + day(c.ends) : ''].filter(Boolean).join('، ')}</span></div><span class="tag ${s[2]}">${s[1]}</span><div class="act">${w ? `<a class="b s" href="https://wa.me/${w}?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">واتساب</a>` : ''}<button class="b s" data-do="cust" data-id="${c.id}">تعديل</button></div></li>`;
}

// ---------- النوافذ ----------
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const read = f => { const o = {}; for (const e of f.elements) { if (!e.name) continue; const p = e.name.split('.'), k = p.pop(), t = p.reduce((a, x) => a[x] ??= {}, o); t[k] = e.type === 'checkbox' ? e.checked : e.value; } return o; };
function show(title, form, body, foot, data = {}) {
  dlg.innerHTML = `<form data-form="${form}"><div class="dh"><h2>${title}</h2><button type="button" class="b" data-do="close">سد</button></div><div class="db">${body}<p class="err"></p></div><div class="df">${foot}</div></form>`;
  Object.assign($('form', dlg).dataset, data); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
const save = '<button class="b go">احفظ</button>', del = (a, id) => id ? `<button type="button" class="b no" data-do="${a}" data-id="${id}">حذف</button>` : '';
function ask(title, text, btn) {
  return new Promise(ok => {
    const d = document.createElement('dialog'); d.innerHTML = `<div class="dh"><h2>${esc(title)}</h2></div><div class="db"><p>${esc(text)}</p></div><div class="df"><button class="b no" value="1">${esc(btn)}</button><button class="b" value="">تراجع</button></div>`;
    d.style.width = 'min(440px,calc(100vw - 16px))'; document.body.append(d); d.showModal();
    d.onclick = e => { if (e.target.closest('button')) d.close(e.target.closest('button').value); }; d.onclose = () => { ok(d.returnValue === '1'); d.remove(); };
  });
}
const pair = (k, x = {}) => `<div class="pair" data-pair="${k}"><input data-t value="${esc(x.t)}" aria-label="العنوان" placeholder="العنوان"><button type="button" class="b icon" data-do="unpair" aria-label="شيل السطر" style="order:2">×</button><input data-d value="${esc(x.d)}" aria-label="الشرح" placeholder="الشرح"></div>`;
const pairs = (k, l) => `<div data-list="${k}">${(l || []).map(x => pair(k, x)).join('')}</div><button type="button" class="b s" data-do="addpair" data-id="${k}">ضيف سطر</button>`;
const ACC = { file: '.exe,.msi,.zip,.rar,.7z,.apk,.dmg,.pdf', image: 'image/png,image/jpeg,image/webp,image/gif', video: 'video/mp4,video/webm' };
const pickf = (n, kind, label, v) => `<div class="lb"><label for="p-${n}">${label}</label><div class="pickf"><select id="p-${n}" name="${n}"><option value="">بدون</option>${D.files.filter(f => f.type === kind).map(f => `<option value="${f.id}"${f.id === v ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select><button type="button" class="b" data-do="pickup" data-id="${n}" data-kind="${kind}">ارفع</button></div></div>`;
function itemForm(id) {
  const x = D.items.find(i => i.id === id) || { type: 'app', name: '', slug: '', published: 0, data: {} }, a = x.data;
  const i = (n, l, w = '', z = '') => `<label class="${w}">${l}<input name="${n}" value="${esc(a[n])}" ${z}></label>`, t = (n, l) => `<label class="w">${l}<textarea name="${n}">${esc(a[n])}</textarea></label>`, o = (l, v) => l.map(z => `<option value="${z[0]}"${z[0] === (v || '') ? ' selected' : ''}>${z[1]}</option>`).join('');
  show(id ? `تعديل ${esc(x.name)}` : 'خدمة جديدة', 'item', `<div class="f"><label>النوع<select name="_type" data-type>${o(Object.entries(TYPE), x.type)}</select></label><label>الاسم<input name="_name" value="${esc(x.name)}" required maxlength="80"></label><label class="w">رابط الصفحة <small>إنكليزي وبدون فراغات، مثل rasef-photo</small><input name="_slug" value="${esc(x.slug)}" required dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*"></label><label class="ck w"><input type="checkbox" name="_pub"${x.published ? ' checked' : ''}>منشورة بالموقع</label></div>
  <fieldset data-for="app"><legend>ملف التثبيت</legend><div class="f"><div class="w">${pickf('file', 'file', 'الملف اللي ينزل للزبون', a.file)}</div>${i('version', 'النسخة', '', 'dir="ltr" placeholder="1.0.0"')}${i('os', 'النظام', '', 'placeholder="ويندوز 10 و11"')}</div></fieldset>
  <fieldset><legend>النصوص</legend><div class="f"><label class="w" data-for="app service">السطر بصفحة الخدمات<textarea name="summary">${esc(a.summary)}</textarea></label><label class="w" data-for="app service">عنوان الصفحة<input name="h1" value="${esc(a.h1)}"></label>${t('lead', 'الشرح')}${i('price', 'السعر <small>اتركه فارغ حتى ما يطلع</small>')}<label data-for="service course">كلمة الزر<input name="button" value="${esc(a.button)}" placeholder="اطلب واتساب"></label><label class="w" data-for="service course">رسالة الواتساب الجاهزة<input name="ask" value="${esc(a.ask)}"></label></div></fieldset>
  <fieldset data-for="app service"><legend>الصور والمقطع</legend><div class="f"><div>${pickf('video', 'video', 'مقطع الشرح', a.video)}</div><div>${pickf('poster', 'image', 'صورة المقطع قبل التشغيل', a.poster)}</div><div>${pickf('image', 'image', 'صورة الخدمة', a.image)}</div><label>إذا ماكو صورة<select name="art">${o([['logo', 'رمز عدّتك'], ['cards', 'رسمة ورقة كروت'], ['faces', 'رسمة ورقة صور']], a.art || 'logo')}</select></label></div></fieldset>
  <fieldset data-for="app service"><legend>الميزات</legend>${pairs('features', a.features)}</fieldset>
  <fieldset data-for="course"><legend>الخطوات الملونة</legend>${pairs('flow', a.flow)}</fieldset><fieldset data-for="course"><legend>معلومات الدورة</legend>${pairs('facts', a.facts)}</fieldset>
  <fieldset data-for="app"><legend>التجربة داخل الصفحة</legend><div class="f"><label>النوع<select name="demo">${o([['', 'بدون'], ['rasef', 'حاسبة ترتيب التصاميم'], ['photo', 'حاسبة ترتيب الصور']], a.demo)}</select></label>${i('demo_h', 'عنوانها')}${i('demo_p', 'شرحها', 'w')}</div></fieldset>
  <fieldset data-for="app service"><legend>تنبيه آخر الصفحة</legend><div class="f">${t('tip', 'اختياري')}</div></fieldset>`, save + del('delitem', id), id ? { id } : {});
  kind();
}
const kind = () => { const v = $('[data-type]', dlg)?.value; $$('[data-for]', dlg).forEach(e => { e.hidden = !e.dataset.for.split(' ').includes(v); }); };
function custForm(id) {
  const c = D.customers.find(x => x.id === id) || { starts: D.today };
  show(id ? 'تعديل زبون' : 'زبون جديد', 'cust', `<div class="f"><label>الاسم أو المطبعة<input name="name" value="${esc(c.name)}" required></label><label>رقم الواتساب<input name="phone" value="${esc(c.phone)}" inputmode="tel" dir="ltr"></label><label>الخدمة<input name="item" value="${esc(c.item)}" list="svc"><datalist id="svc">${D.items.map(i => `<option value="${esc(i.name)}">`).join('')}</datalist></label><label>المبلغ المدفوع بالدينار<input name="paid" type="number" min="0" value="${c.paid || ''}" dir="ltr"></label><label>من<input name="starts" type="date" value="${esc(c.starts)}"></label><label>إلى<input name="ends" type="date" value="${esc(c.ends)}"></label><div class="w lb">مدة جاهزة<div class="seg">${[[0, 'تجربة 3 أيام'], [1, 'شهر'], [3, '3 أشهر'], [12, 'سنة']].map(m => `<button type="button" data-do="plan" data-id="${m[0]}">${m[1]}</button>`).join('')}</div></div><label class="w">الاشتراك<input name="plan" value="${esc(c.plan)}"></label><label class="w">ملاحظات <small>مثل رقم الحاسبة</small><textarea name="note">${esc(c.note)}</textarea></label></div>`, save + del('delcust', id), id ? { id } : {});
}
function linkBox(t, title, text) {
  const u = `${location.origin}/admin#i=${t}`;
  show(title, 'none', `<p>${text} الرابط يشتغل مرة وحدة، وينتهي بعد 3 أيام. دزه للشخص نفسه بس.</p><label>الرابط<input id="lnk" readonly dir="ltr" value="${esc(u)}"></label>`, '<button type="button" class="b go" data-do="copy">انسخ الرابط</button>');
}

// ---------- الرفع ----------
function choose(accept) { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; if (accept) i.accept = accept; i.onchange = () => ok(i.files[0]); i.oncancel = () => ok(null); i.click(); }); }
const put = (url, blob, on) => new Promise((ok, no) => {
  const x = new XMLHttpRequest(); x.open('PUT', url); x.setRequestHeader('x-dash', '1'); x.setRequestHeader('content-type', 'application/octet-stream'); x.timeout = 600000;
  x.upload.onprogress = e => on(e.loaded); x.onerror = x.ontimeout = () => no(new Error('انقطع الاتصال وقت الرفع.'));
  x.onload = () => { if (x.status < 300) return ok(); let m; try { m = JSON.parse(x.responseText).error; } catch {} const e = new Error(m || 'ما كمل الرفع.'); e.stop = x.status < 500; no(e); }; x.send(blob);
});
async function send(file) {
  const d = document.createElement('dialog'); d.style.width = 'min(440px,calc(100vw - 16px))'; d.innerHTML = `<div class="dh"><h2>رفع الملف</h2></div><div class="db"><b dir="auto">${esc(file.name)}</b><progress max="100" value="0"></progress><p aria-live="polite">لحظة…</p><p class="hint">لا تسد الصفحة لحد ما يكمل.</p></div>`;
  d.oncancel = e => e.preventDefault(); document.body.append(d); d.showModal(); busy++;
  try {
    const { id } = await api('files', 'POST', { name: file.name, size: file.size }), n = Math.ceil(file.size / D.chunk);
    for (let i = 0; i < n; i++) {
      const s = i * D.chunk, b = file.slice(s, Math.min(file.size, s + D.chunk)), on = l => { const p = Math.min(100, Math.round((s + l) / file.size * 100)); $('progress', d).value = p; $('p', d).textContent = `${p}%، ${mb(Math.min(file.size, s + l))} من ${mb(file.size)}`; };
      for (let t = 1; ; t++) try { await put(`/api/files/${id}/${i}`, b, on); break; } catch (e) { if (e.stop || t > 3) throw e; await new Promise(r => setTimeout(r, t * 2000)); }
    }
    await api(`files/${id}/done`, 'POST', {});
    D.files.unshift({ id, name: file.name, type: /^image\//.test(file.type) ? 'image' : /^video\//.test(file.type) ? 'video' : 'file', size: file.size, created: Date.now(), who: D.me.name });
    toast('انرفع الملف'); return id;
  } finally { busy--; d.close(); d.remove(); }
}
addEventListener('beforeunload', e => { if (busy) e.preventDefault(); });

// ---------- الأوامر ----------
const move = async (table, i, by) => { const l = D[table === 'faq' ? 'faq' : 'items'], [x] = l.splice(i, 1); l.splice(i + by, 0, x); draw(); await api('sort', 'PUT', { table, ids: l.map(z => z.id) }); };
const kill = async (path, title, text) => { if (!await ask(title, text, 'احذف')) return; await api(path, 'DELETE'); if (dlg.open) dlg.close(); await refresh(); toast('انحذف'); };
const DO = {
  tab: id => { tab = id; draw(); scrollTo(0, 0); $('.tabs [aria-current]').scrollIntoView({ inline: 'center', block: 'nearest' }); if (id !== 'site' && id !== 'me') return refresh(); },
  close: () => dlg.close(), metric: id => { metric = id; draw(); }, filt: id => { filt = id; draw(); },
  item: id => itemForm(id), cust: id => custForm(id), up: i => move('items', +i, -1), down: i => move('items', +i, 1), fup: i => move('faq', +i, -1), fdown: i => move('faq', +i, 1),
  faq: id => { const x = D.faq.find(f => f.id === id) || { published: 1 }; show(id ? 'تعديل سؤال' : 'سؤال جديد', 'faq', `<label>السؤال<input name="q" value="${esc(x.q)}" required></label><label>الجواب<textarea name="a" required>${esc(x.a)}</textarea></label><label class="ck"><input type="checkbox" name="published"${x.published ? ' checked' : ''}>منشور</label>`, save + del('delfaq', id), id ? { id } : {}); },
  delitem: id => kill('items/' + id, 'تحذف الخدمة؟', 'تنشال هي وصفحتها من الموقع. إذا تريد تخفيها بس، شيل علامة «منشورة».'),
  delcust: id => kill('customers/' + id, 'تحذف الزبون؟', 'ينحذف سجله نهائياً.'), delfaq: id => kill('faq/' + id, 'تحذف السؤال؟', 'ينشال من الموقع.'),
  delfile: id => kill('files/' + id, 'تحذف الملف؟', `${fileOf(id)?.name} ينحذف نهائياً.`),
  upload: async () => { const f = await choose(); if (f) { await send(f); await refresh(); } },
  quick: async id => { const f = await choose(ACC.file); if (!f) return; const file = await send(f), x = D.items.find(i => i.id === id); await api('items/' + id, 'PUT', { ...x, data: { ...x.data, file } }); await refresh(); toast('زر التحميل صار ينزّل الملف'); },
  pickup: async (n, b) => { const f = await choose(ACC[b.dataset.kind]); if (!f) return; const id = await send(f), s = $(`[name="${n}"]`, dlg); s.append(new Option(f.name, id, true, true)); },
  addpair: k => { $(`[data-list="${k}"]`, dlg).insertAdjacentHTML('beforeend', pair(k)); $(`[data-list="${k}"] .pair:last-child input`, dlg).focus(); }, unpair: (_, b) => b.closest('.pair').remove(),
  plan: m => {
    const f = $('form', dlg).elements, s = f.starts.value || D.today, d = new Date(s + 'T00:00:00Z'), dd = d.getUTCDate();
    if (+m) { d.setUTCMonth(d.getUTCMonth() + +m); if (d.getUTCDate() !== dd) d.setUTCDate(0); } else d.setUTCDate(dd + 3);
    f.starts.value = s; f.ends.value = d.toISOString().slice(0, 10); f.plan.value = { 0: 'تجربة 3 أيام', 1: 'شهر', 3: '3 أشهر', 12: 'سنة' }[m];
  },
  colors: () => { const c = { blue: '#1d35e0', orange: '#ff5c38', ivory: '#f6f3ec', ink: '#14161a' }; for (const k in c) $(`[name="colors.${k}"]`).value = c[k]; toast('اضغط «احفظ» حتى تتثبت'); },
  invite: () => show('ادعُ أدمن', 'invite', `<label>الصلاحية<select name="role">${['editor', 'manager', 'owner'].map(r => `<option value="${r}">${ROLE[r]}: ${ROLE_D[r]}</option>`).join('')}</select></label>`, '<button class="b go">سوّي رابط الدعوة</button>'),
  unvite: async id => { await api('admins/invite/' + id, 'DELETE'); await refresh(); toast('انلغت الدعوة'); },
  admin: id => { const a = D.admins.find(x => x.id === id); show(esc(a.name), 'admin', `<label>الصلاحية<select name="role">${Object.keys(ROLE).map(r => `<option value="${r}"${r === a.role ? ' selected' : ''}>${ROLE[r]}: ${ROLE_D[r]}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" name="active"${a.active ? ' checked' : ''}>حسابه شغال</label>`, `${save}<button type="button" class="b" data-do="reset" data-id="${id}">رابط كلمة مرور جديدة</button>${del('deladmin', id)}`, { id }); },
  reset: async id => { const r = await api(`admins/${id}/reset`, 'POST', {}); linkBox(r.token, 'رابط كلمة مرور جديدة', 'يخلي كلمة مرور جديدة لنفسه.'); },
  deladmin: id => kill('admins/' + id, 'تحذف الأدمن؟', 'يطلع من اللوحة فوراً وما يكدر يدخل.'),
  copy: async () => { const i = $('#lnk'); try { await navigator.clipboard.writeText(i.value); } catch { i.select(); document.execCommand('copy'); } toast('انسخ الرابط'); },
  csv: () => {
    const q = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    const t = [['الاسم', 'الرقم', 'الخدمة', 'الاشتراك', 'المبلغ', 'من', 'إلى', 'ملاحظات'], ...D.customers.map(c => [c.name, c.phone, c.item, c.plan, c.paid, c.starts, c.ends, c.note])].map(r => r.map(q).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = `oddatak-customers-${D.today}.csv`; a.click();
  },
  out: async () => { await api('logout', 'POST', {}); D = null; gate(); },
};
const FORM = {
  login: async f => { await api('login', 'POST', { email: f.email.value, key: await key(f.pass.value, f.email.value) }); tab = 'home'; await refresh(); },
  join: async (f, d) => { if (f.pass.value !== f.pass2.value) throw new Error('الكلمتين مو نفس الشي.'); await api('invite/' + d.t, 'POST', { name: f.name?.value, email: f.email.value, key: await key(f.pass.value, f.email.value) }); history.replaceState(null, '', '/admin'); await refresh(); toast('هلا بيك'); },
  site: async (f, d, el) => { await api('site', 'PUT', read(el)); await refresh(); toast('انحفظ، والموقع تحدّث'); },
  item: async (f, d, el) => {
    const a = read(el), b = { type: a._type, name: a._name, slug: a._slug, published: a._pub, data: a }; for (const k of ['_type', '_name', '_slug', '_pub']) delete a[k];
    for (const k of ['features', 'flow', 'facts']) a[k] = $$(`[data-pair="${k}"]`, el).map(p => ({ t: $('[data-t]', p).value, d: $('[data-d]', p).value }));
    a.size = D.items.find(i => i.id === d.id)?.data.size || '';
    await api('items' + (d.id ? '/' + d.id : ''), d.id ? 'PUT' : 'POST', b); dlg.close(); await refresh(); toast('انحفظت، والموقع تحدّث');
  },
  faq: async (f, d, el) => { await api('faq' + (d.id ? '/' + d.id : ''), d.id ? 'PUT' : 'POST', read(el)); dlg.close(); await refresh(); toast('انحفظ'); },
  cust: async (f, d, el) => { await api('customers' + (d.id ? '/' + d.id : ''), d.id ? 'PUT' : 'POST', read(el)); dlg.close(); await refresh(); toast('انحفظ'); },
  invite: async f => { const r = await api('admins', 'POST', { role: f.role.value }); await refresh(); linkBox(r.token, 'رابط الدعوة', 'يفتحه الأدمن الجديد ويخلي اسمه وكلمة مروره.'); },
  admin: async (f, d) => { await api('admins/' + d.id, 'PUT', { role: f.role.value, active: f.active.checked }); dlg.close(); await refresh(); toast('انحفظ'); },
  pass: async (f, d, el) => { await api('password', 'POST', { old: await key(f.old.value, D.me.email), key: await key(f.pass.value, D.me.email) }); el.reset(); toast('تبدلت كلمة المرور'); },
  none: async () => {},
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
  try { await DO[b.dataset.do](b.dataset.id, b); } catch (x) { if (D) toast(x.message, 1); }
});
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = $('.b.go', f), er = $('.err', f); if (er) er.textContent = ''; if (b?.disabled) return; if (b) b.disabled = true;
  try { await FORM[f.dataset.form](f.elements, f.dataset, f); } catch (x) { if (er?.isConnected) { er.textContent = x.message; er.scrollIntoView({ block: 'nearest' }); } else toast(x.message, 1); } finally { if (b) b.disabled = false; }
});
document.addEventListener('change', e => { if (e.target.matches('[data-type]')) kind(); });
document.addEventListener('input', e => { if (e.target.id === 'find') { find = e.target.value.trim(); const t = document.createElement('div'); t.innerHTML = VIEW.people(); $('#plist').innerHTML = $('#plist', t).innerHTML; } });
const boot = () => { const t = /^#i=([0-9a-f]{48})$/.exec(location.hash); return t ? joinPage(t[1]) : refresh().catch(e => { if (app.querySelector('.gate')) return; gate(); $('.err').textContent = e.message; }); };
addEventListener('hashchange', boot); boot();
}
