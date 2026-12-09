/* =====================================================================
 * Wareg Rek — ANTARMUKA
 * ===================================================================== */
(function () {
'use strict';
const F = window.FRS;
const { HOUR, MIN, STATUS } = F;

/* ---------- penyimpanan aman ---------- */
function memoryStore() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; }
let store, sessionStore, storageOk = true;
try { store = window.localStorage; store.setItem('wr.test', '1'); store.removeItem('wr.test'); } catch (e) { store = memoryStore(); storageOk = false; }
/* sesi per tab: dua tab dapat masuk sebagai peran berbeda, data tetap berbagi */
try { sessionStore = window.sessionStorage; sessionStore.getItem('x'); } catch (e) { sessionStore = memoryStore(); }
const app = new F.WaregRekService(store);

const state = { userId: sessionStore.getItem('wr.session') || null, view: 'radar', tab: '', food: 'all', storage: '', area: 'city', q: '', sort: 'terbaru', selected: null, txStatus: 'all', txKind: 'all', txQ: '' };
const me = () => state.userId ? app.user(state.userId) : null;
if (state.userId && !me()) state.userId = null;
if (me()) { state.view = 'work'; state.tab = 'ringkasan'; }

/* ---------- utilitas ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeSrc = s => /^(https:\/\/|data:image\/)/.test(s || '') ? s : F.illustration('food');
const img = (src, alt, kind = 'food', cls = '') => `<img class="${cls}" src="${esc(safeSrc(src))}" alt="${esc(alt)}" data-fb="${kind}" loading="lazy">`;
document.addEventListener('error', e => {
  const t = e.target;
  if (t && t.tagName === 'IMG' && t.dataset.fb) { const k = t.dataset.fb; delete t.dataset.fb; t.src = F.illustration(k); }
}, true);
const dt = ms => ms ? new Date(ms).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB' : '–';
const km = n => !isFinite(n) ? 'jalur belum tersedia' : n === 0 ? 'satu kecamatan' : n.toLocaleString('id-ID') + ' km';
const win = (s, e) => F.hhmm(s) + '–' + F.hhmm(e) + ' WIB';
function left(expiresAt) {
  const s = Math.floor((expiresAt - Date.now()) / 1000);
  if (s <= 0) return 'Waktu habis';
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = n => String(n).padStart(2, '0');
  return h >= 24 ? Math.floor(h / 24) + ' hari ' + (h % 24) + ' jam' : p(h) + ':' + p(m) + ':' + p(s % 60);
}
const timer = (ms, cls = 'glass', pre = '⏱ ', warn = 6 * HOUR) => `<span class="${cls} num ${ms - Date.now() < warn ? 'urgent' : ''}" data-exp="${ms}" data-pre="${esc(pre)}" data-warn="${warn}">${esc(pre)}${left(ms)}</span>`;
const options = (list, sel, ph) => (ph ? `<option value="">${esc(ph)}</option>` : '') + list.map(v => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
const districtNames = () => app.db.districts.map(d => d.name).sort((a, b) => a.localeCompare(b));
const addBtn = (u, cls = '') => btn('add', '+ Unggah paket', cls, '', u.verification !== 'verified');
const kindOf = u => u.kind || F.kindOfType(u.orgType);
const kindBadge = k => F.KINDS[k] ? `<span class="badge kind kind-${k}">${esc(F.KINDS[k].label)}</span>` : '';
const verBadge = u => u.verification === 'verified' ? '<span class="badge">✓ Terverifikasi</span>' : u.verification === 'rejected' ? '<span class="badge clay">Verifikasi ditolak</span>' : '<span class="badge honey">Menunggu verifikasi</span>';
const statusBadge = s => `<span class="badge ${{ pending: 'honey', rejected: 'clay', approved: '', picked: 'clay', done: 'solid', cancelled: 'gray', expired: 'gray' }[s]}">${esc(STATUS[s])}</span>`;
const rating = u => { const r = app.ratingOf(u.id); return r.count ? `★ ${r.avg.toLocaleString('id-ID')} (${r.count})` : 'Belum ada penilaian'; };
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const waLink = (num, text) => 'https://wa.me/' + encodeURIComponent(num) + '?text=' + encodeURIComponent(text);
const ext = (href, label, cls) => `<a class="btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const empty = (t, extra = '') => `<div class="empty"><p>${t}</p>${extra}</div>`;
const head = (title, sub, actions = '') => `<div class="row between pagehead"><div class="grow stack" style="gap:5px"><h1>${title}</h1><p class="muted">${sub}</p></div><div class="row">${actions}</div></div>`;
const btn = (act, label, cls = '', data = '', off = false) => `<button type="button" class="btn ${cls}" data-act="${act}" ${data} ${off ? 'disabled' : ''}>${label}</button>`;
const proof = (src, caption, kind) => `<figure class="proof">${src ? `<button type="button" class="zoom" data-act="zoom" aria-label="Perbesar ${esc(caption)}">${img(src, caption, kind)}</button>` : '<div class="none">Belum diunggah</div>'}<figcaption>${esc(caption)}</figcaption></figure>`;
const proofs = c => app.needsDistribution(c)
  ? `<div class="proofs">${proof(c.photo1, 'Foto 1 · Serah terima di resto', 'handover')}${proof(c.photo2, 'Foto 2 · Distribusi ke penerima akhir', 'share')}</div>`
  : `<div class="proofs">${proof(c.photo1, 'Foto serah terima makanan', 'handover')}</div>`;
const allergenText = a => a && a.length ? 'Mengandung: ' + a.join(', ') : 'Penyedia tidak melaporkan alergen';
const halalBadge = h => `<span class="badge ${h === 'Halal' ? '' : h === 'Non-halal' ? 'clay' : 'honey'}">${h === 'Belum diketahui' ? 'Halal belum diketahui' : esc(h)}</span>`;
const byWho = { receiver: 'penerima', donor: 'penyedia', admin: 'pengelola', system: 'sistem' };

function toast(text, type = '') {
  const el = document.createElement('div'); el.className = 'toast ' + type; el.textContent = text;
  $('#toasts').appendChild(el);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(() => el.remove(), 4800);
}
/* jalankan aksi layanan; tampilkan pesan, lalu gambar ulang */
function run(fn, okMsg) {
  try { const r = fn(); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg); closeModal(); render(); return true; }
  catch (e) {
    if (!(e instanceof F.AppError)) console.error(e);
    const msg = e instanceof F.AppError ? e.message : 'Terjadi kendala. Coba muat ulang halaman.';
    const box = $('#modal .error'); if (box) box.textContent = msg; else { toast(msg, 'warn'); render(); }
    return false;
  }
}

/* ---------- foto: perkecil sebelum disimpan ---------- */
function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) return reject(new F.AppError('Gunakan foto JPG, PNG, atau WebP.'));
    if (file.size > 12e6) return reject(new F.AppError('Ukuran foto maksimal 12 MB.'));
    const fr = new FileReader();
    fr.onerror = () => reject(new F.AppError('Foto tidak dapat dibaca.'));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new F.AppError('Berkas foto rusak atau tidak didukung.'));
      im.onload = () => {
        const k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k));
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', .7));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

/* ---------- unduhan CSV ---------- */
const downloadsReady = window.claude && window.claude.use ? window.claude.use('downloads').catch(() => null) : null;
async function saveCsv(filename, rows) {
  const data = F.toCsv(rows);
  try {
    if (downloadsReady) {
      const d = await downloadsReady;
      if (!d) return openModal('Salin isi CSV', `<p class="muted">Unduhan tidak tersedia di tampilan ini. Salin teks berikut, lalu simpan sebagai ${esc(filename)}.</p><textarea rows="10" readonly aria-label="Isi CSV">${esc(data)}</textarea>`);
      await d.save({ filename, data });
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }
    toast('Arsip ' + filename + ' disiapkan.');
  } catch (e) { toast('Unduhan dibatalkan atau tidak diizinkan.', 'warn'); }
}

/* =====================================================================
 * PETA (Leaflet; bila gagal dimuat, memakai peta ringkas SVG)
 * ===================================================================== */
let maps = [];
function destroyMaps() { maps.forEach(m => m.destroy()); maps = []; }
function makeMap(el, { markers = [], route = [], onPick = null, network = true, pick = null }) {
  const edges = network ? app.db.edges.map(e => ({ e, a: app.district(e.a), b: app.district(e.b) })) : [];
  const handle = window.L ? leafletMap(el, markers, route, onPick, edges, pick) : svgMap(el, markers, route, onPick, edges, pick);
  maps.push(handle); return handle;
}
function leafletMap(el, markers, route, onPick, edges, pick) {
  const L = window.L;
  const map = L.map(el, { scrollWheelZoom: false }).setView([-7.29, 112.745], 12);
  let loaded = 0, errored = 0;
  const note = () => { if (!loaded && errored > 2 && !$('.map-note', el)) el.insertAdjacentHTML('beforeend', '<div class="map-note">Peta jalan tidak termuat di sini. Titik dan jalur antarwilayah tetap ditampilkan.</div>'); };
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' })
    .on('tileload', () => loaded++).on('tileerror', () => { errored++; note(); }).addTo(map);
  edges.forEach(({ e, a, b }) => L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color: '#8FB096', weight: 1.5, opacity: .55, dashArray: '3 6' }).bindTooltip(esc(e.a + ' – ' + e.b + ': ' + e.km + ' km')).addTo(map));
  app.db.districts.forEach(d => L.circleMarker([d.lat, d.lng], { radius: 3, color: '#4F7259', weight: 1, fillOpacity: .8 }).bindTooltip(esc(d.name)).addTo(map));
  if (route.length > 1) L.polyline(route, { color: '#C86D51', weight: 5, opacity: .85 }).addTo(map);
  const refs = {};
  markers.forEach(m => {
    const mk = L.marker([m.lat, m.lng], { title: m.title, icon: L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 38], popupAnchor: [0, -34], html: `<div class="pinmark ${m.kind || ''}"><span>${esc(m.text)}</span></div>` }) }).addTo(map);
    if (m.popup) mk.bindPopup(m.popup);
    if (m.onClick) mk.on('click', m.onClick);
    refs[m.id] = mk;
  });
  if (markers.length > 1) map.fitBounds(markers.map(m => [m.lat, m.lng]).concat(route), { padding: [48, 48], maxZoom: 14 });
  let pm = null;
  if (pick) {
    pm = L.marker([pick.lat, pick.lng], { draggable: true, title: 'Titik lokasi Anda', icon: L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 38], html: '<div class="pinmark home"><span>★</span></div>' }) }).addTo(map);
    pm.on('dragend', () => { const p = pm.getLatLng(); if (onPick) onPick(p.lat, p.lng); });
    map.setView([pick.lat, pick.lng], 15);
  }
  if (onPick) map.on('click', e => { if (pm) pm.setLatLng(e.latlng); onPick(e.latlng.lat, e.latlng.lng); });
  setTimeout(() => map.invalidateSize(), 80);
  return { destroy: () => map.remove(), focus: id => { const m = refs[id]; if (m) { map.panTo(m.getLatLng()); m.openPopup(); } } };
}
function svgMap(el, markers, route, onPick, edges, pick) {
  const pts = app.db.districts.concat(markers, pick ? [pick] : []);
  const lats = pts.map(p => p.lat), lngs = pts.map(p => p.lng);
  const B = { w: Math.min(...lngs) - .008, e: Math.max(...lngs) + .016, n: Math.max(...lats) + .012, s: Math.min(...lats) - .008 };
  const W = 800, H = Math.round(W * (B.n - B.s) / (B.e - B.w));
  const xy = (lat, lng) => [(lng - B.w) / (B.e - B.w) * W, (B.n - lat) / (B.n - B.s) * H];
  const lines = edges.map(({ e, a, b }) => { const p = xy(a.lat, a.lng), q = xy(b.lat, b.lng); return `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="#A9C2AE" stroke-width="2" stroke-dasharray="4 6"><title>${esc(e.a + ' – ' + e.b + ': ' + e.km + ' km')}</title></line>`; }).join('');
  const dots = app.db.districts.map(d => { const p = xy(d.lat, d.lng); return `<circle cx="${p[0]}" cy="${p[1]}" r="5" fill="#4F7259"/><text x="${p[0] + 8}" y="${p[1] + 17}" font-size="14" fill="#3D5546">${esc(d.name)}</text>`; }).join('');
  const path = route.length > 1 ? `<polyline points="${route.map(r => xy(r[0], r[1]).join(',')).join(' ')}" fill="none" stroke="#C86D51" stroke-width="7" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>` : '';
  const pins = markers.map((m, i) => { const [x, y] = xy(m.lat, m.lng); return `<g class="mk" data-i="${i}" tabindex="0" role="button" aria-label="${esc(m.title)}" style="cursor:pointer"><title>${esc(m.title)}</title><circle cx="${x}" cy="${y - 20}" r="19" fill="${m.kind === 'home' ? '#C86D51' : m.kind === 'done' ? '#8B9A8F' : '#183628'}" stroke="#fff" stroke-width="4"/><text x="${x}" y="${y - 14}" text-anchor="middle" font-size="16" font-weight="800" fill="#fff">${esc(m.text)}</text></g>`; }).join('');
  const pinAt = (lat, lng) => { const [x, y] = xy(lat, lng); return `<circle cx="${x}" cy="${y - 20}" r="19" fill="#C86D51" stroke="#fff" stroke-width="4"/><text x="${x}" y="${y - 14}" text-anchor="middle" font-size="16" font-weight="800" fill="#fff">★</text>`; };
  el.innerHTML = `<svg class="fallback" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Peta ringkas Kota Surabaya">${lines}${dots}${path}${pins}<g id="pick-pin">${pick ? pinAt(pick.lat, pick.lng) : ''}</g></svg><div class="map-note">Peta ringkas (peta jalan interaktif belum termuat).</div>`;
  const note = $('.map-note', el);
  const show = m => { note.textContent = m.title; if (m.onClick) m.onClick(); };
  el.querySelectorAll('.mk').forEach(g => { const m = markers[g.dataset.i]; g.addEventListener('click', ev => { ev.stopPropagation(); show(m); }); g.addEventListener('keydown', ev => { if (ev.key === 'Enter') show(m); }); });
  if (onPick) $('svg', el).addEventListener('click', ev => {
    const s = ev.currentTarget, pt = s.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(s.getScreenCTM().inverse());
    const lat = B.n - p.y / H * (B.n - B.s), lng = B.w + p.x / W * (B.e - B.w);
    if (pick) $('#pick-pin', el).innerHTML = pinAt(lat, lng);
    onPick(lat, lng);
  });
  return { destroy: () => { el.innerHTML = ''; }, focus: id => { const m = markers.find(x => x.id === id); if (m) note.textContent = m.title; } };
}

/* =====================================================================
 * KERANGKA & LANDING
 * ===================================================================== */
/* logo: daun semanggi Suroboyo (empat anak daun) dengan sebutir nasi di tengah */
const LEAF = '<path d="M0 0C-7-3-8-12 0-13.5C8-12 7-3 0 0Z"/>';
const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="#1D3F32"/><circle cx="20" cy="20" r="15.5" fill="none" stroke="#B2CDA8" stroke-width="1" stroke-dasharray="2.2 2.6"/><g transform="translate(20 20)" fill="#E3EEDA">' + [0, 90, 180, 270].map(a => `<g transform="rotate(${a}) translate(0 -1.2)">${LEAF}</g>`).join('') + '</g><ellipse cx="20" cy="20" rx="2.1" ry="3" fill="#CC5236" transform="rotate(35 20 20)"/></svg>';

/* maskot orisinal Wareg Rek: hiu dan buaya (lambang Surabaya) membawa semangkuk makanan hangat */
const MASCOT_L = `<svg class="mascot" viewBox="0 0 160 200" aria-hidden="true"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="2.6s" begin="0s" repeatCount="indefinite"/>
<path d="M56 170L36 194L72 184L80 194L88 184L124 194L104 170Z" fill="#5E93B5" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M40 92C40 62 60 44 82 44C108 44 126 62 126 92L122 172Q82 186 44 172Z" fill="#6AA3C6" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M60 100C60 84 104 84 106 100L104 164Q82 172 64 164Z" fill="#DCE9F1"/>
<path d="M72 46L84 8L102 46Z" fill="#5E93B5" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M44 70L18 92L44 96Z" fill="#5E93B5" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M44 58Q82 40 124 58" stroke="#2F7A5A" stroke-width="7" fill="none" stroke-linecap="round"/>
<circle cx="70" cy="72" r="11" fill="#fff" stroke="#1D3F32" stroke-width="2.5"/><circle cx="73" cy="73" r="5" fill="#1D3F32"/><circle cx="102" cy="72" r="11" fill="#fff" stroke="#1D3F32" stroke-width="2.5"/><circle cx="105" cy="73" r="5" fill="#1D3F32"/>
<path d="M58 96Q84 120 112 94Q84 100 58 96Z" fill="#fff" stroke="#1D3F32" stroke-width="2.2" stroke-linejoin="round"/><path d="M66 98l3 5 4-4 4 6 4-6 4 7 4-7 4 6 4-5 3 3" stroke="#1D3F32" stroke-width="1.5" fill="none"/>
<g><g stroke="#8DAF98" stroke-width="2" fill="none" stroke-linecap="round"><path d="M108 112q-4 -6 0 -12t0 -12"><animate attributeName="opacity" values="0;.9;0" dur="2.2s" begin="0s" repeatCount="indefinite"/></path><path d="M116 112q-4 -6 0 -12t0 -12"><animate attributeName="opacity" values="0;.9;0" dur="2.2s" begin="0.7s" repeatCount="indefinite"/></path><path d="M124 112q-4 -6 0 -12t0 -12"><animate attributeName="opacity" values="0;.9;0" dur="2.2s" begin="1.3s" repeatCount="indefinite"/></path></g><path d="M96 122h40q-2 24-20 24t-20-24z" fill="#FFFDF5" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/><path d="M99 125h34" stroke="#1D3F32" stroke-width="2.5"/><ellipse cx="116" cy="121" rx="15" ry="4.5" fill="#7A4A2B" stroke="#1D3F32" stroke-width="2"/><circle cx="112" cy="119" r="3.2" fill="#FFFDF5"/><circle cx="112" cy="119" r="1.4" fill="#F4C04E"/></g>
<g><path d="M44 112L24 134" stroke="#1D3F32" stroke-width="12" stroke-linecap="round"/><path d="M44 112L24 134" stroke="#6AA3C6" stroke-width="8" stroke-linecap="round"/><animateTransform attributeName="transform" type="rotate" values="-8 44 112;14 44 112;-8 44 112" dur="1.3s" repeatCount="indefinite"/></g>
</g></svg>`;
const MASCOT_R = `<svg class="mascot flip" viewBox="0 0 160 200" aria-hidden="true"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="2.9s" begin=".5s" repeatCount="indefinite"/>
<path d="M52 172C28 176 20 196 6 198C28 200 54 192 72 180Z" fill="#6AAE4C" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M44 96C44 66 62 50 84 50C108 50 124 66 124 96L120 172Q82 186 48 172Z" fill="#7DBB5A" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M62 104C62 90 104 90 104 104L102 164Q82 172 64 164Z" fill="#F1E9A8"/>
<g fill="#5E9E42"><circle cx="58" cy="84" r="4"/><circle cx="112" cy="90" r="4"/><circle cx="52" cy="130" r="4"/><circle cx="116" cy="132" r="4"/></g>
<path d="M84 78C84 62 120 62 138 74C150 82 148 100 134 102L84 100Z" fill="#7DBB5A" stroke="#1D3F32" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M92 94Q116 108 142 96" stroke="#1D3F32" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M104 99l3 6 3-5M120 99l3 6 3-5" stroke="#1D3F32" stroke-width="1.8" fill="#fff" stroke-linejoin="round"/>
<circle cx="130" cy="78" r="2.2" fill="#1D3F32"/>
<circle cx="76" cy="58" r="13" fill="#fff" stroke="#1D3F32" stroke-width="2.5"/><circle cx="80" cy="60" r="5.5" fill="#1D3F32"/><circle cx="104" cy="56" r="11" fill="#fff" stroke="#1D3F32" stroke-width="2.5"/><circle cx="107" cy="58" r="4.5" fill="#1D3F32"/>
<path d="M48 54C60 42 84 40 100 50" stroke="#CC5236" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M60 126h46v32H60z" fill="#F4D58D" stroke="#1D3F32" stroke-width="2.2"/><path d="M66 134h34M66 142h24" stroke="#CC5236" stroke-width="2.4" stroke-linecap="round"/>
<g><path d="M120 120L142 98" stroke="#1D3F32" stroke-width="12" stroke-linecap="round"/><path d="M120 120L142 98" stroke="#7DBB5A" stroke-width="8" stroke-linecap="round"/><animateTransform attributeName="transform" type="rotate" values="8 120 120;-14 120 120;8 120 120" dur="1.5s" begin=".4s" repeatCount="indefinite"/></g>
</g></svg>`;
const MARQUEE = `<section class="marquee" aria-label="Wareg Rek"><svg class="marquee-bg" viewBox="0 70 1200 290" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><symbol id="f-rawon" viewBox="0 0 80 80"><path d="M8 38h64q-2 30-32 30T8 38z" fill="#FFFDF5" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="40" cy="38" rx="32" ry="8" fill="#5A3622" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="30" cy="36" r="6" fill="#FFFDF5" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="30" cy="36" r="2.4" fill="#F4C04E"/><path d="M48 33l8-3M52 38l9-1" stroke="#E8DFA8" stroke-width="2.6"/></symbol><symbol id="f-sate" viewBox="0 0 80 80"><path d="M8 66L72 14" stroke="#B98A52" stroke-width="3" stroke-linecap="round"/><g fill="#A5532C" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><rect x="22" y="40" width="13" height="13" rx="3" transform="rotate(-38 28 46)"/><rect x="35" y="30" width="13" height="13" rx="3" transform="rotate(-38 41 36)"/><rect x="48" y="20" width="13" height="13" rx="3" transform="rotate(-38 54 26)"/></g></symbol><symbol id="f-lontong" viewBox="0 0 80 80"><path d="M14 24h52v36q-26 10-52 0z" fill="#9CC98A" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 24q26-10 52 0" fill="#E8F2D6" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 30v30M40 30v32M54 30v30" stroke="#5E9E42" stroke-width="2"/></symbol><symbol id="f-tahu" viewBox="0 0 80 80"><ellipse cx="40" cy="52" rx="32" ry="12" fill="#FFFDF5" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48q22-14 44 0q-4 8-22 8t-22-8z" fill="#9A5B2E" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><g fill="#F1D98C" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><rect x="22" y="34" width="14" height="14" rx="3"/><rect x="40" y="30" width="14" height="14" rx="3"/></g><path d="M30 28l4-6M46 24l4-6" stroke="#5E9E42" stroke-width="3"/></symbol><symbol id="f-es" viewBox="0 0 80 80"><path d="M20 22h40l-5 46H25z" fill="#E7F0D8" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M23 40h34l-2 28H25z" fill="#8A5A3C"/><path d="M20 22h40l-5 46H25z" fill="none" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M44 22l8-16" stroke="#CC5236" stroke-width="4"/><circle cx="34" cy="52" r="3" fill="#F4D58D"/><circle cx="46" cy="58" r="3" fill="#F4D58D"/></symbol><symbol id="f-klover" viewBox="0 0 80 80"><g transform="translate(40 40)" fill="#6FA870" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><g transform="rotate(0) translate(0 -3)"><path d="M0 0C-12-5-13-20 0-24C13-20 12-5 0 0Z"/></g><g transform="rotate(90) translate(0 -3)"><path d="M0 0C-12-5-13-20 0-24C13-20 12-5 0 0Z"/></g><g transform="rotate(180) translate(0 -3)"><path d="M0 0C-12-5-13-20 0-24C13-20 12-5 0 0Z"/></g><g transform="rotate(270) translate(0 -3)"><path d="M0 0C-12-5-13-20 0-24C13-20 12-5 0 0Z"/></g></g></symbol><symbol id="f-rujak" viewBox="0 0 80 80"><ellipse cx="40" cy="52" rx="32" ry="12" fill="#FFFDF5" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 48q26-20 52 0q-6 10-26 10t-26-10z" fill="#6B3E2A" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><g fill="#E8B6A0" stroke="#1D3F32" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><circle cx="30" cy="42" r="6"/><circle cx="46" cy="38" r="6"/></g><path d="M52 46l8-8" stroke="#CC5236" stroke-width="4"/></symbol><linearGradient id="mq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D5E6C9"/><stop offset="1" stop-color="#EEF1D9"/></linearGradient></defs><rect width="1200" height="420" fill="url(#mq)"/><path d="M0 360q50-20 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0V420H0z" fill="#BFD9C3" opacity=".7"/><g transform="translate(60 40) rotate(-12 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.5s" begin="1.5s" repeatCount="indefinite"/><use href="#f-rawon" width="78" height="78"/></g></g><g transform="translate(190 260) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.5s" begin="1.3s" repeatCount="indefinite"/><use href="#f-sate" width="70" height="70"/></g></g><g transform="translate(40 200) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.5s" begin="0.9s" repeatCount="indefinite"/><use href="#f-lontong" width="62" height="62"/></g></g><g transform="translate(150 330) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="8.5s" begin="0.2s" repeatCount="indefinite"/><use href="#f-es" width="70" height="70"/></g></g><g transform="translate(300 70) rotate(8 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="8.5s" begin="0.4s" repeatCount="indefinite"/><use href="#f-klover" width="62" height="62"/></g></g><g transform="translate(380 300) rotate(-12 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.5s" begin="0.3s" repeatCount="indefinite"/><use href="#f-tahu" width="62" height="62"/></g></g><g transform="translate(930 60) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="8.5s" begin="1.2s" repeatCount="indefinite"/><use href="#f-rujak" width="62" height="62"/></g></g><g transform="translate(1060 250) rotate(-12 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.5s" begin="1.9s" repeatCount="indefinite"/><use href="#f-sate" width="62" height="62"/></g></g><g transform="translate(1130 60) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.5s" begin="1.9s" repeatCount="indefinite"/><use href="#f-lontong" width="62" height="62"/></g></g><g transform="translate(980 320) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.5s" begin="0.6s" repeatCount="indefinite"/><use href="#f-es" width="62" height="62"/></g></g><g transform="translate(850 210) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="8.5s" begin="1.3s" repeatCount="indefinite"/><use href="#f-klover" width="78" height="78"/></g></g><g transform="translate(260 170) rotate(14 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.5s" begin="1.9s" repeatCount="indefinite"/><use href="#f-rujak" width="78" height="78"/></g></g><g transform="translate(720 330) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.5s" begin="0.7s" repeatCount="indefinite"/><use href="#f-tahu" width="70" height="70"/></g></g><g transform="translate(470 360) rotate(8 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.5s" begin="0.1s" repeatCount="indefinite"/><use href="#f-rawon" width="62" height="62"/></g></g><g transform="translate(20 130) rotate(-8 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7s" repeatCount="indefinite"/><use href="#f-rawon" width="88" height="88"/></g></g><g transform="translate(100 100) rotate(10 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="8.5s" repeatCount="indefinite"/><use href="#f-sate" width="80" height="80"/></g></g><g transform="translate(12 260) rotate(6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.5s" repeatCount="indefinite"/><use href="#f-tahu" width="84" height="84"/></g></g><g transform="translate(1050 150) rotate(-10 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.5s" repeatCount="indefinite"/><use href="#f-lontong" width="86" height="86"/></g></g><g transform="translate(1120 230) rotate(8 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.8s" repeatCount="indefinite"/><use href="#f-rawon" width="84" height="84"/></g></g><g transform="translate(1000 90) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="8s" repeatCount="indefinite"/><use href="#f-es" width="82" height="82"/></g></g><g transform="translate(600 330) rotate(0 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7s" repeatCount="indefinite"/><use href="#f-rujak" width="70" height="70"/></g></g><g transform="translate(360 120) rotate(0 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="9s" repeatCount="indefinite"/><use href="#f-klover" width="60" height="60"/></g></g><g transform="translate(820 300) rotate(12 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="8.5s" repeatCount="indefinite"/><use href="#f-klover" width="62" height="62"/></g></g><g transform="translate(690 60) rotate(-14 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.3s" repeatCount="indefinite"/><use href="#f-sate" width="70" height="70"/></g></g><g transform="translate(250 320) rotate(8 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="6.6s" repeatCount="indefinite"/><use href="#f-es" width="70" height="70"/></g></g><g transform="translate(950 330) rotate(-6 40 40)" opacity=".95"><g><animateTransform attributeName="transform" type="translate" values="0 0;0 -9;0 0" dur="7.7s" repeatCount="indefinite"/><use href="#f-tahu" width="72" height="72"/></g></g></svg><div class="marquee-in">${MASCOT_L}<div class="marquee-title"><h1 class="brand-big">Wareg <i>Rek</i></h1><p>Berbagi makanan, arek Suroboyo</p></div>${MASCOT_R}</div></section>`;

function topbar() {
  const u = me();
  let right;
  if (!u) right = btn('auth', 'Masuk / Daftar');
  else {
    const unread = app.db.notifications.filter(n => n.userId === u.id && !n.read).length;
    right = (state.view === 'work' ? btn('radar', 'Radar Kota', 'ghost sm') : btn('work', 'Ruang Kerja', 'sm')) + btn('inbox', 'Notifikasi' + (unread ? ` <span class="badge clay">${unread}</span>` : ''), 'soft sm') + btn('logout', 'Keluar', 'ghost sm');
  }
  return `<header class="topbar"><div><button class="brand" data-act="radar">${LOGO}<span class="wordmark">Wareg <i>Rek</i><small>Berbagi makanan, arek Suroboyo</small></span></button><nav class="row" style="justify-content:flex-end">${right}</nav></div></header>`;
}

/* cara kerja: yang tampil menyesuaikan peran yang sedang masuk */
const HOW_PROVIDER = `<ol class="how "><li><b>1</b><span><strong>Unggah makanan.</strong> Isi menu, porsi, jam ambil, dan foto.</span></li><li><b>2</b><span><strong>Setujui pengajuan.</strong> Lihat siapa yang mengajukan, lalu pilih yang Anda setujui.</span></li><li><b>3</b><span><strong>Beri PIN jemput.</strong> PIN muncul setelah Anda menyetujui, dan dibagikan ke penerima.</span></li><li><b>4</b><span><strong>Serahkan makanan.</strong> Cocokkan PIN saat penerima tiba, lalu tandai selesai.</span></li></ol>`;
const HOW_RECEIVER = `<ol class="how "><li><b>1</b><span><strong>Ajukan klaim.</strong> Pilih paket yang cocok, sampaikan keperluan Anda.</span></li><li><b>2</b><span><strong>Terima PIN.</strong> Kalau disetujui penyedia, PIN jemput dan kontak penyedia terbuka.</span></li><li><b>3</b><span><strong>Ambil makanan.</strong> Datang sesuai jam ambil dan tunjukkan PIN.</span></li><li><b>4</b><span><strong>Kirim foto bukti.</strong> Wajib diisi: panti dan relawan dua foto, perorangan satu foto.</span></li></ol>`;
function howBand(u) {
  if (!u || u.role === 'admin') return '';
  const prov = `<div class="track"><h3><span>Untuk penyedia</span></h3>${HOW_PROVIDER}</div>`;
  const rec = `<div class="track"><h3><span>Untuk penerima</span></h3>${HOW_RECEIVER}</div>`;
  const body = !u ? prov + rec : u.role === 'donor' ? prov : rec;
  const head = !u ? 'Caranya gampang, Rek' : u.role === 'donor' ? 'Alur untuk penyedia' : 'Alur untuk penerima';
  return `<section class="band" aria-label="Cara kerja"><h2>${head}</h2><div class="tracks${u ? ' one' : ''}">${body}</div></section>`;
}

const ABOUT = `<section class="about" aria-label="Tentang Wareg Rek"><div class="about-in"><article><h3>Punya makanan layak yang berlebih?</h3><p>Restoran, toko roti, katering, dan kafe di Surabaya bisa menayangkan sisa makanan yang masih layak, lalu membagikannya kepada yang membutuhkan.</p></article><article><h3>Butuh makan hari ini?</h3><p>Panti, relawan, pelajar, mahasiswa, dan warga bisa mengajukan, lalu menjemput dengan PIN dari penyedia.</p></article></div><p class="muted small center-text">Masuk dengan Gmail untuk melihat paket makanan yang tersedia.</p></section>`;
function radarPage() {
  const u = me(), saved = app.cityRecap().total;
  const active = app.activeDonations();
  const portions = F.countPortionsRecursive(app.foodTree(active, d => d.remaining).root);
  const verified = app.db.users.filter(x => x.role !== 'admin' && x.verification === 'verified').length;
  const areaOpts = ['<option value="city">Semua kecamatan</option>'].concat(app.districtTree(active, d => d.remaining).root.children.map(w =>
    `<optgroup label="${esc(w.label)}"><option value="${esc(w.key)}">Seluruh ${esc(w.label)} (${F.countPortionsRecursive(w)})</option>${w.children.map(k => `<option value="${esc(k.key)}">${esc(k.label)} (${F.countPortionsRecursive(k)})</option>`).join('')}</optgroup>`)).join('');
  const sorts = [['terbaru', 'Terbaru'], ['habis', 'Segera habis'], ['porsi', 'Porsi terbanyak']].concat(u && u.role === 'receiver' ? [['dekat', 'Terdekat dari saya']] : []);
  return `${MARQUEE}
  <section class="hero" aria-label="Tentang Wareg Rek">
    <div class="hero-copy stack">
      <p class="kicker"><span class="stamp">Rek!</span> Berbagi makanan se-Surabaya</p>
      <h2 class="hero-h">Makanan yang masih layak konsumsi, <em>dijemput</em> ben podo wareg.</h2>
      <p class="lede">Wareg Rek menyambungkan dapur-dapur Surabaya dengan panti, relawan, mahasiswa, dan warga yang ingin makan layak hari ini. Ambil seperlunya, bagikan selebihnya.</p>
      ${u ? `<div class="row center">${btn('to-cards', 'Lihat paket hari ini')}</div>` : ''}
      ${u ? `<div class="stats"><span><b>${portions}</b>porsi masih ada</span><span><b>${new Set(active.map(d => d.donorId)).size}</b>dapur lagi berbagi</span><span><b>${saved}</b>porsi sudah terselamatkan</span><span><b>${verified}</b>akun terverifikasi</span></div>` : ''}
    </div>
  </section>
  ${u ? `${howBand(u)}
  <main class="radar" id="etalase-kota">
    <section class="stack" aria-label="Etalase makanan surplus">
      <div class="sec-head"><h2>Siap dijemput hari ini</h2><p class="muted">Pilih yang paling dekat, ajukan, lalu tunggu kabar dari penyedia.</p></div>
      <div class="chips" id="chips" role="group" aria-label="Jenis hidangan"></div>
      <div class="filters"><label class="field grow">Cari<input class="input" id="f-q" type="search" placeholder="Nama hidangan, resto, atau kecamatan" value="${esc(state.q)}" autocomplete="off"></label>
        <label class="field">Urutkan<select id="f-sort">${sorts.map(([k, l]) => `<option value="${k}" ${state.sort === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="field">Suhu penyimpanan<select id="f-storage"></select></label><label class="field">Kecamatan<select id="f-area">${areaOpts}</select></label></div>
      <p class="muted small" id="result-count" aria-live="polite"></p>
      <div class="cards" id="cards"></div>
    </section>
    <aside class="card radar-map"><div class="map-head"><div class="row between"><h3>Radar Kota</h3><span class="row small muted"><i class="live-dot"></i> diperbarui otomatis</span></div><p class="small muted">Lokasi di peta berupa perkiraan. Alamat lengkap diberikan setelah klaim disetujui.</p></div><div class="map" id="radar-map"></div></aside>
  </main>` : ABOUT}
  <footer class="foot"><span>Wareg Rek · prototipe. Seluruh akun, usaha, dan transaksi awal adalah data contoh.</span><button class="link" data-act="help">Bantuan</button><button class="link" data-act="terms">Syarat &amp; Privasi</button><button class="link" data-act="reset-ask">Muat ulang data contoh</button></footer>`;
}

function foodCard(d, forReceiver) {
  const u = app.user(d.donorId), mine = me();
  const dist = mine && mine.role === 'receiver' ? ' · ' + km(app.distanceKm(mine.district, d.district)) : '';
  const locked = mine && mine.role === 'receiver' && app.lockingClaims(mine.id).length > 0;
  const waiting = mine && app.db.claims.some(c => c.receiverId === mine.id && c.donationId === d.id && c.status === 'pending');
  const rt = app.ratingOf(u.id);
  let action;
  if (mine && mine.role === 'donor') action = '<p class="small muted">Klaim hanya untuk akun Penerima Manfaat.</p>';
  else if (mine && mine.role === 'admin') action = '';
  else if (mine && mine.role === 'receiver' && mine.verification !== 'verified') action = btn('claim', mine.verification === 'rejected' ? 'Verifikasi ditolak' : 'Menunggu verifikasi admin', 'block', '', true);
  else if (locked) action = btn('claim', '🔒 Klaim terkunci', 'block clay', '', true);
  else if (waiting) action = btn('claim', 'Menunggu keputusan penyedia', 'block', '', true);
  else action = btn('claim', 'Ajukan klaim', 'block', `data-id="${esc(d.id)}"`);
  return `<article class="card food ${state.selected === d.donorId && !forReceiver ? 'sel' : ''}">
    <div class="photo">${img(d.photo, d.name)}<div class="float"><span class="glass">${d.remaining} porsi</span>${timer(d.expiresAt)}</div></div>
    <div class="body"><div class="row" style="gap:6px"><span class="badge">${esc(d.dishType)}</span><span class="badge gray">${esc(d.storage)}</span>${halalBadge(d.halal)}</div>
      <h3>${esc(d.name)}</h3>
      <p class="small muted"><b>${esc(u.org)}</b> ${u.verification === 'verified' ? '<span title="Terverifikasi">✓</span>' : '(belum terverifikasi)'}${rt.count ? ' · ' + rating(u) : ''}<br>${esc(d.district)}${dist}</p>
      <p class="small"><b>Ambil</b> ${win(d.pickupStart, d.pickupEnd)}<br><span class="muted">Dibuat ${F.hhmm(d.cookedAt)} WIB · ${esc(allergenText(d.allergens))}</span>${d.safety && d.safety.keys.length >= F.SAFETY_KEYS.length ? '<br><span class="safe-tag">✓ Lolos ' + F.SAFETY_KEYS.length + ' cek keamanan pangan</span>' : ''}</p>
      <div style="margin-top:auto" class="stack"><div><div class="meter"><i style="width:${Math.round(d.remaining / Math.max(1, d.total) * 100)}%"></i></div><p class="small muted">Sisa ${d.remaining} dari ${d.total} porsi</p></div>
      <div class="row" style="flex-wrap:nowrap"><div class="grow">${action}</div>${forReceiver ? '' : btn('locate', 'Lihat di peta', 'ghost sm', `data-id="${esc(d.donorId)}"`)}</div></div></div></article>`;
}

let radarMap = null, radarSignature = '';
function paintRadar() {
  if (!$('#cards')) return;
  const u = me();
  const active = app.activeDonations();
  const tree = app.foodTree(active, d => d.remaining);
  const dish = state.food;
  $('#chips').innerHTML = [tree.root, ...tree.root.children].map(n => `<button type="button" class="chip" data-act="chip" data-key="${esc(n.key)}" aria-pressed="${dish === n.key}">${esc(n.label)}<span>${F.countPortionsRecursive(n)}</span></button>`).join('');
  const dishNodes = dish === 'all' ? tree.root.children : [tree.find(dish)].filter(Boolean);
  $('#f-storage').innerHTML = '<option value="">Semua suhu</option>' + F.STORAGES.map(s => {
    const c = dishNodes.reduce((sum, dn) => sum + F.countPortionsRecursive(dn.children.find(k => k.label === s)), 0);
    return `<option value="${esc(s)}">${esc(s)} (${c})</option>`;
  }).join('');
  $('#f-storage').value = state.storage;
  $('#f-area').value = state.area; if (!$('#f-area').value) { state.area = 'city'; $('#f-area').value = 'city'; }
  const list = app.filterDonations(state.food, state.area, { storage: state.storage, q: state.q });
  const dist = d => app.distanceKm(u.district, d.district);
  const sorters = { terbaru: (a, b) => b.createdAt - a.createdAt, habis: (a, b) => a.expiresAt - b.expiresAt, porsi: (a, b) => b.remaining - a.remaining, dekat: (a, b) => dist(a) - dist(b) };
  list.sort(sorters[state.sort === 'dekat' && !(u && u.role === 'receiver') ? 'terbaru' : state.sort] || sorters.terbaru);
  $('#result-count').textContent = `${list.length} paket · ${list.reduce((s, d) => s + d.remaining, 0)} porsi sesuai pilihan Anda`;
  $('#cards').innerHTML = list.length ? list.map(d => foodCard(d, false)).join('') : empty(active.length ? 'Belum ada paket untuk pilihan ini. Coba kata kunci, kecamatan, atau kategori lain.' : 'Belum ada paket yang bisa dijemput saat ini. Coba lagi sebentar lagi, atau muat ulang data contoh lewat tautan di bawah halaman.');
  const signature = list.map(d => d.id + ':' + d.remaining).sort().join();
  if (radarMap && signature === radarSignature) return;
  if (radarMap) { radarMap.destroy(); maps = maps.filter(m => m !== radarMap); }
  radarSignature = signature;
  const groups = new Map();
  list.forEach(d => { const k = d.donorId + '|' + d.district; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); });
  const el = $('#radar-map'); el.replaceWith(Object.assign(document.createElement('div'), { className: 'map', id: 'radar-map' }));
  radarMap = makeMap($('#radar-map'), { markers: [...groups.values()].map(ds => {
    const du = app.user(ds[0].donorId), p = app.pointFor(du.id, ds[0].district, false), n = ds.reduce((s, d) => s + d.remaining, 0);
    return { id: du.id, lat: p.lat, lng: p.lng, text: String(n), title: `${du.org} (${ds[0].district}): ${n} porsi`,
      popup: `<b>${esc(du.org)}</b><br>${esc(ds[0].district)}<br>${ds.map(d => `${esc(d.name)}: ${d.remaining} porsi`).join('<br>')}` };
  }) });
}

/* =====================================================================
 * RUANG KERJA
 * ===================================================================== */
function navFor(u) {
  const C = app.db.claims;
  if (u.role === 'donor') return [
    ['ringkasan', 'Ringkasan', 'Ringkas'],
    ['etalase', 'Etalase Makanan Saya', 'Etalase'],
    ['permohonan', 'Permohonan Masuk', 'Masuk', C.filter(c => c.donorId === u.id && c.status === 'pending').length],
    ['pantauan', 'Penjemputan & Bukti Foto', 'Jemput', C.filter(c => c.donorId === u.id && c.status === 'approved' && !c.pinVerifiedAt).length],
    ['arsip', 'Arsip & Laporan', 'Arsip'],
    ['profil', 'Profil & Lokasi', 'Profil']];
  if (u.role === 'receiver') return [
    ['ringkasan', 'Ringkasan', 'Ringkas'],
    ['jelajah', 'Jelajah & Klaim', 'Jelajah'],
    ['tiket', 'Tiket Jemput', 'Tiket', C.filter(c => c.receiverId === u.id && c.status === 'approved').length],
    ['rute', 'Peta Rute Jemput', 'Rute'],
    ['bukti', 'Bukti Distribusi', 'Bukti', app.lockingClaims(u.id).length],
    ['profil', 'Profil & Lokasi', 'Profil']];
  return [
    ['ringkasan', 'Ringkasan', 'Ringkas'],
    ['verifikasi', 'Verifikasi Akun', 'Akun', app.db.users.filter(x => x.verification === 'pending').length],
    ['audit', 'Audit Foto & Kendala', 'Audit', app.db.reports.filter(r => r.status === 'open').length + app.lateClaims().length],
    ['transaksi', 'Transaksi & Jejak', 'Transaksi'],
    ['wilayah', 'Peta & Jalur Wilayah', 'Wilayah'],
    ['pesan', 'Pesan Pengguna', 'Pesan', app.db.tickets.filter(t => t.status === 'open').length],
    ['rekap', 'Rekap Kota', 'Rekap']];
}
function workPage() {
  const u = me();
  const label = u.role === 'donor' ? 'Mitra Penyedia' : u.role === 'receiver' ? 'Penerima Manfaat' : 'Pengelola Kota';
  let banner = '';
  if (u.verification === 'rejected') banner = `<div class="notice clay row between"><p class="grow"><b>Verifikasi belum disetujui.</b> ${esc(u.verificationNote)}</p>${btn('resubmit', 'Unggah foto baru', 'sm')}</div>`;
  else if (u.verification === 'pending') banner = '<div class="notice honey">Akun sedang ditinjau pengelola. ' + (u.role === 'receiver' ? 'Anda bisa melihat etalase, tetapi <b>mengajukan klaim baru bisa setelah akun terverifikasi</b>.' : '<b>Mengunggah makanan baru bisa setelah akun terverifikasi</b>. Anda akan diberi tahu begitu disetujui.') + '</div>';
  if (app.isSuspended(u)) banner += `<div class="notice clay" role="status"><b>Akun ditangguhkan sampai ${esc(new Date(u.suspendedUntil + 7 * HOUR).toISOString().slice(0, 10))}.</b> ${esc(u.suspendNote || '')} Hubungi pengelola bila ada kesalahan.</div>`;
  if (u.role === 'receiver') {
    const lock = app.lockingClaims(u.id);
    if (lock.length) banner += `<div class="notice clay row between" role="status"><p class="grow"><b>🔒 Klaim baru terkunci sebentar.</b> Ada ${lock.length} penjemputan yang menunggu foto distribusi. Unggah dulu ya, supaya penyedia tahu makanannya sudah sampai.</p>${state.tab !== 'bukti' ? btn('tab', 'Unggah Foto 2', 'sm', 'data-tab="bukti"') : ''}</div>`;
    const last = app.db.notifications.filter(n => n.userId === u.id && !n.read && n.type === 'warn').pop();
    if (last) banner += `<div class="notice clay row between"><p class="grow">${esc(last.text)}</p>${btn('mark-read', 'Mengerti', 'ghost sm')}</div>`;
  }
  const view = VIEWS[u.role][state.tab] || VIEWS[u.role].ringkasan;
  return `<div class="shell"><aside class="side ${u.role === 'admin' ? 'admin' : ''}">
    <div class="who">${img(u.photo, '', 'profile')}<div><b>${esc(u.org)}</b><span>${label}${u.role !== 'admin' ? ' · ' + esc(u.district) : ''}</span></div></div>
    <nav class="nav" aria-label="Menu ${label}">${navFor(u).map(([k, full, short, n]) => `<button type="button" data-act="tab" data-tab="${k}" ${state.tab === k ? 'aria-current="page"' : ''}><span class="full">${full}</span><span class="short">${short}</span>${n ? `<em>${n}</em>` : ''}</button>`).join('')}</nav>
    ${u.role !== 'admin' ? `<div class="small" style="padding:0 6px">${verBadge(u)}${u.role === 'donor' || u.role === 'receiver' ? `<br><span class="muted">${esc(rating(u))}</span>` : ''}</div>` : ''}
  </aside><main class="main"><div class="stack">${banner}${view(u)}</div><footer class="foot work-foot"><button class="link" data-act="help">Bantuan</button><button class="link" data-act="terms">Syarat &amp; Privasi</button></footer></main></div>`;
}

/* ---------- komponen ringkasan ---------- */
const tile = (n, l) => `<div class="tile"><b class="num">${n}</b><span>${l}</span></div>`;
const todoList = items => items.length ? `<div class="list">${items.map(t => `<article class="card pad row between"><div class="grow stack" style="gap:3px;min-width:200px"><b>${t.title}</b><span class="small muted">${t.sub}</span></div>${t.btn || ''}</article>`).join('')}</div>` : empty('Tidak ada yang perlu ditindaklanjuti sekarang. Semua beres.');
const goto = (tab, label, cls = 'sm') => btn('tab', label, cls, `data-tab="${tab}"`);

/* ---------- Penyedia ---------- */
const donorViews = {
  ringkasan(u) {
    const mine = app.db.donations.filter(d => d.donorId === u.id && !d.deleted);
    const C = app.db.claims.filter(c => c.donorId === u.id);
    const live = mine.filter(d => app.isActive(d));
    const todos = [];
    mine.forEach(d => { const h = app.queueFor(d.id).peek(); if (h) { const r = app.user(h.receiverId); todos.push({ title: `Putuskan pengajuan ${esc(app.who(r.id))}`, sub: `${h.qty} porsi "${esc(d.name)}" · ${timer(app.responseDeadline(h), 'badge', 'Sisa waktu respons ', 10 * MIN)}`, btn: goto('permohonan', 'Buka permohonan'), t: app.responseDeadline(h) }); } });
    todos.sort((a, b) => a.t - b.t);
    C.filter(c => c.status === 'approved' && !c.pinVerifiedAt).forEach(c => todos.push({ title: `Cocokkan PIN ${esc(app.user(c.receiverId).org)}`, sub: `${c.qty} porsi "${esc(c.snapshot.name)}" · jam ambil ${win(c.snapshot.pickupStart, c.snapshot.pickupEnd)}`, btn: goto('pantauan', 'Buka penjemputan') }));
    C.filter(c => c.status === 'picked').forEach(c => todos.push({ title: `Menunggu Foto 2 dari ${esc(app.user(c.receiverId).org)}`, sub: `${c.qty} porsi "${esc(c.snapshot.name)}" sudah diambil ${dt(c.pickedAt)}`, btn: goto('pantauan', 'Lihat', 'ghost sm') }));
    C.filter(c => c.status === 'done' && !c.ratingByDonor).forEach(c => todos.push({ title: `Nilai ${esc(app.user(c.receiverId).org)}`, sub: `Distribusi "${esc(c.snapshot.name)}" selesai ${dt(c.doneAt)}`, btn: btn('rate', 'Beri penilaian', 'soft sm', `data-id="${esc(c.id)}"`) }));
    if (!live.length) todos.push({ title: 'Belum ada paket yang tayang', sub: 'Unggah surplus hari ini supaya penerima di sekitar bisa mengajukan.', btn: addBtn(u, 'sm') });
    return head(`Halo, ${esc(u.org)}`, 'Yang perlu Anda lakukan hari ini.', addBtn(u)) +
      `<div class="tiles">${tile(live.reduce((s, d) => s + d.remaining, 0), 'porsi tayang')}${tile(app.db.claims.filter(c => c.donorId === u.id && c.status === 'pending').length, 'pengajuan menunggu')}${tile(C.filter(c => c.status === 'approved').length, 'menunggu dijemput')}${tile(C.filter(c => c.status === 'done').reduce((s, c) => s + c.qty, 0), 'porsi tersalurkan')}</div>` +
      '<h2>Perlu tindakan</h2>' + todoList(todos) + `<section class="card pad stack"><h2>Alur untuk penyedia</h2>${HOW_PROVIDER}</section>`;
  },
  etalase(u) {
    const mine = app.db.donations.filter(d => d.donorId === u.id && !d.deleted).sort((a, b) => b.createdAt - a.createdAt);
    const live = mine.filter(d => d.remaining > 0 && !app.isClosed(d)), over = mine.filter(d => !live.includes(d));
    const last = app.lastAction(u.id);
    const row = (d, on) => `<article class="card pad row">${img(d.photo, d.name, 'food', 'thumb')}<div class="grow stack" style="gap:5px;min-width:180px"><h3>${esc(d.name)}</h3><p class="small muted">${esc(d.dishType)} · ${esc(d.storage)} · ${esc(d.district)}<br>Ambil ${win(d.pickupStart, d.pickupEnd)} · ${esc(d.halal)} · ${esc(allergenText(d.allergens))}</p>
      <div class="row"><span class="badge">Sisa ${d.remaining}/${d.total} porsi</span>${on ? timer(d.expiresAt, 'badge') : `<span class="badge gray">${d.remaining === 0 ? 'Habis diklaim' : app.isExpired(d) ? 'Lewat batas waktu' : 'Jam ambil berakhir'}</span>`}</div></div>
      <div class="row">${btn('edit', 'Edit', 'soft sm', `data-id="${esc(d.id)}"`)}${btn('del-ask', 'Hapus', 'clay sm', `data-id="${esc(d.id)}"`)}</div></article>`;
    const prev = app.previousDonations(u.id);
    const reuse = prev.length ? `<section class="card pad stack"><h3>Unggah ulang dari paket sebelumnya</h3><p class="small muted">Isian menu, jenis, alergen, dan foto terisi otomatis. Jam ambil direset ke sekarang, tinggal periksa sebelum tayang.</p><div class="row">${prev.map(d => btn('reuse', '↻ ' + esc(d.name), 'soft sm', `data-id="${esc(d.id)}"`, u.verification !== 'verified')).join('')}</div></section>` : '';
    return head('Etalase Makanan Saya', 'Unggah surplus hari ini dan kelola paket yang sedang tayang.', addBtn(u) + btn('undo', 'Batalkan Perubahan Terakhir (Undo)', 'ghost', '', !last)) +
      (last ? `<p class="small muted">Perubahan terakhir: ${esc(last.label)}</p>` : '') + reuse +
      `<div class="list">${live.length ? live.map(d => row(d, true)).join('') : empty('Belum ada paket tayang. Tekan “Unggah paket” untuk mulai berbagi.')}</div>` +
      (over.length ? `<h2>Sudah selesai tayang</h2><div class="list">${over.map(d => row(d, false)).join('')}</div>` : '');
  },
  permohonan(u) {
    const groups = app.db.donations.filter(d => d.donorId === u.id && !d.deleted).map(d => ({ d, list: app.queueFor(d.id).toArray() })).filter(g => g.list.length).sort((a, b) => a.list[0].createdAt - b.list[0].createdAt);
    return head('Permohonan Masuk', 'Diurutkan dari yang paling dulu mengajukan. Putuskan satu per satu sesuai urutan agar adil. Pengajuan yang giliran sekarang kedaluwarsa bila tidak diputuskan dalam 30 menit (bisa diperpanjang sekali 15 menit). Pengingat dikirim 10 menit sebelum habis.') +
      (groups.length ? groups.map(({ d, list }) => `<section class="card pad stack"><div class="row between"><h2>${esc(d.name)}</h2><span class="badge">Sisa ${d.remaining} porsi</span></div>${list.map((c, i) => {
        const r = app.user(c.receiverId), first = i === 0, short = c.qty > d.remaining, ns = app.noShowCount(r.id), kd = app.claimKind(c), ind = F.isIndividualKind(kd);
        return `<article class="applicant ${first ? 'next' : ''}"><div class="legal"><button type="button" class="zoom" data-act="zoom" aria-label="Perbesar foto">${ind ? '<span class="none">Kartu identitas hanya dilihat pengelola</span>' : img(r.photo, 'Foto legalitas atau kegiatan sosial ' + r.org, 'profile')}</button>${ind ? '' : '<p class="small muted">Foto legalitas / kegiatan</p>'}</div>
        <div class="stack" style="gap:10px"><div class="row"><span class="badge ${first ? 'solid' : 'gray'}">${first ? 'Giliran sekarang' : 'Urutan ' + (i + 1)}</span>${verBadge(r)}${first ? timer(app.responseDeadline(c), 'badge', 'Sisa waktu respons ', 10 * MIN) : ''}</div>
        <div><div class="row" style="gap:6px">${kindBadge(kd)}</div><h3>${esc(app.who(r.id))}</h3><p class="small muted">${esc(r.orgType)}${r.institution ? ' · ' + esc(r.institution) : ''} · ${esc(r.district)} · diajukan ${dt(c.createdAt)}</p>${c.reason ? `<p class="reason">“${esc(c.reason)}”</p>` : ''}<p class="small muted">${ind ? 'Nomor WhatsApp terbuka setelah pengajuan disetujui.' : ''}</p></div>
        <div class="facts"><div>Diminta<b>${c.qty} porsi</b></div><div>Jarak dari resto<b>${km(app.distanceKm(d.district, r.district))}</b></div><div>Sukses distribusi<b>${app.successCount(r.id)} kali</b></div><div>Penilaian<b>${esc(rating(r))}</b></div><div>Tidak datang<b>${ns} kali</b></div><div>Kehadiran<b>${app.attendanceRate(r.id) == null ? 'belum ada data' : app.attendanceRate(r.id) + '%'}</b></div></div>
        ${app.lockingClaims(r.id).length ? '<p class="small error">Pemohon masih punya distribusi yang belum difoto.</p>' : ''}
        ${first && short ? `<p class="small error">Permintaan melebihi sisa ${d.remaining} porsi.</p>` : ''}
        ${first ? `<div class="row">${btn('accept', 'Terima', '', `data-id="${esc(c.id)}"`, short || u.verification === 'rejected')}${btn('reject', 'Tolak', 'clay', `data-id="${esc(c.id)}"`)}${c.extendedMs ? '' : btn('extresp', 'Perpanjang 15 menit', 'ghost sm', `data-id="${esc(c.id)}"`)}</div>` : '<p class="small muted">Menunggu pengajuan sebelumnya diputuskan.</p>'}</div></article>`;
      }).join('')}</section>`).join('') : empty('Belum ada permohonan yang menunggu.'));
  },
  pantauan(u) {
    const mine = app.db.claims.filter(c => c.donorId === u.id);
    const waiting = mine.filter(c => c.status === 'approved').sort((a, b) => a.decidedAt - b.decidedAt);
    const gallery = mine.filter(c => c.photo1).sort((a, b) => b.pickedAt - a.pickedAt);
    return head('Penjemputan & Bukti Foto', 'Cocokkan PIN saat penerima tiba, lalu pantau bukti serah terima dan distribusinya.') +
      '<h2>Menunggu penjemputan</h2><div class="list">' + (waiting.length ? waiting.map(c => {
        const r = app.user(c.receiverId), d = app.donation(c.donationId);
        const msg = `Halo ${r.org}, pengajuan Anda di Wareg Rek sudah kami setujui.\nPaket: ${c.snapshot.name}\nJumlah: ${c.qty} porsi\nTitik ambil: ${u.org}, ${app.pickupPlace(u.id, c.snapshot.district)}${c.snapshot.pickupNote ? '\nPatokan: ' + c.snapshot.pickupNote : ''}\nJam ambil: ${win(c.snapshot.pickupStart, c.snapshot.pickupEnd)}\nBatas layak konsumsi: ${dt(d.expiresAt)}\nPIN jemput: ${c.pin}\nMohon kabari perkiraan jam tiba.`;
        return `<article class="card ticket"><div class="stack" style="gap:10px"><div><h3>${esc(r.org)}</h3><p class="small muted">${c.qty} porsi · ${esc(c.snapshot.name)}<br>Jam ambil ${win(c.snapshot.pickupStart, c.snapshot.pickupEnd)}</p>${c.pinVerifiedAt ? '' : `<p class="small">Batas tiba penerima ${F.hhmm(app.arrivalDeadline(c))} WIB ${timer(app.arrivalDeadline(c), 'badge', 'sisa ', 20 * MIN)}</p>`}</div>
          ${c.pinVerifiedAt ? '<span class="badge">✓ PIN cocok, menunggu penerima mengunggah Foto 1</span>' : `<form class="row" data-form="pin" data-id="${esc(c.id)}"><input class="input num" id="pin-${esc(c.id)}" name="pin" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" placeholder="PIN dari kurir" aria-label="PIN dari kurir ${esc(r.org)}" style="width:160px" required><button class="btn">Cocokkan PIN</button></form>`}
          <div class="row">${ext(waLink(r.wa, msg), 'Koordinasi via WhatsApp', 'wa sm')}${c.pinVerifiedAt ? '' : btn('dcancel', 'Batalkan / tidak datang', 'clay sm', `data-id="${esc(c.id)}"`)}<span class="small muted num">+${esc(r.wa)}</span></div></div><div class="pin"><small>PIN jemput</small><b>${esc(c.pin)}</b></div></article>`;
      }).join('') : empty('Tidak ada penjemputan yang menunggu.')) + '</div><h2>Galeri bukti foto</h2><div class="list">' +
      (gallery.length ? gallery.map(c => {
        const reports = app.db.reports.filter(r => r.claimId === c.id && r.kind !== 'food'), open = reports.find(r => r.status === 'open'), closed = reports.filter(r => r.status === 'resolved').pop();
        return `<article class="card pad stack"><div class="row between"><div><h3>${esc(app.user(c.receiverId).org)}</h3><p class="small muted">${c.qty} porsi · ${esc(c.snapshot.name)} · diambil ${dt(c.pickedAt)}</p></div>${statusBadge(c.status)}</div>${proofs(c)}
          <div class="row">${open ? '<span class="badge honey">Laporan sedang ditinjau pengelola</span>' : btn('report', 'Laporkan Kejanggalan', 'clay sm', `data-id="${esc(c.id)}"`)}${closed && !open ? `<span class="small muted">Hasil tinjauan: ${esc(closed.resolution)}</span>` : ''}
          ${c.status === 'done' ? (c.ratingByDonor ? `<span class="badge">Penilaian Anda: ${stars(c.ratingByDonor.stars)}</span>` : btn('rate', 'Nilai penerima', 'soft sm', `data-id="${esc(c.id)}"`)) : ''}</div></article>`;
      }).join('') : empty('Foto bukti akan muncul setelah penerima mengunggahnya.')) + '</div>';
  },
  arsip(u) {
    const rows = archiveRows(u);
    return head('Arsip & Laporan', 'Riwayat lengkap penyaluran makanan dari dapur Anda.', btn('csv-donor', 'Unduh Arsip Laporan (.CSV)', '', '', !rows.length)) +
      (rows.length ? `<div class="card tablewrap"><table><thead><tr><th>Penerima</th><th>Paket</th><th>Porsi</th><th>Diajukan</th><th>Diambil</th><th>Status</th><th>Bukti foto</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.org)}</b></td><td>${esc(r.c.snapshot.name)}</td><td class="num">${r.c.qty}</td><td class="num">${dt(r.c.createdAt)}</td><td class="num">${dt(r.c.pickedAt)}</td><td>${statusBadge(r.c.status)}${r.c.rejectReason && ['cancelled', 'expired', 'rejected'].includes(r.c.status) ? `<br><span class="small muted">${esc(r.c.rejectReason)}</span>` : ''}</td><td>${r.photos}</td></tr>`).join('')}</tbody></table></div>` : empty('Belum ada riwayat penyaluran.'));
  },
  profil: u => profileView(u)
};
function archiveRows(u) {
  return app.db.claims.filter(c => c.donorId === u.id).sort((a, b) => b.createdAt - a.createdAt)
    .map(c => ({ c, org: app.user(c.receiverId).org, photos: ((c.photo1 ? 1 : 0) + (c.photo2 ? 1 : 0)) + '/2 foto' }));
}
function profileView(u) {
  return head('Profil & Lokasi', u.role === 'donor' ? 'Alamat lengkap dan titik tepat hanya diberikan kepada penerima yang pengajuannya sudah Anda setujui. Peta publik hanya menampilkan perkiraan.' : 'Titik ini dipakai sebagai posisi awal rute jemput. Alamat Anda hanya dilihat pengelola.') +
    `<div class="card pad"><div class="map mapbox" id="profile-map"></div><p class="small muted" style="margin-top:8px">Klik peta atau seret penanda ★ untuk menandai titik lokasi Anda.</p></div>
    <form class="card pad stack" data-form="profile" novalidate><h3>${esc(u.org)}</h3>
      <div class="grid2"><label class="field">Nomor WhatsApp aktif<input class="input" name="wa" id="pf-wa" type="tel" value="${esc('0' + String(u.wa).replace(/^62/, ''))}"></label><label class="field">Kecamatan<select name="district" id="pf-dist">${options(districtNames(), u.district)}</select></label></div>
      <label class="field">Alamat lengkap<input class="input" name="address" id="pf-addr" maxlength="200" value="${esc(u.address)}"></label>
      <div class="grid2"><label class="field">Latitude<input class="input num" name="lat" id="pf-lat" type="number" step="any" value="${u.lat}"></label><label class="field">Longitude<input class="input num" name="lng" id="pf-lng" type="number" step="any" value="${u.lng}"></label></div>
      ${err}<div class="row"><button class="btn">Simpan profil</button></div></form>
    <section class="card pad stack"><h3>Hapus akun</h3><p class="small muted">Menghapus data pribadi Anda dari aplikasi. Tidak bisa dilakukan selama ada penjemputan yang berjalan.</p><div class="row">${btn('delacc-ask', 'Hapus akun saya', 'clay sm')}</div></section>`;
}

/* ---------- Penerima ---------- */
function ticketCard(c) {
  const donor = app.user(c.donorId), r = app.user(c.receiverId), sn = c.snapshot;
  const dead = c.status === 'approved' && !c.pinVerifiedAt && app.isClosed(app.donation(c.donationId));
  const msg = `Halo ${donor.org}, kami dari ${r.org}. Kami akan menjemput ${c.qty} porsi "${sn.name}". PIN jemput: ${c.pin}. Boleh dibantu info jam ambil dan patokan lokasinya?`;
  const stage = { pending: 1, approved: 2, picked: 3, done: 4 }[c.status];
  const dueIn = c.status === 'approved' && !c.pinVerifiedAt && !dead ? app.arrivalDeadline(c) : 0;
  const here = app.pointFor(c.donorId, sn.district), mine = { lat: r.lat, lng: r.lng };
  const routeRow = c.status === 'approved' && !dead ? `<div class="row">${ext(app.mapsUrl(here), 'Rute di Google Maps', 'sm')}${ext(app.osmUrl(here, mine), 'Rute di OpenStreetMap', 'ghost sm')}</div>` : '';
  const dueRow = dueIn ? `<div class="notice honey"><p class="small">Batas tiba <b>${F.hhmm(dueIn)} WIB</b> ${timer(dueIn, 'badge', 'sisa ', 20 * MIN)}. Lewat dari itu klaim dibatalkan otomatis dan tercatat tidak datang. Kalau tidak jadi, batalkan lebih awal.</p>${c.arriveExtraMs ? '<p class="small muted">Tambahan waktu sudah terpakai.</p>' : '<div class="row">' + btn('extarr', 'Saya di jalan, tambah 30 menit', 'soft sm', `data-id="${esc(c.id)}"`) + '</div>'}</div>` : '';
  const foodBtn = c.status === 'picked' || c.status === 'done' || (c.status === 'approved' && c.pinVerifiedAt) ? `<div class="row">${app.db.reports.some(x => x.kind === 'food' && x.claimId === c.id && x.status === 'open') ? '<span class="badge honey">Laporan makanan sedang ditinjau</span>' : btn('foodrep', 'Makanan bermasalah? Laporkan', 'clay sm', `data-id="${esc(c.id)}"`)}</div>` : '';
  const place = ['approved', 'picked'].includes(c.status) ? `<p class="small"><b>Jam ambil:</b> ${win(sn.pickupStart, sn.pickupEnd)}<br><b>Alamat:</b> ${esc(app.pickupPlace(c.donorId, sn.district))}${sn.pickupNote ? `<br><b>Patokan:</b> ${esc(sn.pickupNote)}` : ''}<br><span class="muted">${esc(sn.halal)} · ${esc(allergenText(sn.allergens))}</span></p>` : '';
  const reason = c.rejectReason && ['rejected', 'cancelled', 'expired'].includes(c.status) ? `<div class="notice clay"><b>Alasan:</b> ${esc(c.rejectReason)}${c.cancelledBy && c.status !== 'rejected' ? ` <span class="small">(oleh ${byWho[c.cancelledBy]})</span>` : ''}</div>` : '';
  const head1 = app.queueFor(c.donationId).peek();
  return `<article class="card ticket"><div class="stack" style="gap:10px"><div class="row">${statusBadge(c.status)}</div><div><h3>${esc(sn.name)}</h3><p class="small muted">${c.qty} porsi · ${esc(donor.org)}, ${esc(sn.district)} · diajukan ${dt(c.createdAt)}</p></div>
    ${stage ? `<ol class="steps" aria-label="Tahapan">${['Menunggu', 'Disetujui', 'Sudah diambil', 'Tersalurkan'].map((s, i) => `<li class="${i < stage ? 'on' : ''}">${s}</li>`).join('')}</ol>` : ''}
    ${reason}
    ${c.status === 'pending' ? `<p class="small muted">${head1 && head1.id === c.id ? 'Giliran Anda sedang diproses penyedia. ' + timer(app.responseDeadline(c), 'badge', 'Batas respons ', 10 * MIN) : 'Penyedia memproses sesuai urutan waktu masuk. Posisi Anda: ' + (app.queueFor(c.donationId).toArray().findIndex(x => x.id === c.id) + 1) + '.'}</p><div class="row">${btn('rcancel', 'Batalkan pengajuan', 'ghost sm', `data-id="${esc(c.id)}"`)}</div>` : ''}
    ${place}
    ${dueRow}${routeRow}
    ${c.status === 'approved' ? (dead ? '<div class="notice clay">Jam ambil sudah berakhir. Jangan dijemput.</div>' : `<p class="small">${c.pinVerifiedAt ? '<b>PIN sudah dicocokkan.</b> Unggah foto serah terima sebelum meninggalkan resto.' : 'Tiba di resto, tunjukkan PIN. Tombol Foto 1 aktif setelah penyedia mencocokkannya.'}</p><div class="row">${ext(waLink(donor.wa, msg), 'Hubungi Penyedia via WhatsApp', 'wa')}${btn('upload1', app.needsDistribution(c) ? 'Unggah Foto 1' : 'Unggah foto serah terima', '', `data-id="${esc(c.id)}"`, !c.pinVerifiedAt)}${c.pinVerifiedAt ? '' : btn('rcancel', 'Batalkan penjemputan', 'ghost sm', `data-id="${esc(c.id)}"`)}</div><p class="small muted num">WhatsApp penyedia: +${esc(donor.wa)}</p>`) : ''}
    ${c.status === 'picked' ? `<div class="row">${btn('upload2', 'Unggah Foto 2 (Distribusi)', '', `data-id="${esc(c.id)}"`)}</div>` : ''}
    ${foodBtn}
    ${c.status === 'done' ? `<div class="row">${c.ratingByReceiver ? `<span class="badge">Penilaian Anda: ${stars(c.ratingByReceiver.stars)}</span>` : btn('rate', 'Beri penilaian penyedia', 'soft sm', `data-id="${esc(c.id)}"`)}</div>` : ''}
    </div>${c.status === 'approved' && !dead ? `<div class="pin"><small>PIN jemput</small><b>${esc(c.pin)}</b></div>` : '<span></span>'}</article>`;
}
const receiverViews = {
  ringkasan(u) {
    const C = app.db.claims.filter(c => c.receiverId === u.id);
    const todos = [];
    C.filter(c => c.status === 'picked').forEach(c => todos.push({ title: `Unggah Foto 2 untuk "${esc(c.snapshot.name)}"`, sub: `${c.qty} porsi dari ${esc(app.user(c.donorId).org)} diambil ${dt(c.pickedAt)}. Klaim baru terkunci sampai foto ini masuk.`, btn: goto('bukti', 'Unggah Foto 2') }));
    C.filter(c => c.status === 'approved' && !(!c.pinVerifiedAt && app.isClosed(app.donation(c.donationId)))).forEach(c => todos.push({ title: `Jemput di ${esc(app.user(c.donorId).org)}`, sub: `${c.qty} porsi "${esc(c.snapshot.name)}" · jam ambil ${win(c.snapshot.pickupStart, c.snapshot.pickupEnd)} · PIN <b class="num">${esc(c.pin)}</b>`, btn: goto('tiket', 'Buka tiket') }));
    C.filter(c => c.status === 'pending').forEach(c => todos.push({ title: `Menunggu keputusan ${esc(app.user(c.donorId).org)}`, sub: `${c.qty} porsi "${esc(c.snapshot.name)}"`, btn: goto('tiket', 'Lihat', 'ghost sm') }));
    C.filter(c => c.status === 'done' && !c.ratingByReceiver).forEach(c => todos.push({ title: `Nilai ${esc(app.user(c.donorId).org)}`, sub: `Distribusi "${esc(c.snapshot.name)}" selesai ${dt(c.doneAt)}`, btn: btn('rate', 'Beri penilaian', 'soft sm', `data-id="${esc(c.id)}"`) }));
    const near = app.activeDonations().sort((a, b) => app.distanceKm(u.district, a.district) - app.distanceKm(u.district, b.district)).slice(0, 3);
    return head(`Halo, ${esc(u.org)}`, 'Yang perlu Anda lakukan hari ini.', goto('jelajah', 'Cari makanan', '')) +
      `<div class="tiles">${tile(C.filter(c => c.status === 'pending').length, 'pengajuan menunggu')}${tile(C.filter(c => c.status === 'approved').length, 'siap dijemput')}${tile(app.lockingClaims(u.id).length, 'menunggu Foto 2')}${tile(C.filter(c => c.status === 'done').reduce((s, c) => s + c.qty, 0), 'porsi diterima')}</div>` +
      '<h2>Perlu tindakan</h2>' + todoList(todos) + '<h2>Paket terdekat untuk Anda</h2>' + (near.length ? `<div class="cards">${near.map(d => foodCard(d, true)).join('')}</div>` : empty('Belum ada paket aktif.')) + `<section class="card pad stack"><h2>Alur untuk penerima</h2>${HOW_RECEIVER}</section>`;
  },
  jelajah() {
    const list = app.activeDonations();
    const byDonor = new Map(); list.forEach(d => { if (!byDonor.has(d.donorId)) byDonor.set(d.donorId, []); byDonor.get(d.donorId).push(d); });
    const mine = me();
    const sorted = [...byDonor.entries()].map(([id, ds]) => ({ u: app.user(id), ds, dist: Math.min(...ds.map(d => app.distanceKm(mine.district, d.district))) })).sort((a, b) => a.dist - b.dist);
    return head('Jelajah & Klaim', 'Ambil sesuai kebutuhan. Sisa porsi tetap tersedia untuk penerima lain. Diurutkan dari penyedia terdekat.') +
      (sorted.length ? sorted.map(g => `<section class="stack"><div class="row between"><div class="row">${img(g.u.photo, '', 'profile', 'thumb')}<div><h2>${esc(g.u.org)}</h2><p class="small muted">${esc(g.u.orgType)} · ${km(g.dist)} dari Anda · ${esc(rating(g.u))}</p></div></div>${verBadge(g.u)}</div><div class="cards">${g.ds.map(d => foodCard(d, true)).join('')}</div></section>`).join('') : empty('Belum ada penyedia dengan paket aktif.'));
  },
  tiket(u) {
    const order = { approved: 0, picked: 1, pending: 2, rejected: 3, cancelled: 3, expired: 3, done: 4 };
    const mine = app.db.claims.filter(c => c.receiverId === u.id).sort((a, b) => order[a.status] - order[b.status] || b.createdAt - a.createdAt);
    return head('Tiket Jemput', 'Status pengajuan, PIN, dan koordinasi dengan penyedia.') + `<div class="list">${mine.length ? mine.map(ticketCard).join('') : empty('Belum ada pengajuan.', btn('tab', 'Cari makanan', 'sm', 'data-tab="jelajah"'))}</div>`;
  },
  rute(u) {
    const r = app.pickupRoute(u.id);
    const total = r.stops.reduce((s, x) => s + x.legKm, 0);
    return head('Peta Rute Jemput', 'Urutan dimulai dari titik terdekat. Setelah satu titik selesai, urutan dihitung lagi dari posisi tersebut.') +
      (r.stops.length ? `<div class="card pad"><div class="map mapbox" id="route-map"></div><p class="small muted" style="margin-top:8px">Garis menunjukkan urutan jalur antarwilayah dengan jarak perkiraan, bukan bentuk jalan. Gunakan navigasi untuk arahan di jalan.</p></div>
      <div class="notice row between"><span>Mulai dari <b>${r.startIsHome ? 'lokasi Anda (' + esc(r.start) + ')' : esc(app.user(r.startDonorId).org) + ' (' + esc(r.start) + '), titik yang baru selesai'}</b></span><b>${r.stops.length} titik · ±${(Math.round(total * 10) / 10).toLocaleString('id-ID')} km</b></div>
      ${r.done.map(c => `<div class="card pad row between" style="opacity:.75"><span>✓ <b>${esc(app.user(c.donorId).org)}</b> · ${c.qty} porsi sudah diambil</span><span class="badge gray">Selesai</span></div>`).join('')}
      ${(() => { const pts = r.stops.map(x => app.pointFor(x.donorId, x.district)), last = pts[pts.length - 1], way = pts.slice(0, -1); return `<div class="notice row between"><span>Buka seluruh urutan ini sebagai satu rute di aplikasi peta${pts.length > 9 ? ' (9 titik pertama)' : ''}.</span><span class="row">${ext(app.mapsUrl(last, way), 'Rute lengkap di Google Maps', 'sm')}</span></div>`; })()}
      <div class="list">${r.stops.map((s, i) => { const d = app.user(s.donorId), p = app.pointFor(s.donorId, s.district);
        return `<article class="card pad row"><span class="badge ${i ? 'gray' : 'solid'}">${i ? 'Berikutnya' : 'Tujuan sekarang'} · ${i + 1}</span><div class="grow" style="min-width:200px"><h3>${esc(d.org)}</h3><p class="small muted">${esc(s.district)} · ${km(s.legKm)} dari titik sebelumnya${s.path.length > 2 ? ' · lewat ' + s.path.slice(1, -1).map(esc).join(', ') : ''}<br>${esc(app.pickupPlace(s.donorId, s.district))}</p><p class="small">${s.claims.map(c => `${c.qty} porsi ${esc(c.snapshot.name)} · ${win(c.snapshot.pickupStart, c.snapshot.pickupEnd)} (PIN <b>${esc(c.pin)}</b>)${c.snapshot.pickupNote ? '<br><span class="muted">Patokan: ' + esc(c.snapshot.pickupNote) + '</span>' : ''}`).join('<br>')}</p></div><div class="stack" style="gap:6px">${ext(app.mapsUrl(p), 'Navigasi di Google Maps', i ? 'soft sm' : 'sm')}${ext(app.osmUrl(p, i ? app.pointFor(r.stops[i - 1].donorId, r.stops[i - 1].district) : { lat: u.lat, lng: u.lng }), 'Alternatif: OpenStreetMap', 'ghost sm')}</div></article>`; }).join('')}</div>`
        : empty('Tidak ada titik jemput yang menunggu. Rute muncul setelah penyedia menyetujui klaim Anda.'));
  },
  bukti(u) {
    const mine = app.db.claims.filter(c => c.receiverId === u.id && ['approved', 'picked', 'done'].includes(c.status) && !(c.status === 'approved' && !c.pinVerifiedAt && app.isClosed(app.donation(c.donationId))))
      .sort((a, b) => ({ picked: 0, approved: 1, done: 2 }[a.status] - { picked: 0, approved: 1, done: 2 }[b.status]) || b.createdAt - a.createdAt);
    return head('Bukti Distribusi', 'Panti dan relawan mengunggah dua foto: saat serah terima dan saat makanan dibagikan. Perorangan cukup satu foto serah terima. Pastikan wajah anak tidak terlihat jelas atau sudah mendapat izin. Satu foto tidak bisa dipakai dua kali.') +
      (mine.length ? mine.map(c => `<article class="card pad stack"><div class="row between"><div><h3>${esc(c.snapshot.name)}</h3><p class="small muted">${c.qty} porsi · ${esc(app.user(c.donorId).org)}</p></div>${statusBadge(c.status)}</div>${proofs(c)}
        <div class="row">${c.status === 'approved' ? btn('upload1', app.needsDistribution(c) ? 'Unggah Foto 1' : 'Unggah foto serah terima', '', `data-id="${esc(c.id)}"`, !c.pinVerifiedAt) + (c.pinVerifiedAt ? '' : '<span class="small muted">Menunggu penyedia mencocokkan PIN.</span>') : ''}${c.status === 'picked' ? btn('upload2', 'Unggah Foto 2 (Distribusi)', '', `data-id="${esc(c.id)}"`) : ''}${c.status === 'done' && !c.ratingByReceiver ? btn('rate', 'Beri penilaian penyedia', 'soft sm', `data-id="${esc(c.id)}"`) : ''}</div></article>`).join('') : empty('Belum ada penjemputan.'));
  },
  profil: u => profileView(u)
};

/* ---------- Pengelola ---------- */
function txRows() {
  const q = state.txQ.trim().toLowerCase();
  const rows = app.db.claims.filter(c => (state.txStatus === 'all' || c.status === state.txStatus) && (state.txKind === 'all' || app.claimKind(c) === state.txKind) &&
    (!q || (c.snapshot.name + ' ' + app.user(c.donorId).org + ' ' + app.user(c.receiverId).org).toLowerCase().includes(q))).sort((a, b) => b.createdAt - a.createdAt).slice(0, 60);
  return rows.length ? `<table><thead><tr><th>Diajukan</th><th>Paket</th><th>Penyedia → Penerima</th><th>Porsi</th><th>Status</th><th></th></tr></thead><tbody>${rows.map(c => `<tr><td class="num">${dt(c.createdAt)}</td><td>${esc(c.snapshot.name)}</td><td>${esc(app.user(c.donorId).org)} → ${esc(app.user(c.receiverId).org)} ${kindBadge(app.claimKind(c))}</td><td class="num">${c.qty}</td><td>${statusBadge(c.status)}${c.rejectReason && ['cancelled', 'expired', 'rejected'].includes(c.status) ? `<br><span class="small muted">${esc(c.rejectReason)}${c.cancelledBy ? ' (' + byWho[c.cancelledBy] + ')' : ''}</span>` : ''}</td><td><div class="row" style="flex-wrap:nowrap">${c.photo1 ? btn('proofs', 'Bukti', 'ghost sm', `data-id="${esc(c.id)}"`) : ''}${['pending', 'approved'].includes(c.status) ? btn('acancel', 'Batalkan', 'clay sm', `data-id="${esc(c.id)}"`) : ''}</div></td></tr>`).join('')}</tbody></table>` : '<div class="pad muted">Tidak ada transaksi yang cocok.</div>';
}
const adminViews = {
  ringkasan() {
    const pending = app.db.users.filter(x => x.verification === 'pending'), reports = app.db.reports.filter(r => r.status === 'open'), late = app.lateClaims();
    const active = app.db.claims.filter(c => ['pending', 'approved', 'picked'].includes(c.status));
    const todos = [];
    const openTk = app.db.tickets.filter(t => t.status === 'open');
    if (openTk.length) todos.push({ title: `${openTk.length} pesan pengguna menunggu balasan`, sub: openTk.slice(0, 3).map(t => esc(app.who(t.userId)) + ': ' + esc(t.subject)).join(' · '), btn: goto('pesan', 'Balas') });
    if (pending.length) todos.push({ title: `${pending.length} akun menunggu verifikasi`, sub: pending.map(x => esc(x.org)).join(', '), btn: goto('verifikasi', 'Tinjau') });
    reports.forEach(r => todos.push(r.kind === 'food' ? { title: `Keamanan pangan: ${esc(app.claim(r.claimId).snapshot.name)}`, sub: `${esc(app.user(r.donorId).org)} dilaporkan ${esc(app.who(r.reporterId))} · ${esc(r.reason)}`, btn: goto('audit', 'Tinjau segera') } : { title: `Laporan kejanggalan: ${esc(app.claim(r.claimId).snapshot.name)}`, sub: `${esc(app.user(r.donorId).org)} · ${esc(r.reason)}`, btn: goto('audit', 'Tinjau') }));
    late.forEach(c => todos.push({ title: `Foto 2 terlambat: ${esc(app.user(c.receiverId).org)}`, sub: `"${esc(c.snapshot.name)}" sudah diambil ${dt(c.pickedAt)}`, btn: goto('audit', 'Tindak lanjut') }));
    return head('Ringkasan Kota', 'Pantauan operasional hari ini.') +
      `<div class="tiles">${tile(pending.length, 'menunggu verifikasi')}${tile(reports.length, 'laporan terbuka')}${tile(late.length, 'Foto 2 terlambat')}${tile(active.length, 'transaksi berjalan')}${tile(app.cityRecap().total, 'porsi terselamatkan')}</div><h2>Perlu tindakan</h2>` + todoList(todos);
  },
  verifikasi() {
    const people = app.db.users.filter(x => x.role !== 'admin' && !x.deleted);
    const pending = people.filter(x => x.verification === 'pending'), rest = people.filter(x => x.verification !== 'pending');
    const card = x => `<article class="applicant ${x.verification === 'pending' ? 'next' : ''}"><div class="legal"><button type="button" class="zoom" data-act="zoom" aria-label="Perbesar foto">${img(x.photo, 'Foto legalitas ' + x.org, 'profile')}</button></div><div class="stack" style="gap:9px"><div class="row"><span class="badge gray">${x.role === 'donor' ? 'Mitra Penyedia' : 'Penerima Manfaat'}</span>${app.isSuspended(x) ? '<span class="badge clay">Ditangguhkan</span>' : ''}${x.role === 'receiver' ? kindBadge(kindOf(x)) : ''}${verBadge(x)}</div><div><h3>${esc(x.org)}</h3><p class="small muted">${esc(x.orgType)} · ${esc(x.district)}<br>${esc(x.address)}<br>${x.idNumber ? `<b>${esc(F.KINDS[kindOf(x)].id)}:</b> ${esc(x.idNumber)}${x.institution ? ' · ' + esc(x.institution) + ' · berlaku s.d. ' + esc(x.idExpiry) : ''}<br>` : ''}${esc(x.name)} · ${esc(x.email)} · +${esc(x.wa)}<br>Terdaftar ${dt(x.createdAt)}</p></div>
      <div class="row">${x.verification !== 'verified' ? btn('verify', 'Beri lencana Terverifikasi', 'sm', `data-id="${esc(x.id)}"`) : ''}${x.role === 'admin' ? '' : app.isSuspended(x) ? btn('unsuspend', 'Pulihkan akun', 'ghost sm', `data-id="${esc(x.id)}"`) : btn('suspend', 'Tangguhkan', 'ghost sm', `data-id="${esc(x.id)}"`)}${x.verification !== 'rejected' ? btn('unverify', x.verification === 'verified' ? 'Cabut verifikasi' : 'Tolak', 'clay sm', `data-id="${esc(x.id)}"`) : ''}</div></div></article>`;
    return head('Verifikasi Akun', 'Periksa bahwa foto kartu atau legalitas asli dan cocok dengan nomor identitasnya. Pengelola hanya memeriksa keaslian identitas, bukan menilai layak atau tidaknya penerima.') +
      `<h2>Menunggu tinjauan (${pending.length})</h2><div class="list">${pending.length ? pending.map(card).join('') : empty('Semua pendaftar sudah ditinjau.')}</div><h2>Sudah ditinjau</h2><div class="list">${rest.map(card).join('')}</div>`;
  },
  audit() {
    const open = app.db.reports.filter(r => r.status === 'open'), closed = app.db.reports.filter(r => r.status === 'resolved');
    const late = app.lateClaims();
    return head('Audit Foto & Kendala', 'Tangani laporan kejanggalan dan distribusi yang belum difoto. Transaksi yang melewati jam ambil dibatalkan otomatis; riwayatnya ada di menu Transaksi.') +
      '<h2>Laporan keamanan pangan</h2>' + (open.filter(r => r.kind === 'food').length ? open.filter(r => r.kind === 'food').map(r => { const c = app.claim(r.claimId), pv = app.user(r.donorId);
        return `<article class="card pad stack"><div><h3>${esc(c.snapshot.name)}</h3><p class="small muted">Penyedia ${esc(pv.org)} · dilaporkan ${esc(app.who(r.reporterId))} · ${c.qty} porsi · ${dt(r.createdAt)} · riwayat terbukti ${app.foodStrikes(pv.id)}/${F.FOOD_STRIKE_LIMIT}</p></div><div class="notice clay">${esc(r.reason)}</div><p class="small muted">Paket ditahan dan tidak tampil sampai laporan ditutup. Dibuat ${F.hhmm(app.donation(r.donationId).cookedAt)} WIB, layak sampai ${dt(app.donation(r.donationId).expiresAt)}.</p><div class="row">${btn('resolve', 'Terbukti, tarik paket', 'clay sm', `data-id="${esc(r.id)}" data-do="valid"`)}${btn('resolve', 'Tidak bermasalah, tayangkan lagi', 'sm', `data-id="${esc(r.id)}" data-do="dismiss"`)}</div></article>`; }).join('') : empty('Tidak ada laporan keamanan pangan.')) +
      '<h2>Laporan kejanggalan</h2>' + (open.filter(r => r.kind !== 'food').length ? open.filter(r => r.kind !== 'food').map(r => { const c = app.claim(r.claimId);
        return `<article class="card pad stack"><div><h3>${esc(c.snapshot.name)}</h3><p class="small muted">${esc(app.user(r.donorId).org)} → ${esc(app.user(c.receiverId).org)} · ${c.qty} porsi · dilaporkan ${dt(r.createdAt)}</p></div><div class="notice clay">${esc(r.reason)}</div>${proofs(c)}<div class="row">${btn('resolve', 'Foto sesuai, tutup laporan', 'sm', `data-id="${esc(r.id)}" data-do="ok"`)}${btn('resolve', 'Minta unggah ulang Foto 2', 'clay sm', `data-id="${esc(r.id)}" data-do="reupload"`, c.status !== 'done')}</div></article>`; }).join('') : empty('Tidak ada laporan terbuka.')) +
      '<h2>Foto 2 terlambat (lebih dari 6 jam)</h2>' + (late.length ? `<div class="list">${late.map(c => `<article class="card pad row between"><div class="grow"><h3>${esc(c.snapshot.name)}</h3><p class="small muted">${esc(app.user(c.donorId).org)} → ${esc(app.user(c.receiverId).org)} · ${c.qty} porsi · diambil ${dt(c.pickedAt)}</p></div>${statusBadge(c.status)}${btn('remind', 'Kirim pengingat', 'soft sm', `data-id="${esc(c.id)}"`)}</article>`).join('')}</div>` : empty('Tidak ada distribusi yang terlambat.')) +
      (closed.length ? '<h2>Laporan selesai</h2><div class="card tablewrap"><table><thead><tr><th>Paket</th><th>Laporan</th><th>Hasil</th></tr></thead><tbody>' + closed.map(r => `<tr><td>${esc(app.claim(r.claimId).snapshot.name)}${r.kind === 'food' ? ' <span class="badge clay">pangan</span>' : ''}</td><td>${esc(r.reason)}</td><td>${esc(r.resolution)}</td></tr>`).join('') + '</tbody></table></div>' : '');
  },
  transaksi() {
    return head('Transaksi & Jejak', 'Cari semua transaksi dan lihat catatan aktivitas penting.') +
      `<div class="card pad row"><label class="field grow">Cari<input class="input" id="tx-q" type="search" placeholder="Paket, penyedia, atau penerima" value="${esc(state.txQ)}" autocomplete="off"></label><label class="field">Status<select id="tx-status"><option value="all">Semua</option>${Object.keys(STATUS).map(k => `<option value="${k}" ${state.txStatus === k ? 'selected' : ''}>${esc(STATUS[k])}</option>`).join('')}</select></label><label class="field">Jenis penerima<select id="tx-kind"><option value="all">Semua</option>${Object.keys(F.KINDS).map(k => `<option value="${k}" ${state.txKind === k ? 'selected' : ''}>${esc(F.KINDS[k].label)}</option>`).join('')}</select></label></div>
      <div class="card tablewrap" id="tx-table">${txRows()}</div>
      <h2>Jejak aktivitas</h2><div class="card tablewrap"><table><thead><tr><th>Waktu</th><th>Kejadian</th></tr></thead><tbody>${app.db.logs.slice(-40).reverse().map(l => `<tr><td class="num">${dt(l.at)}</td><td>${esc(l.text)}</td></tr>`).join('')}</tbody></table></div>`;
  },
  wilayah() {
    const names = districtNames();
    return head('Peta & Jalur Wilayah', 'Perbarui titik wilayah dan jarak antarjalur. Jarak ini dipakai untuk rute jemput. Nilai awal berupa perkiraan.') +
      `<div class="card pad"><div class="map mapbox" id="admin-map"></div><p class="small muted" style="margin-top:8px">Klik peta untuk mengisi koordinat pada formulir titik.</p></div>
      <div class="cards" style="align-items:start">
      <form class="card pad stack" data-form="district"><h3>Titik wilayah</h3>
        <label class="field">Pilih<select name="existing" id="w-existing"><option value="">+ Titik baru</option>${options(names)}</select></label>
        <label class="field">Nama titik / kecamatan<input class="input" name="name" id="w-name" required maxlength="50"></label>
        <label class="field">Wilayah<select name="wilayah" id="w-wil">${options(F.WILAYAH)}</select></label>
        <div class="grid2"><label class="field">Latitude<input class="input num" name="lat" id="w-lat" type="number" step="any" required></label><label class="field">Longitude<input class="input num" name="lng" id="w-lng" type="number" step="any" required></label></div>
        <div class="grid2" id="w-link"><label class="field">Terhubung ke<select name="connectTo" id="w-conn">${options(names)}</select></label><label class="field">Jarak (km)<input class="input num" name="km" id="w-km" type="number" step="0.1" min="0.1"></label></div>
        ${err}<button class="btn">Simpan titik</button></form>
      <form class="card pad stack" data-form="edge"><h3>Jalur antarwilayah</h3>
        <label class="field">Dari<select name="a" id="e-a">${options(names)}</select></label><label class="field">Ke<select name="b" id="e-b">${options(names, names[1])}</select></label>
        <label class="field">Jarak (km)<input class="input num" name="km" id="e-km" type="number" step="0.1" min="0.1" required></label><button class="btn">Simpan jalur</button><p class="small muted">Jika jalur sudah ada, jaraknya diperbarui.</p></form>
      </div>
      <div class="card tablewrap" style="max-height:380px;overflow-y:auto"><table><thead><tr><th>Jalur</th><th>Jarak</th><th></th></tr></thead><tbody>${app.db.edges.map(e => `<tr><td>${esc(e.a)} – ${esc(e.b)}</td><td class="num">${e.km} km</td><td>${btn('del-edge', 'Hapus', 'ghost sm', `data-a="${esc(e.a)}" data-b="${esc(e.b)}"`)}</td></tr>`).join('')}</tbody></table></div>`;
  },
  pesan() {
    const list = app.db.tickets.slice().sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.createdAt - a.createdAt);
    return head('Pesan Pengguna', 'Banding penangguhan, masalah verifikasi, dan kendala lain dari pengguna.') +
      (list.length ? `<div class="list">${list.map(t => { const u = app.user(t.userId); return `<article class="card pad stack"><div class="row between"><div><h3>${esc(t.subject)}</h3><p class="small muted">${esc(u.org)} · ${esc(u.orgType)}${app.isSuspended(u) ? ' · <b>sedang ditangguhkan</b>' : ''} · ${dt(t.createdAt)}</p></div><span class="badge ${t.status === 'open' ? 'honey' : ''}">${t.status === 'open' ? 'Belum dibalas' : 'Sudah dibalas'}</span></div>
        <p>${esc(t.message)}</p>${t.status === 'open' ? `<form class="stack" data-form="reply" data-id="${esc(t.id)}" novalidate><label class="field">Balasan<textarea name="reply" rows="2" maxlength="500"></textarea></label>${err}<div class="row"><button class="btn sm">Kirim balasan</button>${app.isSuspended(u) ? btn('unsuspend', 'Pulihkan akun', 'ghost sm', `data-id="${esc(u.id)}"`) : ''}</div></form>` : `<div class="notice"><b>Balasan:</b> ${esc(t.reply)}</div>`}</article>`; }).join('')}</div>` : empty('Belum ada pesan.'));
  },
  rekap() {
    const r = app.cityRecap(), max = Math.max(1, ...r.food.map(f => f.portions)), maxA = Math.max(1, ...r.area.map(f => f.portions));
    const bar = (label, v, m) => `<div class="bar-row"><span>${esc(label)}</span><div class="meter"><i style="width:${Math.max(v ? 3 : 0, v / m * 100)}%"></i></div><b class="num">${v}</b></div>`;
    return head('Rekap Kota', 'Porsi terselamatkan dihitung dari makanan yang sudah diambil penerima.', btn('csv-city', 'Unduh Laporan Kota (.CSV)')) +
      `<div class="notice"><span style="font-family:var(--serif);font-size:2.4rem;color:var(--forest)" class="num">${r.total}</span> porsi terselamatkan di Surabaya</div>
      <div class="cards two" style="align-items:start"><section class="card pad stack"><h3>Per kategori pangan</h3>${r.food.map(f => bar(f.label, f.portions, max) + (f.sub.length ? `<p class="small muted" style="margin-top:-8px">${f.sub.map(s => esc(s.label) + ' ' + s.portions).join(' · ')}</p>` : '')).join('')}</section>
      <section class="card pad stack"><h3>Per kecamatan</h3>${r.area.length ? r.area.map(a => bar(a.label, a.portions, maxA)).join('') : '<p class="muted">Belum ada data.</p>'}</section></div>
      <section class="card pad stack"><h3>Keputusan penyedia per jenis penerima</h3><p class="small muted">Dipakai untuk memastikan pengajuan dari semua kelompok diperlakukan adil.</p><div class="tablewrap"><table><thead><tr><th>Jenis penerima</th><th>Diajukan</th><th>Disetujui</th><th>Ditolak</th></tr></thead><tbody>${app.decisionStats().map(x => `<tr><td>${esc(x.label)}</td><td class="num">${x.asked}</td><td class="num">${x.approved}</td><td class="num">${x.rejected}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
};
const VIEWS = { donor: donorViews, receiver: receiverViews, admin: adminViews };

function mountTabMaps(u) {
  if (u.role === 'receiver' && state.tab === 'rute' && $('#route-map')) {
    const r = app.pickupRoute(u.id);
    const startPoint = r.startIsHome ? { lat: u.lat, lng: u.lng } : app.pointFor(r.startDonorId, r.start);
    const line = [[startPoint.lat, startPoint.lng]];
    const markers = [{ id: 'start', lat: startPoint.lat, lng: startPoint.lng, text: r.startIsHome ? '⌂' : '✓', kind: r.startIsHome ? 'home' : 'done', title: r.startIsHome ? 'Lokasi Anda' : 'Titik terakhir yang selesai' }];
    r.stops.forEach((s, i) => {
      const p = app.pointFor(s.donorId, s.district), org = app.user(s.donorId).org;
      s.path.slice(1, -1).forEach(n => { const d = app.district(n); line.push([d.lat, d.lng]); });
      line.push([p.lat, p.lng]);
      markers.push({ id: s.donorId + s.district, lat: p.lat, lng: p.lng, text: String(i + 1), title: `${i + 1}. ${org}`, popup: `<b>${i + 1}. ${esc(org)}</b><br>${esc(s.district)}` });
    });
    makeMap($('#route-map'), { markers, route: line });
  }
  if (state.tab === 'profil' && $('#profile-map')) makeMap($('#profile-map'), { pick: { lat: u.lat, lng: u.lng }, onPick: (lat, lng) => { $('#pf-lat').value = lat.toFixed(5); $('#pf-lng').value = lng.toFixed(5); } });
  if (u.role === 'admin' && state.tab === 'wilayah') makeMap($('#admin-map'), { onPick: (lat, lng) => { $('#w-lat').value = lat.toFixed(5); $('#w-lng').value = lng.toFixed(5); toast('Koordinat diisi ke formulir titik.'); } });
}

function render() {
  const y = window.scrollY;
  destroyMaps(); radarMap = null; radarSignature = '';
  const u = me();
  if (!u) state.view = 'radar';
  const warn = storageOk && app.persistent ? '' : '<div class="notice clay" style="margin:10px 16px">Peramban ini tidak mengizinkan penyimpanan permanen, jadi data hanya bertahan sampai halaman ditutup.</div>';
  $('#app').innerHTML = topbar() + warn + (state.view === 'radar' ? radarPage() : workPage());
  if (state.view === 'radar') paintRadar(); else mountTabMaps(u);
  pauseAnimations();
  window.scrollTo(0, y);
}

/* gerak minim: jeda semua animasi SMIL bila pengguna memintanya */
function pauseAnimations() {
  try {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('svg.marquee-bg, svg.mascot').forEach(el => { if (el.pauseAnimations) el.pauseAnimations(); });
  } catch (e) { /* abaikan */ }
}

/* =====================================================================
 * MODAL
 * ===================================================================== */
let lastFocus = null;
function openModal(title, body, wide) {
  if (!$('#modal').innerHTML) lastFocus = document.activeElement;
  $('#modal').innerHTML = `<div class="overlay" data-overlay><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="stack"><div class="row between" style="flex-wrap:nowrap"><h2>${esc(title)}</h2><button type="button" class="x" data-act="close" aria-label="Tutup">×</button></div>${body}</div></div></div>`;
  const first = $('#modal input:not([type=hidden]), #modal textarea, #modal select') || $('#modal .x');
  first.focus();
}
function closeModal() { if ($('#modal').innerHTML) { $('#modal').innerHTML = ''; if (lastFocus && lastFocus.isConnected) lastFocus.focus(); } }
const err = '<p class="error" role="alert"></p>';
const photoField = (label, required) => `<label class="field">${label}<input class="input" type="file" name="photo" id="m-photo" accept="image/jpeg,image/png,image/webp,image/gif" ${required ? 'required' : ''}></label><div id="m-preview"></div>`;
function confirmModal(title, text, label, act, data = '') {
  openModal(title, `<p>${text}</p>${err}<div class="row">${btn(act, label, '', data)}${btn('close', 'Batal', 'ghost')}</div>`);
}
let pendingClaim = null, authDraft = null;
function authModal(hint) {
  openModal('Masuk / Daftar', `<p class="muted">${esc(hint || 'Cukup nama dan alamat Gmail, tanpa kata sandi. Gampang, Rek.')}</p><form class="stack" data-form="auth" novalidate><label class="field">Nama Anda<input class="input" name="name" id="a-name" autocomplete="name" maxlength="80" required></label><label class="field">Alamat Gmail<input class="input" name="email" id="a-email" type="email" autocomplete="email" placeholder="nama@gmail.com" required></label>${err}<button class="btn block">Lanjutkan</button></form>`);
}
function registerModal(role = 'receiver') {
  openModal('Lengkapi pendaftaran', `<p class="muted">Gmail <b>${esc(authDraft.email)}</b> belum terdaftar.</p><form class="stack" data-form="register" novalidate>
    <div class="roles" role="radiogroup" aria-label="Peran"><label><input type="radio" name="role" value="donor" ${role === 'donor' ? 'checked' : ''}><b>Mitra Penyedia</b><br><span class="small muted">Resto, kafe, toko roti, katering</span></label><label><input type="radio" name="role" value="receiver" ${role === 'receiver' ? 'checked' : ''}><b>Penerima Manfaat</b><br><span class="small muted">Panti, relawan, pelajar/mahasiswa, atau warga umum</span></label></div>
    <div class="grid2"><label class="field">Jenis<select name="orgType" id="r-type">${options(F.ORG_TYPES[role])}</select></label><label class="field" id="r-org-box">Nama instansi / resto<input class="input" name="org" id="r-org" maxlength="100"></label></div>
    <div id="r-extra" class="stack"></div>
    <div class="grid2"><label class="field">Nomor WhatsApp aktif<input class="input" name="wa" id="r-wa" type="tel" placeholder="0812xxxxxxxx"></label><label class="field">Kecamatan<select name="district" id="r-dist">${options(districtNames(), '', 'Pilih kecamatan')}</select></label></div>
    <label class="field">Alamat lengkap<input class="input" name="address" id="r-addr" maxlength="200" placeholder="Jalan, nomor, kelurahan"></label>
    <p class="small muted">Titik di peta bisa diatur lebih tepat nanti di menu Profil.</p>
    <p class="small muted" id="r-note"></p>
    <label class="check"><input type="checkbox" name="agree" id="r-agree"> <span>Saya telah membaca dan menyetujui Syarat &amp; Privasi di bawah ini.</span></label>
    <details class="terms-d"><summary>Baca Syarat &amp; Privasi</summary>${termsBody()}</details>
    <div id="r-photo">${photoField('Foto profil / bukti legalitas & kegiatan sosial (1 foto)', true)}</div>${err}<button class="btn block">Daftar</button></form>`, true);
  syncRegister();
}
/* isian pendaftaran menyesuaikan peran dan jenis penerima */
function syncRegister() {
  const form = $('[data-form=register]'); if (!form) return;
  const role = (form.querySelector('[name=role]:checked') || {}).value, type = form.querySelector('#r-type').value;
  const box = $('#r-extra'), note = $('#r-note'), photoLabel = $('#r-photo label');
  if (role !== 'receiver') { box.innerHTML = ''; $('#r-org-box').hidden = false; note.textContent = 'Titik di peta bisa diatur lebih tepat nanti di menu Profil.'; if (photoLabel) photoLabel.firstChild.textContent = 'Foto profil / bukti usaha (1 foto)'; return; }
  const k = F.kindOfType(type), K = F.KINDS[k];
  $('#r-org-box').hidden = K.individual;
  let html = `<label class="field">${esc(K.id)}<input class="input" name="idNumber" id="r-idn" maxlength="40" inputmode="${k === 'umum' ? 'numeric' : 'text'}" autocomplete="off"></label>`;
  if (k === 'pelajar') html += `<div class="grid2"><label class="field">Nama sekolah / kampus<input class="input" name="institution" id="r-inst" maxlength="100"></label><label class="field">Kartu berlaku sampai<input class="input" name="idExpiry" id="r-exp" type="date"></label></div>`;
  box.innerHTML = html;
  note.textContent = K.individual ? 'Satu identitas hanya untuk satu akun. Foto kartu hanya dilihat pengelola, tidak ditampilkan ke penyedia. Klaim terbuka setelah pengelola memverifikasi.' : 'Satu identitas hanya untuk satu akun. Klaim terbuka setelah pengelola memverifikasi legalitas Anda.';
  if (photoLabel) photoLabel.firstChild.textContent = K.doc + ' (1 foto)';
}
const FAQ = [
  ['Siapa yang bisa mengambil makanan?', 'Panti dan lembaga, relawan, pelajar dan mahasiswa, serta warga umum yang akunnya sudah diverifikasi pengelola. Penyedia yang memilih pengajuan yang disetujui.'],
  ['Kenapa tombol klaim saya tidak aktif?', 'Akun Anda masih menunggu verifikasi, ditangguhkan, atau masih ada penjemputan yang belum difoto. Lihat pemberitahuan di bagian atas halaman.'],
  ['Berapa porsi yang boleh diambil perorangan?', 'Maksimal ' + F.MAX_INDIV + ' porsi per klaim dan satu klaim berjalan sekaligus. Panti dan relawan tidak dibatasi seketat itu.'],
  ['Bagaimana cara menjemput?', 'Setelah disetujui, Anda mendapat PIN. Datang pada jam ambil, tunjukkan PIN ke penyedia, lalu unggah foto serah terima. Panti dan relawan menambah satu foto saat makanan dibagikan.'],
  ['Bagaimana kalau makanan sudah disetujui tapi saya tidak bisa datang?', 'Batalkan klaim di Tiket Jemput selama PIN belum dicocokkan, supaya porsinya bisa diambil orang lain dan tidak tercatat tidak datang. Batas tiba adalah 90 menit setelah disetujui (atau setelah jam ambil dibuka), bisa ditambah sekali 30 menit. Lewat batas itu klaim dibatalkan otomatis.'],
  ['Berapa lama penyedia memutuskan pengajuan?', 'Maksimal 30 menit sejak giliran pengajuan Anda, ditambah 15 menit bila penyedia meminta. Kalau terlewat, pengajuan kedaluwarsa dan Anda bebas mengajukan lagi. Ini bukan kesalahan Anda.'],
  ['Bagaimana memastikan makanan aman?', 'Penyedia wajib mencentang enam pernyataan keamanan pangan, dan batas layak konsumsi dibatasi sejak makanan dimasak sesuai suhu simpannya. Penerima juga wajib memeriksa makanan saat diterima. Kalau ada masalah, tekan Laporkan di Tiket Jemput: paket ditahan dan pengelola meninjau. Penyedia dengan ' + F.FOOD_STRIKE_LIMIT + ' laporan terbukti ditangguhkan.'],
  ['Bagaimana rute ke lokasi ambil?', 'Setelah disetujui, tiket dan menu Rute Jemput menyediakan tombol Google Maps dan OpenStreetMap yang langsung membuka navigasi ke titik ambil.'],
  ['Kenapa akun saya ditangguhkan?', 'Disetujui tetapi tidak datang ' + F.NOSHOW_LIMIT + ' kali berakibat penangguhan ' + F.SUSPEND_DAYS + ' hari. Jika merasa keliru, kirim pesan ke pengelola di bawah.'],
  ['Kapan nomor WhatsApp dan alamat terlihat?', 'Hanya setelah pengajuan disetujui, dan hanya oleh dua pihak dalam transaksi itu.'],
  ['Bagaimana menghapus akun saya?', 'Buka menu Profil & Lokasi, lalu pilih Hapus akun.']
];
function helpModal() {
  const u = me(), mine = u && u.role !== 'admin' ? app.ticketsOf(u.id) : [];
  openModal('Bantuan', `<div class="stack"><div class="stack" style="gap:8px">${FAQ.map(([q, a]) => `<details class="terms-d"><summary>${esc(q)}</summary><p class="small">${esc(a)}</p></details>`).join('')}</div>
    <h3>Hubungi pengelola</h3>${u && u.role !== 'admin' ? `<form class="stack" data-form="ticket" novalidate><label class="field">Topik<select name="subject" id="t-subject">${options(F.TICKET_SUBJECTS)}</select></label><label class="field">Pesan<textarea name="message" id="t-message" rows="3" maxlength="500" placeholder="Jelaskan kendala Anda"></textarea></label>${err}<button class="btn block">Kirim pesan</button></form>
      ${mine.length ? `<h3>Pesan Anda</h3><div class="stack" style="gap:8px">${mine.slice(0, 5).map(t => `<div class="notice ${t.status === 'closed' ? '' : 'honey'}"><p class="small"><b>${esc(t.subject)}</b> · ${dt(t.createdAt)}<br>${esc(t.message)}</p>${t.status === 'closed' ? `<p class="small"><b>Balasan:</b> ${esc(t.reply)}</p>` : '<p class="small muted">Menunggu balasan pengelola.</p>'}</div>`).join('')}</div>` : ''}` : '<p class="muted small">Masuk atau daftar dulu untuk mengirim pesan ke pengelola.</p>'}</div>`, true);
}
function termsBody() {
  const sec = (h, items) => `<section class="stack" style="gap:6px"><h3>${h}</h3><ul class="terms">${items.map(i => `<li>${i}</li>`).join('')}</ul></section>`;
  return `<div class="stack">
    <p class="muted">Ringkasan aturan main Wareg Rek. Mohon dibaca sebelum mendaftar.</p>
    ${sec('Data yang kami simpan', ['Nama, Gmail, nomor WhatsApp, alamat, dan satu foto profil atau bukti identitas.', 'Penerima juga memberi nomor identitas (legalitas, NIS/NIM, atau NIK). Satu identitas hanya untuk satu akun.'])}
    ${sec('Siapa yang bisa melihat apa', ['<b>Pengelola</b> melihat foto dan nomor identitas hanya untuk memeriksa keasliannya, bukan untuk menilai layak atau tidaknya penerima.', '<b>Penyedia</b> tidak melihat foto kartu. Perorangan hanya tampil dengan nama depan dan label jenis penerima.', 'Nomor WhatsApp dan alamat lengkap saling terbuka <b>hanya setelah pengajuan disetujui</b>, dan hanya untuk dua pihak dalam transaksi itu.', 'Peta publik hanya menampilkan titik perkiraan, bukan alamat tepat.'])}
    ${sec('Tanggung jawab keamanan pangan', ['Penyedia menyatakan makanan layak konsumsi, disimpan sesuai suhunya, dan bukan sisa piring, serta mengisi jam batas, status halal, dan alergen dengan jujur.', 'Penerima memahami bahwa ini makanan sisa yang harus segera dikonsumsi atau dibagikan sebelum jam batasnya, dan memeriksa alergen sebelum menyantap.', 'Penyedia mencentang enam pernyataan keamanan pangan, dan batas layak konsumsi mengikuti lama maksimum sejak dimasak sesuai suhu simpan.', 'Penerima memeriksa makanan saat diterima dan melapor bila bermasalah. Paket yang dilaporkan ditahan sampai pengelola meninjau; penyedia dengan ' + F.FOOD_STRIKE_LIMIT + ' laporan terbukti ditangguhkan.', 'Platform menghubungkan penyedia dan penerima; kelayakan akhir makanan tetap tanggung jawab kedua pihak.'])}
    ${sec('Aturan penjemputan', ['Penyedia memilih pengajuan yang disetujui. Perorangan maksimal ' + F.MAX_INDIV + ' porsi dan satu klaim berjalan.', 'Penerima yang sudah disetujui tetapi tidak datang ' + F.NOSHOW_LIMIT + ' kali akan ditangguhkan ' + F.SUSPEND_DAYS + ' hari. Pengelola dapat memulihkan atau menangguhkan akun.', 'Foto bukti hanya untuk transaksi. Hindari wajah anak yang terlihat jelas tanpa izin.', 'Anda dapat menghapus akun kapan saja dari menu Profil. Data pribadi dihapus; catatan transaksi tetap tersimpan tanpa identitas untuk audit.'])}</div>`;
}
function termsModal() { openModal('Syarat & Privasi', termsBody() + '<button class="btn block" data-act="close" style="margin-top:14px">Mengerti</button>', true); }
function donationModal(d, tpl) {
  const u = me(), now = Date.now();
  const v = d || (tpl ? { name: tpl.name, dishType: tpl.dishType, storage: tpl.storage, remaining: tpl.total, district: tpl.district, halal: tpl.halal, allergens: (tpl.allergens || []).slice(), pickupNote: tpl.pickupNote || '', pickupStart: now, pickupEnd: now + 2 * HOUR, cookedAt: now } : null) || { name: '', dishType: F.DISH_TYPES[0], storage: F.STORAGES[0], remaining: '', district: u.district, halal: 'Halal', allergens: [], pickupNote: '', pickupStart: now, pickupEnd: now + 2 * HOUR, cookedAt: now };
  openModal(d ? 'Edit paket' : tpl ? 'Unggah ulang paket' : 'Unggah paket makanan', `<form class="stack" data-form="donation" data-id="${d ? esc(d.id) : ''}" ${tpl ? `data-from="${esc(tpl.id)}"` : ''} novalidate>
    <label class="field">Nama hidangan<input class="input" name="name" id="p-name" maxlength="90" value="${esc(v.name)}"></label>
    ${photoField(d ? 'Ganti foto makanan (opsional)' : tpl ? 'Foto makanan (opsional, memakai foto sebelumnya)' : 'Foto makanan', !d && !tpl)}
    <div class="grid2"><label class="field">Jenis hidangan<select name="dishType" id="p-dish">${options(F.DISH_TYPES, v.dishType)}</select></label><label class="field">Suhu penyimpanan<select name="storage" id="p-storage">${options(F.STORAGES, v.storage)}</select></label></div>
    <div class="grid2"><label class="field">${d ? 'Sisa porsi tersedia' : 'Jumlah porsi'}<input class="input num" name="portions" id="p-portions" type="number" min="${d ? 0 : 1}" max="1000" value="${esc(v.remaining)}"></label><label class="field">Layak konsumsi (jam dari sekarang)<input class="input num" name="hours" id="p-hours" type="number" min="0.5" max="168" step="0.5" ${tpl ? 'value="4"' : ''} placeholder="${d ? 'Kosongkan bila tetap' : 'mis. 6'}"></label></div>
    <div class="grid2"><label class="field">Jam ambil mulai (WIB)<input class="input num" name="pickupStart" id="p-ps" type="time" value="${F.hhmm(v.pickupStart)}"></label><label class="field">Jam ambil sampai (WIB)<input class="input num" name="pickupEnd" id="p-pe" type="time" value="${F.hhmm(v.pickupEnd)}"></label></div>
    <div class="grid2"><label class="field">Makanan dibuat pukul (WIB)<input class="input num" name="cooked" id="p-ck" type="time" value="${F.hhmm(v.cookedAt)}"></label><label class="field">Status halal<select name="halal" id="p-halal">${options(F.HALAL, v.halal)}</select></label></div>
    <fieldset class="field"><legend>Mengandung alergen (centang yang ada)</legend><div class="checks">${F.ALLERGENS.map(a => `<label class="pill"><input type="checkbox" name="allergens" value="${esc(a)}" ${v.allergens.includes(a) ? 'checked' : ''}> ${esc(a)}</label>`).join('')}</div></fieldset>
    <label class="field">Titik kecamatan pengambilan<select name="district" id="p-dist">${options(districtNames(), v.district)}</select></label>
    <label class="field">Patokan lokasi ambil (opsional)<input class="input" name="pickupNote" id="p-note" maxlength="160" placeholder="mis. ambil di kasir depan" value="${esc(v.pickupNote)}"></label>
    ${d ? '' : `<fieldset class="field safety"><legend>Pernyataan keamanan pangan (semua wajib dicentang)</legend><div class="stack" style="gap:6px">${F.SAFETY_CHECKS.map(([k, t]) => `<label class="check"><input type="checkbox" name="safety" value="${k}"> <span>${esc(t)}</span></label>`).join('')}</div></fieldset>`}
    <div class="notice honey"><p class="small"><b>Batas sejak dimasak:</b> hangat 4 jam · suhu ruang 4 jam (makanan berat), 6 jam (minuman), 8 jam (lainnya) · chiller 24 jam (makanan berat) atau 48 jam · beku 7 hari. Isian di atas akan ditolak bila melewatinya.</p></div>
    <p class="small muted">Jam ambil harus berakhir sebelum batas layak konsumsi. Alamat lengkap hanya diberikan kepada penerima yang pengajuannya disetujui.</p>${err}<button class="btn block">${d ? 'Simpan perubahan' : 'Tayangkan paket'}</button></form>`, true);
}
function claimModal(id) {
  const d = app.donation(id), u = me();
  if (!d || !app.isActive(d)) { toast('Paket ini sudah tidak tersedia.', 'warn'); return render(); }
  const ind = F.isIndividualKind(kindOf(u)), cap = ind ? Math.min(d.remaining, F.MAX_INDIV) : d.remaining, small = !ind && d.remaining <= F.SMALL_NOTICE, need = !ind && d.remaining <= F.SMALL_CONFIRM;
  openModal('Ajukan klaim', `<div class="row" style="flex-wrap:nowrap">${img(d.photo, '', 'food', 'thumb')}<div class="grow"><b>${esc(d.name)}</b><p class="small muted">${esc(app.user(d.donorId).org)} · ${km(app.distanceKm(u.district, d.district))} · tersisa ${d.remaining} porsi</p></div></div>
    <div class="notice"><p class="small"><b>Jam ambil:</b> ${win(d.pickupStart, d.pickupEnd)} · dibuat ${F.hhmm(d.cookedAt)} WIB<br><b>${esc(d.halal === 'Belum diketahui' ? 'Status halal belum diketahui' : d.halal)}</b> · ${esc(allergenText(d.allergens))}<br>Periksa makanan saat diterima (bau, warna, kemasan). Kalau tidak layak, jangan diambil dan laporkan lewat tiket. Pastikan makanan segera dibagikan dan sesuai kebutuhan penerima, termasuk alergi.</p></div>
    <form class="stack" data-form="claim" data-id="${esc(d.id)}" novalidate><label class="field">Jumlah porsi yang dibutuhkan (boleh sebagian)${ind ? ` · maksimal ${F.MAX_INDIV} untuk perorangan` : ''}<input class="input num" name="qty" id="k-qty" type="number" min="1" max="${cap}" value="${ind ? Math.min(cap, 1) : cap}"></label>
      <label class="field">Alasan singkat (opsional, dibaca penyedia)<input class="input" name="reason" id="k-reason" maxlength="120" placeholder="${ind ? 'mis. anak kos, belum gajian' : 'mis. untuk makan malam 20 anak panti'}"></label>
      ${small ? `<div class="notice clay"><p class="small"><b>Porsi terbatas, hanya ${d.remaining}.</b></p></div>` : ''}
      ${need ? `<label class="check"><input type="checkbox" name="confirmSmall" id="k-small"> <span>Saya tetap ingin mengambil ${d.remaining} porsi ini dan jumlahnya cukup untuk kebutuhan kami.</span></label>` : ''}
      <label class="check"><input type="checkbox" name="ack" id="k-ack"> <span>Saya paham ini makanan sisa yang layak konsumsi sebelum jam batasnya, dan akan mengonsumsi atau membagikannya segera.</span></label>
      <p class="small muted">Penyedia memilih pengajuan yang disetujui dan memutuskan dalam 30 menit. ${ind ? 'Anda cukup mengunggah satu foto serah terima.' : 'Anda mengunggah dua foto bukti: serah terima dan distribusi.'}</p>${err}<button class="btn block">Kirim pengajuan</button></form>`);
}
function photoModal(stage, id) {
  const one = stage === 1;
  openModal(one ? (app.needsDistribution(app.claim(id)) ? 'Foto 1: serah terima di resto' : 'Foto serah terima makanan') : 'Foto 2: distribusi ke penerima akhir', `<form class="stack" data-form="proof" data-id="${esc(id)}" data-stage="${stage}" novalidate><p class="muted">${one ? 'Ambil foto saat makanan diserahkan.' : 'Ambil foto saat makanan dibagikan. Lindungi privasi anak: hindari wajah yang jelas tanpa izin.'} Gunakan foto baru, bukan foto yang sama dengan tahap lain.</p>${photoField('Pilih foto', true)}${err}<button class="btn block">Kirim foto</button></form>`);
}
function reasonModal(title, form, id, label, presets, action, extra = '') {
  openModal(title, `<form class="stack" data-form="${form}" data-id="${esc(id)}" novalidate>${presets ? `<div class="row">${presets.map(p => btn('preset', esc(p), 'soft sm')).join('')}</div>` : ''}<label class="field">${label}<textarea name="reason" id="m-reason" rows="3" maxlength="300"></textarea></label>${extra}${err}<button class="btn block">${action}</button></form>`);
}
function ratingModal(id) {
  const c = app.claim(id), u = me(), other = app.user(u.role === 'donor' ? c.receiverId : c.donorId);
  openModal('Beri penilaian', `<p class="muted">Untuk <b>${esc(other.org)}</b> · "${esc(c.snapshot.name)}"</p><form class="stack" data-form="rating" data-id="${esc(id)}" novalidate><div class="pills" role="radiogroup" aria-label="Bintang">${[5, 4, 3, 2, 1].map(n => `<label class="pill"><input type="radio" name="stars" value="${n}" ${n === 5 ? 'checked' : ''}> ${stars(n)}</label>`).join('')}</div><label class="field">Catatan (opsional)<textarea name="note" id="m-note" rows="3" maxlength="200"></textarea></label>${err}<button class="btn block">Kirim penilaian</button></form>`);
}

function signIn(u) {
  state.userId = u.id; sessionStore.setItem('wr.session', u.id);
  state.view = 'work'; state.tab = 'ringkasan';
  closeModal(); render(); window.scrollTo(0, 0);
  toast('Halo, ' + u.org + '. Mari berbagi.');
  const fresh = app.db.notifications.filter(n => n.userId === u.id && !n.read).slice(-2);
  fresh.forEach(n => toast(n.text, n.type === 'warn' ? 'warn' : ''));
  if (pendingClaim) { const id = pendingClaim; pendingClaim = null; if (u.role === 'receiver' && !app.lockingClaims(u.id).length) claimModal(id); }
}

/* =====================================================================
 * PERISTIWA
 * ===================================================================== */
const ACTIONS = {
  auth: () => authModal(),
  close: () => { closeModal(); },
  radar: () => { state.view = 'radar'; render(); window.scrollTo(0, 0); },
  work: () => { state.view = 'work'; render(); window.scrollTo(0, 0); },
  tab: el => { state.tab = el.dataset.tab; state.view = 'work'; render(); window.scrollTo(0, 0); },
  logout: () => { state.userId = null; sessionStore.setItem('wr.session', ''); state.view = 'radar'; render(); window.scrollTo(0, 0); },
  inbox: () => {
    const list = app.db.notifications.filter(n => n.userId === state.userId).slice(-15).reverse();
    openModal('Notifikasi', list.length ? list.map(n => `<div class="notice ${n.type === 'warn' ? 'clay' : ''}">${n.read ? '' : '<span class="badge solid">Baru</span> '}${esc(n.text)}<br><span class="small muted">${dt(n.createdAt)}</span></div>`).join('') : empty('Belum ada notifikasi.'));
    app.markRead(state.userId);
    const b = $('[data-act="inbox"] .badge'); if (b) b.remove();
  },
  'mark-read': () => run(() => app.markRead(state.userId)),
  chip: el => { state.food = el.dataset.key; paintRadar(); },
  locate: el => { state.selected = el.dataset.id; if (radarMap) radarMap.focus(el.dataset.id); $('.radar-map').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); paintRadar(); },
  claim: el => {
    const u = me();
    if (!u) { pendingClaim = el.dataset.id; return authModal('Masuk sebagai Penerima Manfaat untuk mengajukan klaim.'); }
    claimModal(el.dataset.id);
  },
  zoom: el => { const i = $('img', el); openModal(i.alt || 'Foto', `<img src="${esc(i.src)}" alt="${esc(i.alt)}" style="width:100%;border-radius:18px">`, true); },
  proofs: el => { const c = app.claim(el.dataset.id); openModal(c.snapshot.name, proofs(c), true); },
  add: () => donationModal(),
  edit: el => donationModal(app.donation(el.dataset.id)),
  'del-ask': el => confirmModal('Hapus paket?', `“${esc(app.donation(el.dataset.id).name)}” akan ditarik dari etalase. Anda bisa membatalkannya lewat Undo.`, 'Hapus paket', 'del', `data-id="${esc(el.dataset.id)}"`),
  del: el => run(() => app.deleteDonation(state.userId, el.dataset.id), 'Paket dihapus.'),
  undo: () => run(() => app.undo(state.userId), label => 'Dibatalkan: ' + label),
  accept: el => run(() => app.acceptClaim(state.userId, el.dataset.id), c => {
    setTimeout(() => acceptedModal(c.id), 0); return 'Disetujui. Stok sudah diperbarui.';
  }),
  reject: el => reasonModal('Tolak pengajuan', 'reject', el.dataset.id, 'Alasan (akan dilihat pemohon)', ['Jadwal jemput tidak sesuai', 'Porsi tidak mencukupi', 'Profil perlu dilengkapi'], 'Tolak pengajuan'),
  rcancel: el => { const c = app.claim(el.dataset.id); reasonModal(c.status === 'approved' ? 'Batalkan penjemputan' : 'Batalkan pengajuan', 'rcancel', el.dataset.id, c.status === 'approved' ? 'Alasan (wajib, dilihat penyedia)' : 'Alasan (opsional)', ['Kebutuhan sudah terpenuhi', 'Tidak bisa menjemput tepat waktu', 'Kendaraan bermasalah'], 'Batalkan'); },
  dcancel: el => reasonModal('Batalkan penjemputan', 'dcancel', el.dataset.id, 'Alasan (dilihat penerima)', ['Stok ternyata habis', 'Dapur tutup lebih awal', 'Penerima tidak datang'], 'Batalkan penjemputan', '<label class="check"><input type="checkbox" name="noshow" id="m-noshow"> <span>Penerima tidak datang (dicatat pada profil penerima)</span></label>'),
  acancel: el => reasonModal('Batalkan transaksi', 'acancel', el.dataset.id, 'Alasan (dilihat kedua pihak)', null, 'Batalkan transaksi'),
  remind: el => run(() => app.remindReceiver(state.userId, el.dataset.id), 'Pengingat dikirim.'),
  rate: el => ratingModal(el.dataset.id),
  preset: el => { $('#m-reason').value = el.textContent; if (el.textContent === 'Penerima tidak datang' && $('#m-noshow')) $('#m-noshow').checked = true; },
  extarr: el => run(() => app.extendArrival(state.userId, el.dataset.id), 'Tambahan 30 menit dicatat. Penyedia sudah diberi tahu.'),
  extresp: el => run(() => app.extendResponse(state.userId, el.dataset.id), 'Waktu respons ditambah 15 menit. Pemohon sudah diberi tahu.'),
  foodrep: el => reasonModal('Laporkan makanan bermasalah', 'foodrep', el.dataset.id, 'Apa yang bermasalah? (mis. berbau asam, berlendir, kemasan bocor)', ['Basi atau berbau asam', 'Kemasan rusak atau bocor', 'Ada benda asing', 'Tidak sesuai informasi'], 'Kirim laporan'),
  report: el => reasonModal('Laporkan Kejanggalan', 'report', el.dataset.id, 'Apa yang janggal pada foto ini?', null, 'Kirim laporan'),
  'csv-donor': () => {
    const u = me();
    saveCsv('arsip-penyaluran.csv', [['Penerima', 'Paket', 'Porsi', 'Kecamatan', 'Diajukan', 'Diambil', 'Tersalurkan', 'Status', 'Alasan', 'Bukti Foto']]
      .concat(archiveRows(u).map(r => [r.org, r.c.snapshot.name, r.c.qty, r.c.snapshot.district, dt(r.c.createdAt), dt(r.c.pickedAt), dt(r.c.doneAt), STATUS[r.c.status], r.c.rejectReason, r.photos])));
  },
  'csv-city': () => {
    const r = app.cityRecap();
    const rows = [['LAPORAN KOTA SURABAYA', dt(Date.now())], ['Total porsi terselamatkan', r.total], [], ['Kategori', 'Suhu penyimpanan', 'Porsi']];
    r.food.forEach(f => { rows.push([f.label, 'Semua', f.portions]); f.sub.forEach(s => rows.push([f.label, s.label, s.portions])); });
    rows.push([], ['Wilayah', 'Kecamatan', 'Porsi']); r.area.forEach(a => rows.push([a.wilayah, a.label, a.portions]));
    rows.push([], ['Penyedia', 'Penerima', 'Paket', 'Kategori', 'Kecamatan', 'Porsi', 'Status', 'Diambil']);
    app.savedClaims().forEach(c => rows.push([app.user(c.donorId).org, app.user(c.receiverId).org, c.snapshot.name, c.snapshot.dishType, c.snapshot.district, c.qty, STATUS[c.status], dt(c.pickedAt)]));
    saveCsv('laporan-kota-surabaya.csv', rows);
  },
  upload1: el => photoModal(1, el.dataset.id),
  upload2: el => photoModal(2, el.dataset.id),
  resubmit: () => openModal('Ajukan verifikasi ulang', `<form class="stack" data-form="resubmit" novalidate>${photoField('Foto legalitas / kegiatan sosial terbaru', true)}${err}<button class="btn block">Kirim ulang</button></form>`),
  verify: el => run(() => app.setVerification(state.userId, el.dataset.id, 'verified'), 'Lencana Terverifikasi diberikan.'),
  suspend: el => reasonModal('Tangguhkan akun 7 hari', 'suspend', el.dataset.id, 'Alasan (akan dilihat pemilik akun)', null, 'Tangguhkan'),
  unsuspend: el => run(() => app.liftSuspension(state.userId, el.dataset.id), 'Akun dipulihkan.'),
  terms: () => termsModal(),
  help: () => helpModal(),
  'to-cards': () => { const el = $('#etalase-kota'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  reuse: el => donationModal(null, app.donation(el.dataset.id)),
  'delacc-ask': () => openModal('Hapus akun', `<form class="stack" data-form="delacc" novalidate><p>Data pribadi Anda (nama, Gmail, WhatsApp, alamat, foto, dan nomor identitas) akan dihapus. Catatan transaksi tetap tersimpan tanpa identitas untuk keperluan audit. <b>Tindakan ini tidak bisa dibatalkan.</b></p><label class="field">Ketik <b>HAPUS</b> untuk melanjutkan<input class="input" name="confirm" id="m-confirm" autocomplete="off"></label>${err}<button class="btn clay block">Hapus akun saya</button></form>`),
  unverify: el => reasonModal('Tolak / cabut verifikasi', 'unverify', el.dataset.id, 'Alasan (akan dilihat pendaftar)', null, 'Kirim keputusan'),
  resolve: el => run(() => app.resolveReport(state.userId, el.dataset.id, el.dataset.do), 'Laporan ditangani.'),
  'del-edge': el => run(() => app.removeEdge(state.userId, el.dataset.a, el.dataset.b), 'Jalur dihapus.'),
  'reset-ask': () => confirmModal('Muat ulang data contoh?', 'Semua akun, foto, dan transaksi yang tersimpan di peramban ini akan diganti dengan data contoh baru.', 'Ya, muat ulang', 'reset'),
  reset: () => { app.reset(); state.userId = null; sessionStore.setItem('wr.session', ''); state.view = 'radar'; state.food = 'all'; state.storage = ''; state.area = 'city'; state.q = ''; closeModal(); render(); toast('Data contoh dimuat ulang.'); },
  'admin-login': () => openModal('Akses Pengelola', `<form class="stack" data-form="admin" novalidate><label class="field">Kode akses<input class="input" type="password" name="code" id="adm-code" autocomplete="off"></label>${err}<button class="btn block">Masuk</button></form>`)
};
function acceptedModal(id) {
  const c = app.claim(id), r = app.user(c.receiverId), u = me();
  const msg = `Halo ${r.org}, pengajuan Anda disetujui.\nPaket: ${c.snapshot.name}\nJumlah: ${c.qty} porsi\nTitik ambil: ${u.org}, ${app.pickupPlace(u.id, c.snapshot.district)}${c.snapshot.pickupNote ? '\nPatokan: ' + c.snapshot.pickupNote : ''}\nJam ambil: ${win(c.snapshot.pickupStart, c.snapshot.pickupEnd)}\nBatas layak konsumsi: ${dt(app.donation(c.donationId).expiresAt)}\nPIN jemput: ${c.pin}`;
  openModal('Pengajuan disetujui', `<p>${esc(r.org)} akan menjemput ${c.qty} porsi pada ${win(c.snapshot.pickupStart, c.snapshot.pickupEnd)}.</p><div class="pin" style="align-self:center"><small>PIN jemput</small><b>${esc(c.pin)}</b></div>${ext(waLink(r.wa, msg), 'Koordinasi via WhatsApp', 'wa block')}<p class="small muted num">WhatsApp penerima: +${esc(r.wa)}</p>`);
}

document.addEventListener('click', e => {
  if (e.target.matches('[data-overlay]')) return closeModal();
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { try { fn(el); } catch (ex) { console.error(ex); toast(ex instanceof F.AppError ? ex.message : 'Terjadi kendala. Coba lagi.', 'warn'); } }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

/* kode akses pengelola (prototipe sisi peramban, bukan pengamanan sungguhan) */
const ADMIN_CODE = 'KELOLA-SBY';
let busy = false;
document.addEventListener('submit', async e => {
  const form = e.target; e.preventDefault();
  if (!form.dataset.form || busy) return;
  busy = true;
  const fd = new FormData(form), v = Object.fromEntries(fd.entries()), id = form.dataset.id;
  v.allergens = fd.getAll('allergens'); v.safety = fd.getAll('safety');
  const showError = ex => { const box = $('#modal .error') || form.querySelector('.error'); const m = ex instanceof F.AppError ? ex.message : 'Terjadi kendala. Coba lagi.'; if (!(ex instanceof F.AppError)) console.error(ex); if (box) box.textContent = m; else toast(m, 'warn'); };
  try {
    const fileInput = form.querySelector('input[type=file]');
    const photo = fileInput ? await readPhoto(fileInput.files[0]) : '';
    switch (form.dataset.form) {
      case 'auth': { app.refresh(); const u = app.login(v.name, v.email); if (u) signIn(u); else { authDraft = app.checkIdentity(v.name, v.email); registerModal(pendingClaim ? 'receiver' : 'donor'); } break; }
      case 'register': signIn(app.register(Object.assign({}, v, authDraft, { photo }))); break;
      case 'admin': if (v.code !== ADMIN_CODE) throw new F.AppError('Kode akses salah.'); try { location.hash = ''; } catch (_) {} signIn(app.user('admin')); break;
      case 'donation': {
        const data = Object.assign({}, v, { photo: photo || (id ? app.donation(id).photo : form.dataset.from ? app.donation(form.dataset.from).photo : '') });
        if (id) run(() => app.editDonation(state.userId, id, data), 'Perubahan disimpan.'); else run(() => app.addDonation(state.userId, data), 'Siap, paketnya sudah tayang.');
        break;
      }
      case 'claim': if (run(() => app.submitClaim(state.userId, id, v.qty, { reason: v.reason, ack: !!v.ack, confirmSmall: !!v.confirmSmall }), 'Pengajuan terkirim. Pantau di Tiket Jemput.') && state.view === 'work') { state.tab = 'tiket'; render(); } break;
      case 'proof': if (form.dataset.stage === '1') run(() => app.uploadHandover(state.userId, id, photo), app.claim(id) && !app.needsDistribution(app.claim(id)) ? 'Foto tersimpan. Selesai, terima kasih!' : 'Foto 1 tersimpan. Setelah dibagikan, unggah Foto 2.'); else run(() => app.uploadDistribution(state.userId, id, photo), 'Tuntas, Rek! Makanan sampai ke tujuan. Terima kasih.'); break;
      case 'reject': run(() => app.rejectClaim(state.userId, id, v.reason), 'Pengajuan ditolak. Alasan dikirim ke pemohon.'); break;
      case 'rcancel': run(() => app.cancelByReceiver(state.userId, id, v.reason), 'Dibatalkan. Penyedia sudah diberi tahu.'); break;
      case 'dcancel': run(() => app.cancelByDonor(state.userId, id, v.reason, !!v.noshow), 'Penjemputan dibatalkan. Porsi tersedia kembali.'); break;
      case 'ticket': if (run(() => app.sendTicket(state.userId, v.subject, v.message), 'Pesan terkirim ke pengelola.')) helpModal(); break;
      case 'reply': run(() => app.replyTicket(state.userId, id, v.reply), 'Balasan terkirim.'); break;
      case 'delacc': app.deleteAccount(state.userId, v.confirm); closeModal(); state.userId = null; sessionStore.setItem('wr.session', ''); state.view = 'radar'; render(); toast('Akun Anda sudah dihapus.'); break;
      case 'suspend': run(() => app.suspendUser(state.userId, id, F.SUSPEND_DAYS, v.reason), 'Akun ditangguhkan.'); break;
      case 'acancel': run(() => app.adminCancel(state.userId, id, v.reason), 'Transaksi dibatalkan.'); break;
      case 'rating': run(() => app.rate(state.userId, id, v.stars, v.note), 'Terima kasih atas penilaiannya.'); break;
      case 'foodrep': run(() => app.reportFood(state.userId, id, v.reason), 'Laporan terkirim. Paket ditahan sementara dan pengelola akan meninjau.'); break;
      case 'report': run(() => app.reportAnomaly(state.userId, id, v.reason), 'Laporan terkirim ke pengelola.'); break;
      case 'unverify': run(() => app.setVerification(state.userId, id, 'rejected', v.reason), 'Keputusan dikirim.'); break;
      case 'resubmit': run(() => app.resubmitVerification(state.userId, photo), 'Pengajuan ulang terkirim.'); break;
      case 'pin': run(() => app.verifyPin(state.userId, id, v.pin), 'PIN cocok. Silakan serahkan makanan.'); break;
      case 'profile': run(() => app.updateProfile(state.userId, v), 'Profil dan lokasi disimpan.'); break;
      case 'district': run(() => app.saveDistrict(state.userId, Object.assign({}, v, { isNew: !v.existing })), 'Titik wilayah disimpan.'); break;
      case 'edge': run(() => app.saveEdge(state.userId, v.a, v.b, v.km), 'Jalur disimpan.'); break;
    }
  } catch (ex) { showError(ex); }
  finally { busy = false; }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'f-q') { state.q = t.value; paintRadar(); }
  else if (t.id === 'tx-q') { state.txQ = t.value; $('#tx-table').innerHTML = txRows(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'f-storage') { state.storage = t.value; paintRadar(); }
  else if (t.id === 'f-area') { state.area = t.value; paintRadar(); }
  else if (t.id === 'f-sort') { state.sort = t.value; paintRadar(); }
  else if (t.id === 'tx-status') { state.txStatus = t.value; $('#tx-table').innerHTML = txRows(); }
  else if (t.name === 'role') { $('#r-type').innerHTML = options(F.ORG_TYPES[t.value]); syncRegister(); }
  else if (t.id === 'r-type') syncRegister();
  else if (t.id === 'tx-kind') { state.txKind = t.value; $('#tx-table').innerHTML = txRows(); }
  else if (t.id === 'm-photo') {
    try { const url = await readPhoto(t.files[0]); const box = $('#m-preview'); if (box) box.innerHTML = url ? `<img class="preview" src="${url}" alt="Pratinjau foto">` : ''; $('#modal .error').textContent = ''; }
    catch (ex) { t.value = ''; $('#modal .error').textContent = ex.message; }
  } else if (t.id === 'w-existing') {
    const d = app.district(t.value);
    $('#w-name').value = d ? d.name : ''; $('#w-name').readOnly = !!d;
    $('#w-wil').value = d ? d.wilayah : F.WILAYAH[0]; $('#w-lat').value = d ? d.lat : ''; $('#w-lng').value = d ? d.lng : ''; $('#w-link').hidden = !!d;
  }
});

/* sinkron antar-tab */
window.addEventListener('storage', e => {
  if (!e.key || e.key.indexOf(F.PREFIX) !== 0) return;
  clearTimeout(window.__frsSync);
  window.__frsSync = setTimeout(() => { app.refresh(); if (!isTyping()) render(); else stale = true; }, 150);
});
let stale = false;
const isTyping = () => $('#modal').innerHTML !== '' || (!!document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) || (!!$('#w-lat') && !!$('#w-lat').value);

/* hitung mundur dan pembersihan otomatis */
let tick = 0;
setInterval(() => {
  document.querySelectorAll('[data-exp]').forEach(el => {
    const ms = Number(el.dataset.exp);
    el.textContent = (el.dataset.pre || '') + left(ms); el.classList.toggle('urgent', ms - Date.now() < Number(el.dataset.warn || 6 * HOUR));
  });
  if (++tick % 15 === 0 && app.sweep()) stale = true;
  if (stale && !isTyping()) { stale = false; app.rebuild(); render(); }
}, 1000);

/* halaman pengelola dibuka lewat alamat dengan akhiran #kelola */
function checkHash() { if (location.hash === '#kelola' && !me() && !$('#modal').innerHTML) ACTIONS['admin-login'](); }
window.addEventListener('hashchange', checkHash);

render();
checkHash();
})();
