// === KONEKSI DATABASE SUPABASE (MULTI-USER) ===
const SUPABASE_URL = 'https://muxbuokfvhhvztizrbcw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_AFQVjHvn0lE0dQaROOv5gg_jGS6_q57';

const db = (typeof window !== 'undefined' && window.supabase) ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

// Fungsi cek koneksi otomatis saat web dibuka
async function cekKoneksiDatabase() {
  if (!db) {
    console.error('Library Supabase belum termuat. Pastikan build.py sudah diperbarui.');
    return;
  }
  const { data, error } = await db.from('regions').select('*');
  if (error) {
    console.error('Gagal terhubung ke Supabase:', error.message);
  } else {
    console.log('Berhasil terhubung ke Supabase! Data wilayah Surabaya:', data);
  }
}
cekKoneksiDatabase();
// ===============================================

/* =====================================================================
 * Wareg Rek — LAPISAN LOGIKA (tanpa DOM, bisa diuji di Node)
 * Bagian 1: enam struktur data   Bagian 2: data awal   Bagian 3: layanan
 * ===================================================================== */
(function (root) {
'use strict';

/* ---------- 1. TREE ---------- */
class TreeNode {
  constructor(key, label, item = null) { this.key = key; this.label = label; this.item = item; this.children = []; }
  child(key, label) {
    let c = this.children.find(n => n.key === key);
    if (!c) { c = new TreeNode(key, label); this.children.push(c); }
    return c;
  }
  get isLeaf() { return this.children.length === 0; }
}

class CategoryTree {
  constructor(rootKey, rootLabel) { this.root = new TreeNode(rootKey, rootLabel); }
  /* path: [[key,label], ...] ; item menjadi leaf node */
  insert(path, item) {
    let node = this.root;
    for (const [key, label] of path) node = node.child(key, label);
    node.children.push(new TreeNode('item:' + item.id, item.name, item));
  }
  ensure(path) { let n = this.root; for (const [k, l] of path) n = n.child(k, l); return n; }
  find(key, node = this.root) {
    if (node.key === key) return node;
    for (const c of node.children) { const f = this.find(key, c); if (f) return f; }
    return null;
  }
  /* Semua Pangan -> Jenis Hidangan -> Suhu Penyimpanan -> Item */
  static forFood(items, dishTypes, storages) {
    const t = new CategoryTree('all', 'Semua Pangan');
    dishTypes.forEach(d => storages.forEach(s => t.ensure([['jenis:' + d, d], ['suhu:' + d + '/' + s, s]])));
    items.forEach(i => t.insert([['jenis:' + i.dishType, i.dishType], ['suhu:' + i.dishType + '/' + i.storage, i.storage]], i));
    return t;
  }
  /* Kota Surabaya -> Wilayah -> Kecamatan -> Item */
  static forDistricts(items, districts) {
    const t = new CategoryTree('city', 'Kota Surabaya');
    const path = d => [['wil:' + d.wilayah, 'Surabaya ' + d.wilayah], ['kec:' + d.name, d.name]];
    districts.forEach(d => t.ensure(path(d)));
    items.forEach(i => { const d = districts.find(x => x.name === i.district); if (d) t.insert(path(d), i); });
    return t;
  }
}

/* ---------- 2. REKURSIF ---------- */
function countPortionsRecursive(node, getPortions = i => i.portions) {
  if (!node) return 0;
  if (node.item) return Number(getPortions(node.item)) || 0;       // basis: leaf berisi item
  return node.children.reduce((sum, c) => sum + countPortionsRecursive(c, getPortions), 0);
}
function filterByBranchRecursive(node, branchKey, inside = false) {
  if (!node) return [];
  const within = inside || node.key === branchKey;
  if (node.item) return within ? [node.item] : [];
  return node.children.flatMap(c => filterByBranchRecursive(c, branchKey, within));
}

/* ---------- 3. LINKED LIST ---------- */
class ListNode { constructor(value) { this.value = value; this.next = null; } }
class DonationLinkedList {
  constructor() { this.head = null; this.tail = null; this.size = 0; }
  append(value) {
    const n = new ListNode(value);
    if (!this.head) this.head = this.tail = n; else { this.tail.next = n; this.tail = n; }
    this.size++;
  }
  find(id) { for (let n = this.head; n; n = n.next) if (n.value.id === id) return n.value; return null; }
  upsert(value) {
    for (let n = this.head; n; n = n.next) if (n.value.id === value.id) { n.value = value; return; }
    this.append(value);
  }
  remove(id) {
    let prev = null;
    for (let n = this.head; n; prev = n, n = n.next) {
      if (n.value.id !== id) continue;
      if (prev) prev.next = n.next; else this.head = n.next;
      if (n === this.tail) this.tail = prev;
      this.size--; return true;
    }
    return false;
  }
  toArray() { const a = []; for (let n = this.head; n; n = n.next) a.push(n.value); return a; }
}

/* ---------- 4. QUEUE (FIFO) ---------- */
class ClaimQueue {
  constructor() { this.items = {}; this.front = 0; this.back = 0; }
  enqueue(x) { this.items[this.back++] = x; }
  dequeue() { if (this.isEmpty()) return null; const x = this.items[this.front]; delete this.items[this.front++]; return x; }
  peek() { return this.isEmpty() ? null : this.items[this.front]; }
  isEmpty() { return this.front === this.back; }
  get size() { return this.back - this.front; }
  toArray() { const a = []; for (let i = this.front; i < this.back; i++) a.push(this.items[i]); return a; }
}

/* ---------- 5. STACK (LIFO) ---------- */
class ActionHistoryStack {
  constructor(entries = [], limit = 10) { this.entries = entries.slice(-limit); this.limit = limit; }
  push(x) { this.entries.push(x); if (this.entries.length > this.limit) this.entries.shift(); }
  pop() { return this.entries.pop() || null; }
  peek() { return this.entries[this.entries.length - 1] || null; }
  get size() { return this.entries.length; }
  toJSON() { return this.entries; }
}

/* ---------- 6. GRAPH + DIJKSTRA ---------- */
class SurabayaRouteGraph {
  constructor(nodes = [], edges = []) {
    this.adj = new Map();
    nodes.forEach(n => this.addNode(n.name));
    edges.forEach(e => this.addEdge(e.a, e.b, e.km));
  }
  addNode(id) { if (!this.adj.has(id)) this.adj.set(id, new Map()); }
  addEdge(a, b, km) {
    if (a === b || !(km > 0)) return;
    this.addNode(a); this.addNode(b);
    this.adj.get(a).set(b, km); this.adj.get(b).set(a, km);
  }
  dijkstra(start, goal) {
    if (!this.adj.has(start) || !this.adj.has(goal)) return { distance: Infinity, path: [] };
    const dist = new Map([[start, 0]]), prev = new Map(), done = new Set();
    for (;;) {
      let u = null, best = Infinity;
      for (const [k, d] of dist) if (!done.has(k) && d < best) { u = k; best = d; }
      if (u === null) return { distance: Infinity, path: [] };
      if (u === goal) break;
      done.add(u);
      for (const [v, w] of this.adj.get(u)) {
        if (best + w < (dist.has(v) ? dist.get(v) : Infinity)) { dist.set(v, best + w); prev.set(v, u); }
      }
    }
    const path = [goal];
    while (path[0] !== start) path.unshift(prev.get(path[0]));
    return { distance: Math.round(dist.get(goal) * 10) / 10, path };
  }
  /* Urutan jemput: selalu menuju titik terdekat dari posisi saat ini */
  nearestFirstRoute(start, stops) {
    const left = stops.slice(), ordered = [];
    let here = start;
    while (left.length) {
      let bi = 0, bleg = this.dijkstra(here, left[0].district);
      for (let i = 1; i < left.length; i++) {
        const leg = this.dijkstra(here, left[i].district);
        if (leg.distance < bleg.distance) { bi = i; bleg = leg; }
      }
      const [stop] = left.splice(bi, 1);
      ordered.push(Object.assign({}, stop, { legKm: bleg.distance, path: bleg.path }));
      here = stop.district;
    }
    return ordered;
  }
}

/* =====================================================================
 * KONSTANTA & DATA AWAL
 * ===================================================================== */
const DISH_TYPES = ['Makanan Berat', 'Roti & Kue', 'Kudapan', 'Buah & Sayur', 'Minuman'];
const STORAGES = ['Hangat', 'Suhu Ruang', 'Dingin (Chiller)', 'Beku'];
const WILAYAH = ['Pusat', 'Timur', 'Selatan', 'Barat', 'Utara'];
const ALLERGENS = ['Kacang', 'Susu', 'Telur', 'Gluten', 'Seafood', 'Kedelai', 'Wijen'];
const HALAL = ['Halal', 'Non-halal', 'Belum diketahui'];
const ORG_TYPES = {
  donor: ['Restoran', 'Kafe', 'Toko Roti', 'Katering'],
  receiver: ['Panti Asuhan', 'Yayasan Sosial', 'Rumah Singgah', 'Komunitas Relawan', 'Mahasiswa', 'Pelajar', 'Warga Umum']
};
/* jenis penerima: lembaga & relawan = 2 foto bukti, individu = 1 foto */
const KINDS = {
  lembaga: { label: 'Panti / Lembaga', individual: false, id: 'Nomor legalitas (NIB / akta / SK)', doc: 'Foto legalitas lembaga' },
  relawan: { label: 'Relawan', individual: false, id: 'Nomor KTP koordinator', doc: 'Foto kegiatan sosial atau identitas koordinator' },
  pelajar: { label: 'Pelajar / Mahasiswa', individual: true, id: 'NIS / NISN / NIM', doc: 'Foto kartu pelajar / mahasiswa' },
  umum: { label: 'Umum', individual: true, id: 'NIK (16 digit)', doc: 'Foto KTP' }
};
const KIND_OF = { 'Panti Asuhan': 'lembaga', 'Yayasan Sosial': 'lembaga', 'Rumah Singgah': 'lembaga', 'Komunitas Relawan': 'relawan', Mahasiswa: 'pelajar', Pelajar: 'pelajar', 'Warga Umum': 'umum' };
const kindOfType = t => KIND_OF[t] || 'lembaga';
const isIndividualKind = k => !!(KINDS[k] && KINDS[k].individual);
const normalizeId = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const MAX_INDIV = 2, SMALL_NOTICE = 10, SMALL_CONFIRM = 5, NOSHOW_LIMIT = 3, SUSPEND_DAYS = 7;
const STATUS = {
  pending: 'Menunggu', rejected: 'Ditolak', approved: 'Disetujui',
  picked: 'Sudah Diambil (Menunggu Bukti Distribusi)', done: 'Tersalurkan Sempurna',
  cancelled: 'Dibatalkan', expired: 'Kedaluwarsa'
};
const BY = { receiver: 'penerima', donor: 'penyedia', admin: 'pengelola', system: 'sistem' };
const MIN = 60e3, HOUR = 3600e3, DAY = 24 * HOUR, WIB = 7 * HOUR;
const RESPONSE_MS = 30 * MIN;     // batas penyedia merespons pemohon yang sedang giliran
const RESPONSE_WARN_MS = 10 * MIN;   // pengingat ke penyedia: sisa waktu merespons
const EXTEND_RESPONSE_MS = 15 * MIN; // tambahan waktu respons (sekali per pengajuan)
const ARRIVE_MS = 90 * MIN;          // batas tiba penerima, dihitung dari persetujuan atau jam ambil dibuka
const ARRIVE_WARN_MS = 20 * MIN;     // pengingat ke penerima sebelum batas tiba
const EXTEND_ARRIVE_MS = 30 * MIN;   // tambahan waktu tiba (sekali per klaim)
const FOOD_STRIKE_LIMIT = 2;         // laporan makanan terbukti sebelum penyedia ditangguhkan
const SAFETY_CHECKS = [
  ['segar', 'Makanan dimasak atau dibuat hari ini sesuai jam yang saya isi, dan belum pernah disajikan atau disentuh orang lain.'],
  ['bukan-sisa-piring', 'Ini bukan sisa piring, nampan prasmanan, atau makanan yang sudah dimakan sebagian.'],
  ['tidak-basi', 'Tidak basi: tidak berbau asam, tidak berlendir, tidak berjamur, warna dan rasa masih normal.'],
  ['kemasan', 'Dikemas dalam wadah bersih dan tertutup rapat, dengan sendok atau alat makan yang bersih.'],
  ['suhu', 'Disimpan sesuai suhu yang saya pilih (hangat tidak lebih dari 4 jam, dingin di chiller, beku tetap beku).'],
  ['label', 'Informasi halal dan alergen yang saya isi sudah jujur dan sesuai bahan sebenarnya.']
];
const SAFETY_KEYS = SAFETY_CHECKS.map(x => x[0]);
/* lama maksimum layak konsumsi sejak makanan dibuat (jam), disamakan dengan prinsip zona bahaya suhu 5–60 °C */
function maxShelfHours(dishType, storage) {
  if (storage === 'Beku') return 168;
  if (storage === 'Dingin (Chiller)') return dishType === 'Makanan Berat' ? 24 : 48;
  if (storage === 'Hangat') return 4;
  return dishType === 'Makanan Berat' ? 4 : dishType === 'Minuman' ? 6 : 8;
}
const REMIND_MS = 3 * HOUR;       // pengingat unggah Foto 2
const ESCALATE_MS = 6 * HOUR;     // laporan ke pengelola bila Foto 2 belum ada

/* jam dinding WIB (UTC+7, tanpa waktu musim panas) */
function hhmm(ms) { const d = new Date(ms + WIB); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); }
function atTime(now, str) {
  const m = /^(\d{2}):(\d{2})$/.exec(String(str || ''));
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return Math.floor((now + WIB) / DAY) * DAY - WIB + (+m[1]) * HOUR + (+m[2]) * MIN;
}
function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36) + ':' + s.length; }

/* Koordinat dan jarak adalah perkiraan; pengelola dapat memperbaruinya. */
const SEED_DISTRICTS = [
  ['Genteng','Pusat',-7.2603,112.7439], ['Tegalsari','Pusat',-7.2756,112.7347], ['Bubutan','Pusat',-7.2486,112.7318], ['Simokerto','Pusat',-7.2394,112.7530],
  ['Gubeng','Timur',-7.2806,112.7561], ['Tambaksari','Timur',-7.2498,112.7653], ['Mulyorejo','Timur',-7.2650,112.7940], ['Sukolilo','Timur',-7.2910,112.7950],
  ['Rungkut','Timur',-7.3220,112.7760], ['Tenggilis Mejoyo','Timur',-7.3200,112.7520],
  ['Wonokromo','Selatan',-7.3010,112.7370], ['Sawahan','Selatan',-7.2760,112.7190], ['Wonocolo','Selatan',-7.3220,112.7400], ['Ketintang','Selatan',-7.3140,112.7270],
  ['Gayungan','Selatan',-7.3330,112.7240], ['Jambangan','Selatan',-7.3230,112.7150], ['Wiyung','Selatan',-7.3140,112.6940],
  ['Kenjeran','Utara',-7.2330,112.7790]
].map(([name, wilayah, lat, lng]) => ({ name, wilayah, lat, lng }));

const SEED_EDGES = [
  ['Genteng','Tegalsari',2.1],['Genteng','Bubutan',2.0],['Genteng','Gubeng',2.8],['Genteng','Tambaksari',3.0],['Genteng','Simokerto',2.9],
  ['Bubutan','Simokerto',2.7],['Bubutan','Sawahan',3.8],['Simokerto','Tambaksari',2.2],['Simokerto','Kenjeran',3.4],
  ['Tambaksari','Kenjeran',2.8],['Tambaksari','Mulyorejo',4.1],['Tambaksari','Gubeng',3.8],
  ['Tegalsari','Gubeng',2.7],['Tegalsari','Wonokromo',3.1],['Tegalsari','Sawahan',2.3],
  ['Gubeng','Wonokromo',3.4],['Gubeng','Mulyorejo',4.8],['Gubeng','Sukolilo',4.9],['Gubeng','Tenggilis Mejoyo',5.0],
  ['Mulyorejo','Sukolilo',3.2],['Mulyorejo','Kenjeran',4.3],['Sukolilo','Rungkut',4.2],
  ['Rungkut','Tenggilis Mejoyo',3.1],['Tenggilis Mejoyo','Wonocolo',2.0],
  ['Wonokromo','Wonocolo',2.8],['Wonokromo','Ketintang',2.2],['Wonokromo','Sawahan',3.5],
  ['Wonocolo','Gayungan',2.4],['Ketintang','Gayungan',2.3],['Ketintang','Jambangan',2.0],
  ['Gayungan','Jambangan',1.8],['Jambangan','Wiyung',3.2],['Sawahan','Wiyung',6.1]
].map(([a, b, km]) => ({ a, b, km }));

const inCity = (lat, lng) => lat >= -7.40 && lat <= -7.17 && lng >= 112.57 && lng <= 112.86;

const U = id => 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&w=800&q=75';
const PHOTO = {
  nasi: U('1512058564366-18510be2db19'), roti: U('1509440159596-0249088772ff'), salad: U('1512621776951-a57141f2eefd'),
  kue: U('1486427944299-d1955d23e34d'), buah: U('1610832958506-aa56368176cf'), meal: U('1546069901-ba9599a7e63c'),
  pastry: U('1555507036-ab1f4038808a'), sosial: U('1488521787991-ed7bbaae773c'), relawan: U('1593113598332-cd288d649433'),
  anak: U('1497486751825-1233686d5d80'), dapur: U('1556910103-1c02745aae4d'), kafe: U('1554118811-1e0d58224f24')
};

/* Ilustrasi SVG lokal: dipakai sebagai cadangan foto dan bukti pada data contoh */
function illustration(kind, caption = '') {
  const art = {
    food: '<ellipse cx="200" cy="170" rx="112" ry="38" fill="#fff"/><path d="M118 160c10-62 154-62 164 0z" fill="#8FB096"/><circle cx="170" cy="132" r="17" fill="#C86D51"/><circle cx="222" cy="127" r="21" fill="#4F7259"/><circle cx="244" cy="148" r="12" fill="#E3B56B"/>',
    handover: '<rect x="152" y="112" width="96" height="76" rx="10" fill="#C9A878"/><path d="M152 134h96M200 112v76" stroke="#8C6F47" stroke-width="6"/><circle cx="104" cy="104" r="25" fill="#4F7259"/><path d="M68 196c0-76 72-76 72 0z" fill="#4F7259"/><circle cx="296" cy="104" r="25" fill="#C86D51"/><path d="M260 196c0-76 72-76 72 0z" fill="#C86D51"/>',
    share: '<g fill="#4F7259"><circle cx="100" cy="116" r="21"/><path d="M68 196c0-68 64-68 64 0z"/></g><g fill="#C86D51"><circle cx="200" cy="96" r="25"/><path d="M160 196c0-84 80-84 80 0z"/></g><g fill="#6F8F77"><circle cx="300" cy="116" r="21"/><path d="M268 196c0-68 64-68 64 0z"/></g><circle cx="150" cy="180" r="13" fill="#E3B56B"/><circle cx="250" cy="180" r="13" fill="#E3B56B"/>',
    profile: '<path d="M110 128l90-66 90 66v70H110z" fill="#fff"/><path d="M96 132l104-78 104 78" fill="none" stroke="#183628" stroke-width="12" stroke-linecap="round"/><rect x="180" y="146" width="40" height="52" rx="6" fill="#4F7259"/>'
  }[kind] || '';
  const safe = String(caption).replace(/[&<>"]/g, '');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><rect width="400" height="260" fill="#DCE7DD"/><circle cx="340" cy="40" r="70" fill="#EDF4EE"/>' + art +
    (safe ? '<rect y="220" width="400" height="40" fill="#183628"/><text x="200" y="245" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#F7F6F2">' + safe + '</text>' : '') + '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/* ringkasan paket yang disimpan pada transaksi, supaya riwayat tetap utuh walau paket diubah */
const snapOf = d => ({ name: d.name, dishType: d.dishType, storage: d.storage, district: d.district, pickupNote: d.pickupNote || '',
  pickupStart: d.pickupStart, pickupEnd: d.pickupEnd, halal: d.halal, allergens: (d.allergens || []).slice() });

function buildSeed(now) {
  const d = name => SEED_DISTRICTS.find(x => x.name === name);
  const floor30 = t => Math.floor(t / (30 * MIN)) * 30 * MIN;
  const mkUser = (id, role, name, email, org, orgType, wa, district, address, photo, dLat = 0, dLng = 0, verification = 'verified') =>
    ({ id, role, name, email, org, orgType, wa, district, address, photo, lat: d(district).lat + dLat, lng: d(district).lng + dLng, verification, verificationNote: '', createdAt: now - 60 * DAY, agreedAt: now - 60 * DAY, suspendedUntil: null, suspendNote: '' });
  const users = [
    mkUser('u1','donor','Sari Wulandari','rotipagi.contoh@gmail.com','Roti Pagi Sejahtera','Toko Roti','6280000000001','Gubeng','Jl. Contoh Raya No. 12, Gubeng (alamat contoh)',PHOTO.dapur,0.002,-0.002),
    mkUser('u2','donor','Bagus Pratama','dapurarum.contoh@gmail.com','Dapur Arum Katering','Katering','6280000000002','Wonokromo','Jl. Contoh Selatan No. 8, Wonokromo (alamat contoh)',PHOTO.dapur,-0.001,0.002),
    mkUser('u3','donor','Nadia Kusuma','terashijau.contoh@gmail.com','Kedai Teras Hijau','Kafe','6280000000003','Tegalsari','Jl. Contoh Tengah No. 21, Tegalsari (alamat contoh)',PHOTO.kafe,0.001,0.001),
    mkUser('u4','donor','Hendra Wijaya','lumbungrasa.contoh@gmail.com','Warung Lumbung Rasa','Restoran','6280000000004','Rungkut','Jl. Contoh Industri No. 5, Rungkut (alamat contoh)',PHOTO.dapur),
    mkUser('u5','receiver','Ibu Rahmawati','cahayaharapan.contoh@gmail.com','Panti Asuhan Cahaya Harapan','Panti Asuhan','6280000000005','Sukolilo','Jl. Contoh Timur No. 3, Sukolilo (alamat contoh)',PHOTO.sosial,0.003,-0.003),
    mkUser('u6','receiver','Pak Yusuf','rumahteduh.contoh@gmail.com','Rumah Singgah Teduh','Rumah Singgah','6280000000006','Sawahan','Jl. Contoh Barat No. 17, Sawahan (alamat contoh)',PHOTO.relawan),
    mkUser('u7','receiver','Dimas Saputra','relawanselatan.contoh@gmail.com','Relawan Berbagi Selatan','Komunitas Relawan','6280000000007','Gayungan','Jl. Contoh Gayung No. 9, Gayungan (alamat contoh)',PHOTO.relawan),
    mkUser('u8','receiver','Ratna Dewi','tunaskasih.contoh@gmail.com','Yayasan Tunas Kasih','Yayasan Sosial','6280000000008','Jambangan','Jl. Contoh Jambang No. 14, Jambangan (alamat contoh)',PHOTO.anak,0,0,'pending'),
    mkUser('u9','donor','Melati Anggraini','kuemelati.contoh@gmail.com','Toko Kue Melati','Toko Roti','6280000000009','Mulyorejo','Jl. Contoh Kampus No. 30, Mulyorejo (alamat contoh)',PHOTO.kafe,0,0,'pending'),
    mkUser('u11','receiver','Rani Putri','ranimhs.contoh@gmail.com','Rani Putri','Mahasiswa','6280000000011','Mulyorejo','Kos Contoh, Jl. Kampus No. 7, Mulyorejo (alamat contoh)',PHOTO.relawan),
    mkUser('u12','receiver','Hadi Santoso','hadi.contoh@gmail.com','Hadi Santoso','Warga Umum','6280000000012','Tegalsari','Jl. Contoh Tengah No. 40, Tegalsari (alamat contoh)',PHOTO.relawan,0,0,'pending'),
    mkUser('admin','admin','Pengelola Kota','pengelola@wareg-rek.local','Pusat Kendali Kota','Pengelola','','Genteng','',illustration('profile'))
  ];
  const IDN = { u5: 'AHU-0012345.AH.01.04', u6: 'SK-0456/RS/2022', u7: '3578010101900007', u8: 'AHU-0067890.AH.01.04', u11: 'NIM 2210100123', u12: '3578010101900012' };
  users.forEach(u => { if (u.role === 'receiver') {
    u.kind = kindOfType(u.orgType); u.idNumber = IDN[u.id]; u.idKey = normalizeId(IDN[u.id]);
    if (u.id === 'u11') { u.institution = 'Universitas Contoh Surabaya'; u.idExpiry = '2027-08-31'; }
  } });
  const mkDon = (id, donorId, name, photo, dishType, storage, total, remaining, hours, ageH, pickH, extra) => {
    const u = users.find(x => x.id === donorId), created = now - ageH * HOUR, expiresAt = now + hours * HOUR;
    return Object.assign({ id, donorId, name, photo, dishType, storage, total, remaining, district: u.district, createdAt: created, expiresAt,
      pickupStart: floor30(created), pickupEnd: Math.min(expiresAt, floor30(now + pickH * HOUR)), cookedAt: floor30(created - HOUR), deleted: false, safety: { keys: SAFETY_KEYS.slice(), declaredAt: created } }, extra);
  };
  const donations = [
    mkDon('d1','u1','Aneka Roti Manis Panggangan Pagi',PHOTO.roti,'Roti & Kue','Suhu Ruang',30,15,18,3,10,{ halal: 'Halal', allergens: ['Gluten','Susu','Telur'], pickupNote: 'Ambil di kasir depan toko.' }),
    mkDon('d2','u2','Nasi Kotak Ayam Bumbu Rujak',PHOTO.nasi,'Makanan Berat','Hangat',40,40,5,1,4,{ halal: 'Halal', allergens: ['Kacang'], pickupNote: 'Lewat gang samping dapur, bel di pintu merah.' }),
    mkDon('d3','u3','Salad Sayur & Saus Wijen',PHOTO.salad,'Buah & Sayur','Dingin (Chiller)',12,12,9,2,8,{ halal: 'Halal', allergens: ['Wijen','Telur'], pickupNote: 'Minta di bar kopi.' }),
    mkDon('d4','u4','Paket Nasi Campur Rumahan',PHOTO.meal,'Makanan Berat','Suhu Ruang',25,15,7,2,6,{ halal: 'Halal', allergens: ['Telur'], pickupNote: 'Parkir di depan, tanya kasir.' }),
    mkDon('d5','u1','Croissant & Pastry Sisa Etalase',PHOTO.pastry,'Roti & Kue','Dingin (Chiller)',18,18,26,2,12,{ halal: 'Halal', allergens: ['Gluten','Susu','Telur'], pickupNote: 'Ambil di kasir depan toko.' }),
    mkDon('d6','u3','Potongan Buah Segar',PHOTO.buah,'Buah & Sayur','Dingin (Chiller)',20,20,12,1,10,{ halal: 'Halal', allergens: [], pickupNote: 'Minta di bar kopi.' }),
    mkDon('d7','u2','Kue Basah Hantaran',PHOTO.kue,'Kudapan','Suhu Ruang',50,0,-20,30,-21,{ halal: 'Halal', allergens: ['Gluten'], pickupNote: '' }),
    mkDon('d8','u4','Lontong Sayur Sisa Acara',PHOTO.meal,'Makanan Berat','Suhu Ruang',20,2,-4,10,-5,{ halal: 'Halal', allergens: ['Kedelai'], pickupNote: '' })
  ];
  const mkClaim = (id, donationId, receiverId, qty, status, ageH, extra = {}) => {
    const don = donations.find(x => x.id === donationId);
    return Object.assign({ id, donationId, donorId: don.donorId, receiverId, qty, status, createdAt: now - ageH * HOUR,
      decidedAt: null, rejectReason: '', cancelledBy: '', cancelledAt: null, noShow: false, pin: '', pinVerifiedAt: null, pickedAt: null, doneAt: null,
      photo1: '', photo2: '', photo1Hash: '', photo2Hash: '', remindedAt: null, escalatedAt: null, ratingByReceiver: null, ratingByDonor: null,
      receiverKind: kindOfType(users.find(x => x.id === receiverId).orgType), reason: '', snapshot: snapOf(don) }, extra);
  };
  const proof = ageH => ({ decidedAt: now - (ageH - .3) * HOUR, pinVerifiedAt: now - (ageH - 1) * HOUR, pickedAt: now - (ageH - 1) * HOUR, doneAt: now - (ageH - 3) * HOUR,
    photo1: illustration('handover', 'Foto contoh: serah terima'), photo2: illustration('share', 'Foto contoh: distribusi') });
  const claims = [
    mkClaim('c1','d7','u5',30,'done',28, Object.assign({ pin: '4821', ratingByReceiver: { stars: 5, note: 'Kuenya masih segar dan penyedia sangat ramah.', at: now - 20 * HOUR }, ratingByDonor: { stars: 5, note: 'Penjemputan tepat waktu dan bukti jelas.', at: now - 20 * HOUR } }, proof(28))),
    mkClaim('c2','d7','u7',20,'done',27, Object.assign({ pin: '1937' }, proof(27))),
    mkClaim('c3','d1','u7',5,'done',2.8, Object.assign({ pin: '7305', ratingByReceiver: { stars: 4, note: 'Roti enak, lokasi mudah ditemukan.', at: now - .5 * HOUR } }, proof(2.8), { pickedAt: now - 2 * HOUR, doneAt: now - HOUR })),
    mkClaim('c4','d1','u5',10,'approved',2, { pin: '5264', decidedAt: now - .4 * HOUR }),
    mkClaim('c5','d4','u5',10,'approved',1.5, { pin: '8093', decidedAt: now - .25 * HOUR }),
    mkClaim('c6','d2','u7',15,'pending',.08,{ reason: 'Untuk dapur umum relawan malam ini.' }),
    mkClaim('c7','d2','u5',20,'pending',.05,{ reason: 'Makan malam 20 anak panti.' }),
    mkClaim('c11','d2','u11',2,'pending',.03,{ reason: 'Anak kos, belum gajian, mohon 2 porsi.' }),
    mkClaim('c8','d8','u6',12,'picked',8, { pin: '3176', decidedAt: now - 7.8 * HOUR, pinVerifiedAt: now - 4 * HOUR, pickedAt: now - 3.5 * HOUR, photo1: illustration('handover', 'Foto contoh: serah terima') }),
    mkClaim('c9','d8','u8',6,'approved',9, { pin: '6650', decidedAt: now - 8.5 * HOUR }),
    mkClaim('c10','d1','u6',4,'rejected',1, { decidedAt: now - .6 * HOUR, rejectReason: 'Jadwal jemput tidak sesuai jam operasional toko.' })
  ];
  /* d8: 12 (c8) + 6 (c9) disetujui = sisa 2; d1: 5 + 10 disetujui = sisa 15 */
  return {
    version: 3, seq: 100, users, donations, claims, history: {},
    tickets: [],
    reports: [{ id: 'r1', claimId: 'c2', donorId: 'u2', reason: 'Jumlah porsi pada foto distribusi tampak lebih sedikit dari yang diambil.', status: 'open', resolution: '', createdAt: now - 6 * HOUR }],
    notifications: [{ id: 'n1', userId: 'u6', type: 'warn', text: 'Pengajuan "Aneka Roti Manis Panggangan Pagi" ditolak: Jadwal jemput tidak sesuai jam operasional toko.', read: false, createdAt: now - .6 * HOUR }],
    logs: [
      { id: 'l1', at: now - 6 * HOUR, actor: 'u2', text: 'Dapur Arum Katering melaporkan kejanggalan foto pada transaksi Kue Basah Hantaran.' },
      { id: 'l2', at: now - 1.8 * HOUR, actor: 'u1', text: 'Roti Pagi Sejahtera menyetujui 10 porsi untuk Panti Asuhan Cahaya Harapan.' },
      { id: 'l3', at: now - .6 * HOUR, actor: 'u1', text: 'Roti Pagi Sejahtera menolak pengajuan Rumah Singgah Teduh.' }
    ],
    districts: SEED_DISTRICTS.map(x => Object.assign({}, x)),
    edges: SEED_EDGES.map(x => Object.assign({}, x))
  };
}

/* =====================================================================
 * LAYANAN APLIKASI (aturan bisnis + penyimpanan bertabel)
 * ===================================================================== */
const PREFIX = 'wr.v1.';
const TABLES = ['users','donations','claims','history','reports','notifications','logs','districts','edges','tickets'];
const TICKET_SUBJECTS = ['Banding penangguhan akun', 'Masalah verifikasi', 'Kendala transaksi', 'Saran atau lainnya'];
class AppError extends Error {}
const fail = m => { throw new AppError(m); };
const clean = (s, max = 200) => String(s == null ? '' : s).trim().slice(0, max);
const intIn = (v, min, max, label) => { const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) fail(label + ' harus angka bulat ' + min + '–' + max + '.'); return n; };
function normalizeWa(v) {
  let s = String(v || '').replace(/\D/g, '');
  if (s.startsWith('0')) s = '62' + s.slice(1); else if (s.startsWith('8')) s = '62' + s;
  if (!/^62\d{8,13}$/.test(s)) fail('Nomor WhatsApp belum valid. Contoh: 0812xxxxxxxx.');
  return s;
}

class WaregRekService {
  constructor(storage, clock = () => Date.now()) {
    this.storage = storage; this.clock = clock; this.persistent = true;
    this.activeList = new DonationLinkedList();
    if (!this.load()) { this.db = buildSeed(this.clock()); this.trySave(); }
    this.rebuild(); this.sweep();
  }
  /* ----- penyimpanan: satu kunci per tabel ----- */
  load() {
    try {
      const meta = this.storage.getItem(PREFIX + 'meta');
      if (!meta) return false;
      const db = JSON.parse(meta);
      TABLES.forEach(t => { db[t] = JSON.parse(this.storage.getItem(PREFIX + t)); if (!db[t]) { if (t === 'tickets') db[t] = []; else throw new Error('tabel hilang'); } });
      this.db = db; return true;
    } catch (e) { return false; }
  }
  save() {
    TABLES.forEach(t => {
      const s = JSON.stringify(this.db[t]);
      if (this.storage.getItem(PREFIX + t) !== s) this.storage.setItem(PREFIX + t, s);
    });
    this.storage.setItem(PREFIX + 'meta', JSON.stringify({ version: this.db.version, seq: this.db.seq }));
  }
  trySave() { try { this.save(); } catch (e) { this.persistent = false; } }
  refresh() { if (this.persistent) this.load(); this.rebuild(); }
  /* transaksi: bila gagal (termasuk memori penuh), semua perubahan dibatalkan */
  tx(fn) {
    if (this.persistent) this.load();
    const before = JSON.stringify(this.db);
    try {
      this.rebuild(); this.sweepInner();
      const result = fn();
      if (this.persistent) this.save();
      this.rebuild();
      return result;
    } catch (e) {
      this.db = JSON.parse(before);
      if (this.persistent) { try { this.save(); } catch (_) {} }
      this.rebuild();
      if (e instanceof AppError) throw e;
      if (e && /quota/i.test(e.name + e.message)) fail('Penyimpanan peramban penuh. Gunakan foto yang lebih kecil atau muat ulang data contoh.');
      throw e;
    }
  }
  reset() { this.db = buildSeed(this.clock()); this.persistent = true; this.trySave(); this.rebuild(); this.sweep(); }
  rebuild() {
    this.activeList = new DonationLinkedList();
    this.db.donations.filter(d => this.isActive(d)).sort((a, b) => a.createdAt - b.createdAt).forEach(d => this.activeList.append(d));
    this.graph = new SurabayaRouteGraph(this.db.districts, this.db.edges);
  }
  nextId(p) { return p + (++this.db.seq) + '-' + this.clock().toString(36); }

  /* ----- pembacaan ----- */
  user(id) { return this.db.users.find(u => u.id === id) || null; }
  donation(id) { return this.db.donations.find(d => d.id === id) || null; }
  claim(id) { return this.db.claims.find(c => c.id === id) || null; }
  district(name) { return this.db.districts.find(d => d.name === name) || null; }
  isExpired(d) { return d.expiresAt <= this.clock(); }
  isClosed(d) { return this.isExpired(d) || (!!d.pickupEnd && d.pickupEnd <= this.clock()); }
  isActive(d) {
    const owner = this.user(d.donorId);
    return !d.deleted && !d.safetyHold && d.remaining > 0 && !this.isClosed(d) && !!owner && owner.verification === 'verified';
  }
  activeDonations() { return this.activeList.toArray().filter(d => this.isActive(d)).reverse(); }
  foodTree(items, get) { return CategoryTree.forFood(items.map(i => Object.assign({}, i, { portions: get(i) })), DISH_TYPES, STORAGES); }
  districtTree(items, get) { return CategoryTree.forDistricts(items.map(i => Object.assign({}, i, { portions: get(i) })), this.db.districts); }
  filterDonations(branchFood = 'all', branchArea = 'city', opt = {}) {
    const list = this.activeDonations();
    const inFood = new Set(filterByBranchRecursive(this.foodTree(list, d => d.remaining).root, branchFood).map(i => i.id));
    const inArea = new Set(filterByBranchRecursive(this.districtTree(list, d => d.remaining).root, branchArea).map(i => i.id));
    const q = clean(opt.q, 60).toLowerCase();
    return list.filter(d => inFood.has(d.id) && inArea.has(d.id) && (!opt.storage || d.storage === opt.storage) &&
      (!q || (d.name + ' ' + this.user(d.donorId).org + ' ' + d.district + ' ' + d.dishType).toLowerCase().includes(q)));
  }
  distanceKm(a, b) { return this.graph.dijkstra(a, b).distance; }
  successCount(receiverId) { return this.db.claims.filter(c => c.receiverId === receiverId && c.status === 'done').length; }
  noShowCount(receiverId) { return this.db.claims.filter(c => c.receiverId === receiverId && c.noShow).length; }
  ratingOf(userId) {
    const u = this.user(userId); if (!u) return { count: 0, avg: 0 };
    const donor = u.role === 'donor';
    const rs = this.db.claims.filter(c => (donor ? c.donorId : c.receiverId) === userId && c[donor ? 'ratingByReceiver' : 'ratingByDonor']).map(c => c[donor ? 'ratingByReceiver' : 'ratingByDonor'].stars);
    return { count: rs.length, avg: rs.length ? Math.round(rs.reduce((a, b) => a + b, 0) / rs.length * 10) / 10 : 0 };
  }
  queueFor(donationId) {
    const q = new ClaimQueue();
    this.db.claims.filter(c => c.donationId === donationId && c.status === 'pending').sort((a, b) => a.createdAt - b.createdAt).forEach(c => q.enqueue(c));
    return q;
  }
  /* giliran pemohon dihitung sejak keputusan terakhir pada paket yang sama, bukan sejak ia mengajukan */
  responseDeadline(c) {
    const last = this.db.claims.filter(x => x.donationId === c.donationId && x.id !== c.id && x.status !== 'pending')
      .reduce((m, x) => Math.max(m, x.cancelledAt || x.decidedAt || 0), 0);
    return Math.max(c.createdAt, last) + RESPONSE_MS + (c.extendedMs || 0);
  }
  /* batas tiba: 90 menit sejak disetujui (atau sejak jam ambil dibuka), tidak melewati jam ambil berakhir */
  arrivalDeadline(c) {
    const d = this.donation(c.donationId);
    const base = Math.max(c.decidedAt || 0, d && d.pickupStart ? d.pickupStart : 0) + ARRIVE_MS + (c.arriveExtraMs || 0);
    return d && d.pickupEnd ? Math.min(base, d.pickupEnd) : base;
  }
  attendanceRate(receiverId) {
    const mine = this.db.claims.filter(c => c.receiverId === receiverId);
    const came = mine.filter(c => ['picked', 'done'].includes(c.status)).length, missed = mine.filter(c => c.noShow).length;
    return came + missed ? Math.round(came / (came + missed) * 100) : null;
  }
  foodStrikes(donorId) { return this.db.reports.filter(r => r.kind === 'food' && r.donorId === donorId && r.valid).length; }
  providerTimeouts(donorId) { return this.db.claims.filter(c => c.donorId === donorId && c.providerTimeout).length; }
  lockingClaims(receiverId) { return this.db.claims.filter(c => c.receiverId === receiverId && c.status === 'picked'); }
  lateClaims() { const now = this.clock(); return this.db.claims.filter(c => c.status === 'picked' && c.pickedAt && now - c.pickedAt >= ESCALATE_MS); }
  notify(userId, text, type = 'info') { this.db.notifications.push({ id: this.nextId('n'), userId, text, type, read: false, createdAt: this.clock() }); }
  audit(actor, text) { this.db.logs.push({ id: this.nextId('l'), at: this.clock(), actor, text }); if (this.db.logs.length > 300) this.db.logs.shift(); }
  who(id) { const u = this.user(id); if (!u) return 'Sistem'; return this.isIndividual(u) ? u.name.split(' ')[0] : u.org; }
  isSuspended(u) { return !!u && !!u.suspendedUntil && u.suspendedUntil > this.clock(); }
  penalize(receiverId) {
    const u = this.user(receiverId); if (!u || this.isSuspended(u)) return;
    if (this.noShowCount(receiverId) % NOSHOW_LIMIT === 0) {
      u.suspendedUntil = this.clock() + SUSPEND_DAYS * DAY; u.suspendNote = 'Penangguhan otomatis karena ' + NOSHOW_LIMIT + ' kali tidak datang mengambil makanan.';
      this.notify(receiverId, 'Akun ditangguhkan ' + SUSPEND_DAYS + ' hari karena beberapa kali tidak datang mengambil makanan.', 'warn');
      this.notify('admin', this.who(receiverId) + ' ditangguhkan otomatis (tidak datang berulang).', 'warn');
      this.audit('system', 'Akun ' + u.org + ' ditangguhkan otomatis ' + SUSPEND_DAYS + ' hari.');
    }
  }
  suspendUser(adminId, userId, days, note) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const u = this.user(userId); if (!u || u.role === 'admin') fail('Akun tidak ditemukan.');
      const n = intIn(days, 1, 90, 'Lama penangguhan');
      u.suspendedUntil = this.clock() + n * DAY; u.suspendNote = clean(note, 160) || 'Ditangguhkan oleh pengelola.';
      this.notify(userId, 'Akun Anda ditangguhkan ' + n + ' hari. ' + u.suspendNote, 'warn');
      this.audit(adminId, 'Pengelola menangguhkan ' + u.org + ' selama ' + n + ' hari.');
    });
  }
  liftSuspension(adminId, userId) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const u = this.user(userId); if (!u) fail('Akun tidak ditemukan.');
      u.suspendedUntil = null; u.suspendNote = '';
      this.notify(userId, 'Penangguhan akun Anda dicabut. Silakan gunakan aplikasi kembali.', 'good');
      this.audit(adminId, 'Pengelola memulihkan akun ' + u.org + '.');
    });
  }
  kindOf(u) { return u.kind || kindOfType(u.orgType); }
  isIndividual(u) { return !!u && u.role === 'receiver' && isIndividualKind(this.kindOf(u)); }
  claimKind(c) { const u = this.user(c.receiverId); return c.receiverKind || (u ? this.kindOf(u) : 'lembaga'); }
  needsDistribution(c) { return !isIndividualKind(this.claimKind(c)); }
  markRead(userId) { this.tx(() => this.db.notifications.forEach(n => { if (n.userId === userId) n.read = true; })); }

  requireRole(userId, role) {
    const u = this.user(userId);
    if (!u || u.role !== role) fail('Akun Anda tidak memiliki akses untuk tindakan ini.');
    return u;
  }
  requireAllowed(userId, role) {
    const u = this.requireRole(userId, role);
    if (u.verification === 'rejected') fail('Akun belum dapat digunakan. Perbarui foto legalitas lalu ajukan verifikasi ulang.');
    if (this.isSuspended(u)) fail('Akun Anda ditangguhkan sampai ' + new Date(u.suspendedUntil + WIB).toISOString().slice(0, 10) + '. ' + (u.suspendNote || ''));
    return u;
  }

  /* ----- pembersihan otomatis (kedaluwarsa, tidak dijemput, pengingat) ----- */
  finish(c, status, reason, by) { c.status = status; c.rejectReason = reason; c.cancelledBy = by; c.cancelledAt = this.clock(); }
  releaseApproved(c, by, reason, noShow) {
    const d = this.donation(c.donationId);
    if (d) d.remaining = Math.min(d.total, d.remaining + c.qty);   // porsi kembali tersedia
    this.finish(c, 'cancelled', reason, by); c.noShow = !!noShow;
    if (noShow) {
      const n = this.noShowCount(c.receiverId);
      if (n % NOSHOW_LIMIT !== 0) this.notify(c.receiverId, 'Dicatat: ini kali ke-' + n + ' Anda tidak datang mengambil makanan yang sudah disetujui. Pada kali ke-' + NOSHOW_LIMIT + ', akun ditangguhkan ' + SUSPEND_DAYS + ' hari. Kalau berhalangan, batalkan klaim lebih awal.', 'warn');
      this.penalize(c.receiverId);
    }
  }
  sweepInner() {
    const now = this.clock(); let n = 0;
    for (const c of this.db.claims) {
      const d = this.donation(c.donationId); if (!d) continue;
      if (c.status === 'pending' && !d.deleted && this.isClosed(d)) {
        this.finish(c, 'expired', 'Jam ambil paket sudah berakhir.', 'system');
        this.notify(c.receiverId, 'Pengajuan "' + c.snapshot.name + '" kedaluwarsa: jam ambil sudah berakhir.', 'warn'); n++;
      } else if (c.status === 'approved' && !c.pinVerifiedAt && this.isClosed(d)) {
        this.releaseApproved(c, 'system', 'Jam ambil berakhir sebelum penjemputan.', true);
        this.notify(c.receiverId, 'Penjemputan "' + c.snapshot.name + '" dibatalkan otomatis: jam ambil berakhir.', 'warn');
        this.notify(c.donorId, 'Penjemputan oleh ' + this.who(c.receiverId) + ' dibatalkan otomatis: tidak datang sampai jam ambil berakhir.');
        this.audit('system', 'Penjemputan "' + c.snapshot.name + '" oleh ' + this.who(c.receiverId) + ' dibatalkan otomatis (tidak dijemput).'); n++;
      } else if (c.status === 'approved' && !c.pinVerifiedAt && now >= this.arrivalDeadline(c)) {
        this.releaseApproved(c, 'system', 'Tidak tiba dalam batas waktu penjemputan.', true);
        this.notify(c.receiverId, 'Penjemputan "' + c.snapshot.name + '" dibatalkan otomatis: Anda belum tiba sampai batas waktu. Porsi dikembalikan agar bisa diambil orang lain.', 'warn');
        this.notify(c.donorId, this.who(c.receiverId) + ' belum tiba sampai batas waktu, jadi klaim ' + c.qty + ' porsi "' + c.snapshot.name + '" dibatalkan otomatis dan porsinya tersedia lagi.');
        this.audit('system', 'Klaim "' + c.snapshot.name + '" oleh ' + this.who(c.receiverId) + ' dibatalkan otomatis (melewati batas tiba).'); n++;
      } else if (c.status === 'approved' && !c.pinVerifiedAt && !c.arriveWarnedAt && now >= this.arrivalDeadline(c) - ARRIVE_WARN_MS) {
        c.arriveWarnedAt = now; n++;
        this.notify(c.receiverId, 'Pengingat: batas tiba untuk "' + c.snapshot.name + '" pukul ' + hhmm(this.arrivalDeadline(c)) + ' WIB. Kalau tidak jadi, batalkan sekarang agar tidak tercatat tidak datang.', 'warn');
      }
    }
    for (const d of this.db.donations) {
      if (d.deleted) continue;
      const head = this.queueFor(d.id).peek();
      if (head && !head.warnedAt && now < this.responseDeadline(head) && now >= this.responseDeadline(head) - RESPONSE_WARN_MS) {
        head.warnedAt = now; n++;
        this.notify(d.donorId, 'Sisa sekitar 10 menit untuk memutuskan pengajuan ' + this.who(head.receiverId) + ' untuk "' + d.name + '". Setelah itu pengajuan kedaluwarsa.', 'warn');
      }
      if (head && now >= this.responseDeadline(head)) {
        head.providerTimeout = true;
        this.finish(head, 'expired', 'Penyedia belum merespons dalam 30 menit.', 'system');
        this.notify(head.receiverId, 'Pengajuan "' + head.snapshot.name + '" kedaluwarsa: penyedia belum merespons dalam 30 menit. Silakan ajukan lagi atau pilih paket lain.', 'warn');
        this.notify(d.donorId, 'Pengajuan ' + this.who(head.receiverId) + ' untuk "' + d.name + '" kedaluwarsa karena belum Anda putuskan.');
        this.audit('system', 'Pengajuan ' + this.who(head.receiverId) + ' untuk "' + d.name + '" kedaluwarsa (penyedia tidak merespons).'); n++;
        const to = this.providerTimeouts(d.donorId);
        if (to % 3 === 0) this.notify('admin', this.who(d.donorId) + ' sudah ' + to + ' kali tidak merespons pengajuan tepat waktu.', 'warn');
      }
    }
    for (const c of this.db.claims) {
      if (c.status !== 'picked' || !c.pickedAt) continue;
      const age = now - c.pickedAt;
      if (age >= REMIND_MS && !c.remindedAt) {
        c.remindedAt = now; n++;
        this.notify(c.receiverId, 'Pengingat: unggah Foto 2 (distribusi) untuk "' + c.snapshot.name + '" agar klaim baru terbuka kembali.', 'warn');
      }
      if (age >= ESCALATE_MS && !c.escalatedAt) {
        c.escalatedAt = now; n++;
        this.notify('admin', this.who(c.receiverId) + ' belum mengunggah Foto 2 untuk "' + c.snapshot.name + '" lebih dari 6 jam.', 'warn');
        this.audit('system', 'Foto 2 dari ' + this.who(c.receiverId) + ' untuk "' + c.snapshot.name + '" terlambat lebih dari 6 jam; diteruskan ke pengelola.');
      }
    }
    return n;
  }
  /* dipanggil berkala oleh antarmuka; menyimpan hanya bila ada yang berubah */
  sweep() {
    this.rebuild();
    const n = this.sweepInner();
    if (n) { if (this.persistent) this.trySave(); this.rebuild(); }
    return n;
  }

  /* ----- akun ----- */
  checkIdentity(name, email) {
    name = clean(name, 80); email = clean(email, 120).toLowerCase();
    if (name.length < 2) fail('Isi nama Anda (minimal 2 huruf).');
    if (!/^[a-z0-9._%+-]+@(gmail\.com|wareg-rek\.local)$/.test(email)) fail('Gunakan alamat Gmail yang valid (berakhiran @gmail.com).');
    return { name, email };
  }
  login(name, email) {
    const id = this.checkIdentity(name, email);
    const u = this.db.users.find(x => x.email === id.email);
    if (u && u.name.toLowerCase() !== id.name.toLowerCase()) fail('Nama tidak cocok dengan akun Gmail ini.');
    return u || null;
  }
  register(data) {
    return this.tx(() => {
      const { name, email } = this.checkIdentity(data.name, data.email);
      if (this.db.users.some(u => u.email === email)) fail('Gmail ini sudah terdaftar. Silakan masuk.');
      if (!ORG_TYPES[data.role]) fail('Pilih peran Anda.');
      if (!data.agree) fail('Centang persetujuan Syarat & Privasi untuk melanjutkan.');
      if (!ORG_TYPES[data.role].includes(data.orgType)) fail('Pilih jenis penerima atau usaha Anda.');
      let org = clean(data.org, 100), extra = {};
      if (data.role === 'receiver') {
        const kind = kindOfType(data.orgType), K = KINDS[kind], idn = normalizeId(data.idNumber);
        if (kind === 'umum') { if (!/^\d{16}$/.test(idn)) fail('NIK harus 16 digit angka.'); }
        else if (idn.length < 5) fail('Isi ' + K.id + ' (minimal 5 karakter).');
        if (this.db.users.some(x => x.idKey === idn)) fail('Nomor identitas ini sudah terdaftar pada akun lain. Satu identitas hanya untuk satu akun.');
        extra = { kind, idNumber: clean(data.idNumber, 40), idKey: idn };
        if (K.individual) org = name;
        if (kind === 'pelajar') {
          const inst = clean(data.institution, 100); if (inst.length < 3) fail('Isi nama sekolah atau kampus.');
          const exp = Date.parse(data.idExpiry); if (!exp || exp + DAY <= this.clock()) fail('Isi masa berlaku kartu yang belum kedaluwarsa.');
          Object.assign(extra, { institution: inst, idExpiry: String(data.idExpiry).slice(0, 10) });
        }
      }
      if (org.length < 3) fail('Isi nama instansi atau resto.');
      const dist = this.district(data.district); if (!dist) fail('Pilih kecamatan.');
      const wa = normalizeWa(data.wa);
      const address = clean(data.address, 200); if (address.length < 8) fail('Isi alamat lengkap (minimal 8 karakter).');
      if (!data.photo) fail('Unggah satu foto profil atau bukti legalitas/kegiatan sosial.');
      const u = { id: this.nextId('u'), role: data.role, name, email, org, orgType: data.orgType, wa, district: dist.name,
        address, photo: data.photo, lat: dist.lat, lng: dist.lng, verification: 'pending', verificationNote: '', createdAt: this.clock(), agreedAt: this.clock() };
      Object.assign(u, extra);
      this.db.users.push(u);
      this.notify('admin', 'Pendaftar baru menunggu verifikasi: ' + org);
      this.audit(u.id, org + ' mendaftar sebagai ' + (u.role === 'donor' ? 'Mitra Penyedia' : 'Penerima Manfaat') + '.');
      return u;
    });
  }
  updateProfile(userId, data) {
    this.tx(() => {
      const u = this.user(userId); if (!u || u.role === 'admin') fail('Akun tidak ditemukan.');
      const wa = normalizeWa(data.wa);
      const address = clean(data.address, 200); if (address.length < 8) fail('Isi alamat lengkap (minimal 8 karakter).');
      const dist = this.district(data.district); if (!dist) fail('Pilih kecamatan.');
      let lat = Number(data.lat), lng = Number(data.lng);
      if (data.lat === '' || data.lng === '' || data.lat == null || !isFinite(lat) || !isFinite(lng)) { lat = dist.lat; lng = dist.lng; }
      if (!inCity(lat, lng)) fail('Titik peta harus berada di sekitar Kota Surabaya.');
      Object.assign(u, { wa, address, district: dist.name, lat, lng });
      this.audit(userId, u.org + ' memperbarui profil dan lokasi.');
    });
  }
  resubmitVerification(userId, photo) {
    this.tx(() => { const u = this.user(userId); if (!u || !photo) fail('Pilih foto baru.'); u.photo = photo; u.verification = 'pending'; u.verificationNote = ''; this.notify('admin', 'Pengajuan ulang verifikasi: ' + u.org); });
  }
  setVerification(adminId, userId, status, note = '') {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const u = this.user(userId); if (!u || u.role === 'admin') fail('Akun tidak ditemukan.');
      if (!['verified', 'rejected'].includes(status)) fail('Status tidak dikenal.');
      if (status === 'rejected' && !clean(note)) fail('Tuliskan alasan penolakan.');
      u.verification = status; u.verificationNote = clean(note);
      this.notify(u.id, status === 'verified' ? 'Selamat, akun Anda kini Terverifikasi.' : 'Verifikasi belum disetujui: ' + u.verificationNote, status === 'verified' ? 'good' : 'warn');
      this.audit(adminId, 'Pengelola ' + (status === 'verified' ? 'memverifikasi ' : 'menolak verifikasi ') + u.org + '.');
    });
  }

  /* ----- paket donasi + riwayat perubahan ----- */
  stackFor(donorId) { return new ActionHistoryStack(this.db.history[donorId] || []); }
  remember(donorId, entry) { const s = this.stackFor(donorId); s.push(entry); this.db.history[donorId] = s.toJSON(); }
  validateDonation(d) {
    const name = clean(d.name, 90); if (name.length < 3) fail('Isi nama hidangan (minimal 3 huruf).');
    if (!DISH_TYPES.includes(d.dishType)) fail('Pilih jenis hidangan.');
    if (!STORAGES.includes(d.storage)) fail('Pilih suhu penyimpanan.');
    if (!HALAL.includes(d.halal)) fail('Pilih status halal.');
    if (!this.district(d.district)) fail('Pilih kecamatan titik ambil.');
    if (!d.photo) fail('Unggah foto makanan.');
    const allergens = [].concat(d.allergens || []).filter(a => ALLERGENS.includes(a));
    return { name, dishType: d.dishType, storage: d.storage, district: d.district, photo: d.photo, halal: d.halal, allergens, pickupNote: clean(d.pickupNote, 160) };
  }
  /* jam dinding "HH:MM" (WIB) menjadi waktu mutlak; nilai lama dipertahankan bila tidak diubah */
  resolveTimes(data, now, expiresAt, ex) {
    let cooked, ps, pe;
    if (ex && data.cooked === hhmm(ex.cookedAt)) cooked = ex.cookedAt;
    else { cooked = atTime(now, data.cooked); if (cooked == null) fail('Isi pukul berapa makanan dibuat.'); if (cooked > now) cooked -= DAY; }
    if (ex && data.pickupStart === hhmm(ex.pickupStart) && data.pickupEnd === hhmm(ex.pickupEnd)) { ps = ex.pickupStart; pe = ex.pickupEnd; }
    else {
      ps = atTime(now, data.pickupStart); pe = atTime(now, data.pickupEnd);
      if (ps == null || pe == null) fail('Isi jam ambil: mulai dan sampai.');
      if (pe <= ps) pe += DAY;
      if (pe <= now) fail('Jam ambil sudah lewat. Atur jam "sampai" ke waktu yang masih ke depan.');
    }
    if (pe > expiresAt) fail('Jam ambil harus berakhir sebelum batas layak konsumsi (' + hhmm(expiresAt) + ' WIB).');
    return { cookedAt: cooked, pickupStart: ps, pickupEnd: pe };
  }
  /* batas layak konsumsi tidak boleh melewati lama maksimum sejak dimasak */
  checkShelf(dishType, storage, cookedAt, expiresAt) {
    const max = maxShelfHours(dishType, storage), limit = cookedAt + max * HOUR;
    if (this.clock() >= limit) fail('Makanan ' + dishType + ' (' + storage.toLowerCase() + ') sudah lewat ' + max + ' jam sejak dimasak, jadi tidak boleh dibagikan.');
    if (expiresAt > limit + 5 * MIN) fail('Makanan ' + dishType + ' (' + storage.toLowerCase() + ') paling lama layak ' + max + ' jam sejak dimasak. Batas layak konsumsi paling lambat pukul ' + hhmm(limit) + ' WIB.');
  }
  approvedQty(donationId) {
    return this.db.claims.filter(c => c.donationId === donationId && ['approved', 'picked', 'done'].includes(c.status)).reduce((s, c) => s + c.qty, 0);
  }
  addDonation(donorId, data) {
    return this.tx(() => {
      const du = this.requireAllowed(donorId, 'donor');
      if (du.verification !== 'verified') fail('Akun Anda belum diverifikasi admin, jadi belum bisa mengunggah makanan. Kami akan memberi tahu setelah disetujui.');
      const base = this.validateDonation(data);
      const portions = intIn(data.portions, 1, 1000, 'Jumlah porsi');
      const hours = Number(data.hours); if (!(hours >= .5 && hours <= 168)) fail('Batas layak konsumsi 0,5–168 jam.');
      const sf = [].concat(data.safety || []); if (!SAFETY_KEYS.every(k => sf.includes(k))) fail('Centang seluruh pernyataan keamanan pangan sebelum menayangkan.');
      const now = this.clock(), expiresAt = now + hours * HOUR;
      const times = this.resolveTimes(data, now, expiresAt, null);
      this.checkShelf(base.dishType, base.storage, times.cookedAt, expiresAt);
      const d = Object.assign({ id: this.nextId('d'), donorId, total: portions, remaining: portions, createdAt: now, expiresAt, deleted: false, safety: { keys: SAFETY_KEYS.slice(), declaredAt: now } }, base, times);
      this.db.donations.push(d);
      this.remember(donorId, { type: 'add', donationId: d.id, label: 'Unggah "' + d.name + '"' });
      return d;
    });
  }
  /* data.portions = sisa porsi yang tersedia; data.hours kosong = batas waktu tetap */
  editDonation(donorId, id, data) {
    this.tx(() => {
      this.requireAllowed(donorId, 'donor');
      const d = this.donation(id); if (!d || d.donorId !== donorId || d.deleted) fail('Paket tidak ditemukan.');
      const before = Object.assign({}, d);
      const base = this.validateDonation(data);
      const remaining = intIn(data.portions, 0, 1000, 'Sisa porsi');
      let expiresAt = d.expiresAt;
      if (data.hours !== '' && data.hours != null) {
        const hours = Number(data.hours); if (!(hours >= .5 && hours <= 168)) fail('Batas layak konsumsi 0,5–168 jam.');
        expiresAt = this.clock() + hours * HOUR;
      }
      const times = this.resolveTimes(data, this.clock(), expiresAt, d);
      this.checkShelf(base.dishType, base.storage, times.cookedAt, expiresAt);
      Object.assign(d, base, times, { remaining, total: this.approvedQty(id) + remaining, expiresAt });
      this.remember(donorId, { type: 'edit', donationId: id, before, label: 'Ubah "' + before.name + '"' });
    });
  }
  deleteDonation(donorId, id) {
    this.tx(() => {
      this.requireRole(donorId, 'donor');
      const d = this.donation(id); if (!d || d.donorId !== donorId || d.deleted) fail('Paket tidak ditemukan.');
      if (this.db.claims.some(c => c.donationId === id && c.status === 'approved')) fail('Masih ada penerima yang akan menjemput paket ini. Batalkan klaim tersebut di menu Penjemputan atau tunggu penjemputan selesai.');
      const affected = [];
      this.db.claims.filter(c => c.donationId === id && c.status === 'pending').forEach(c => {
        c.status = 'rejected'; c.rejectReason = 'Paket ditarik oleh penyedia.'; c.decidedAt = this.clock(); affected.push(c.id);
        this.notify(c.receiverId, 'Pengajuan "' + d.name + '" ditolak: paket ditarik oleh penyedia.', 'warn');
      });
      d.deleted = true;
      this.remember(donorId, { type: 'delete', donationId: id, affected, label: 'Hapus "' + d.name + '"' });
    });
  }
  /* paket sebelumnya yang sudah selesai tayang, untuk diunggah ulang (satu per nama) */
  previousDonations(donorId, limit = 5) {
    const seen = new Set(), out = [];
    this.db.donations.filter(d => d.donorId === donorId && !d.deleted && !this.isActive(d)).sort((a, b) => b.createdAt - a.createdAt).forEach(d => {
      const k = d.name.trim().toLowerCase(); if (seen.has(k) || out.length >= limit) return; seen.add(k); out.push(d);
    });
    return out;
  }
  /* ----- bantuan: pesan ke pengelola ----- */
  sendTicket(userId, subject, message) {
    return this.tx(() => {
      const u = this.user(userId); if (!u || u.role === 'admin' || u.deleted) fail('Masuk dulu untuk menghubungi pengelola.');
      if (!TICKET_SUBJECTS.includes(subject)) fail('Pilih topik pesan.');
      const msg = clean(message, 500); if (msg.length < 10) fail('Tulis pesan minimal 10 karakter.');
      if (this.db.tickets.filter(t => t.userId === userId && t.status === 'open').length >= 3) fail('Masih ada 3 pesan yang belum dibalas. Mohon tunggu balasan pengelola.');
      const t = { id: this.nextId('t'), userId, subject, message: msg, status: 'open', reply: '', createdAt: this.clock(), repliedAt: null };
      this.db.tickets.push(t);
      this.notify('admin', 'Pesan baru dari ' + this.who(userId) + ': ' + subject + '.');
      return t;
    });
  }
  ticketsOf(userId) { return this.db.tickets.filter(t => t.userId === userId).sort((a, b) => b.createdAt - a.createdAt); }
  replyTicket(adminId, id, reply) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const t = this.db.tickets.find(x => x.id === id); if (!t || t.status !== 'open') fail('Pesan ini sudah dibalas.');
      const r = clean(reply, 500); if (r.length < 3) fail('Tulis balasan.');
      Object.assign(t, { status: 'closed', reply: r, repliedAt: this.clock() });
      this.notify(t.userId, 'Pengelola membalas pesan "' + t.subject + '": ' + r, 'good');
      this.audit(adminId, 'Pengelola membalas pesan ' + this.who(t.userId) + '.');
    });
  }
  /* ----- hapus akun: data pribadi dihapus, catatan transaksi tetap tanpa identitas ----- */
  deleteAccount(userId, confirm) {
    this.tx(() => {
      const u = this.user(userId); if (!u || u.role === 'admin') fail('Akun ini tidak dapat dihapus dari sini.');
      if (String(confirm || '').trim().toUpperCase() !== 'HAPUS') fail('Ketik HAPUS untuk mengonfirmasi.');
      const busy = this.db.claims.some(c => ['approved', 'picked'].includes(c.status) && (c.receiverId === userId || c.donorId === userId));
      if (busy) fail('Masih ada penjemputan yang berjalan. Selesaikan atau batalkan dulu sebelum menghapus akun.');
      const old = u.org;
      this.db.claims.filter(c => c.status === 'pending' && (c.receiverId === userId || c.donorId === userId)).forEach(c => {
        this.finish(c, u.role === 'donor' ? 'rejected' : 'cancelled', u.role === 'donor' ? 'Penyedia menutup akunnya.' : 'Penerima menghapus akunnya.', u.role);
        this.notify(u.role === 'donor' ? c.receiverId : c.donorId, 'Pengajuan "' + c.snapshot.name + '" dibatalkan karena akun ' + (u.role === 'donor' ? 'penyedia' : 'penerima') + ' ditutup.', 'warn');
      });
      this.db.donations.filter(d => d.donorId === userId).forEach(d => { d.deleted = true; });
      this.db.notifications = this.db.notifications.filter(n => n.userId !== userId);
      this.db.tickets = this.db.tickets.filter(t => t.userId !== userId);
      delete this.db.history[userId];
      Object.assign(u, { name: 'Akun dihapus', email: 'dihapus-' + u.id + '@hapus.local', org: 'Akun dihapus', wa: '', address: '', photo: '', idNumber: '', idKey: '', institution: '', idExpiry: '',
        verification: 'deleted', deleted: true, suspendedUntil: null, suspendNote: '', deletedAt: this.clock() });
      this.audit('system', 'Sebuah akun ' + (u.role === 'donor' ? 'penyedia' : 'penerima') + ' dihapus oleh pemiliknya.');
    });
  }
  lastAction(donorId) { return this.stackFor(donorId).peek(); }
  undo(donorId) {
    return this.tx(() => {
      this.requireRole(donorId, 'donor');
      const stack = this.stackFor(donorId), act = stack.pop();
      if (!act) fail('Belum ada perubahan yang bisa dibatalkan.');
      const d = this.donation(act.donationId);
      if (act.type === 'add') {
        if (this.approvedQty(d.id) > 0) fail('Tidak bisa dibatalkan: sudah ada klaim yang disetujui untuk paket ini.');
        this.db.claims.filter(c => c.donationId === d.id && c.status === 'pending').forEach(c => {
          c.status = 'rejected'; c.rejectReason = 'Paket ditarik oleh penyedia.'; c.decidedAt = this.clock();
          this.notify(c.receiverId, 'Pengajuan "' + d.name + '" ditolak: paket ditarik oleh penyedia.', 'warn');
        });
        d.deleted = true;
      } else if (act.type === 'delete') {
        d.deleted = false;
        act.affected.forEach(cid => { const c = this.claim(cid); c.status = 'pending'; c.rejectReason = ''; c.decidedAt = null; c.cancelledBy = ''; c.cancelledAt = null; this.notify(c.receiverId, 'Pengajuan "' + d.name + '" aktif kembali dan menunggu keputusan.'); });
      } else {
        /* porsi yang disetujui setelah perubahan tidak boleh "hidup kembali" */
        const approved = this.approvedQty(d.id);
        if (act.before.total < approved) fail('Tidak bisa dibatalkan: porsi yang sudah disetujui melebihi jumlah sebelumnya.');
        Object.assign(d, act.before, { remaining: act.before.total - approved });
      }
      this.db.history[donorId] = stack.toJSON();
      return act.label;
    });
  }

  /* ----- klaim ----- */
  submitClaim(receiverId, donationId, qty, opts = {}) {
    return this.tx(() => {
      const u = this.requireAllowed(receiverId, 'receiver');
      if (u.verification !== 'verified') fail('Akun Anda belum diverifikasi admin, jadi belum bisa mengajukan klaim. Anda tetap bisa melihat etalase.');
      const kind = this.kindOf(u), indiv = isIndividualKind(kind);
      if (this.lockingClaims(receiverId).length) fail('Unggah foto distribusi untuk makanan sebelumnya terlebih dahulu, ya. Setelah itu klaim baru terbuka lagi.');
      const d = this.donation(donationId); if (!d || !this.isActive(d)) fail('Paket ini sudah habis atau jam ambilnya berakhir.');
      if (indiv && this.db.claims.some(c => c.receiverId === receiverId && ['pending', 'approved', 'picked'].includes(c.status))) fail('Anda masih punya satu pengajuan atau penjemputan yang berjalan. Selesaikan dulu sebelum mengajukan lagi.');
      qty = intIn(qty, 1, indiv ? Math.min(d.remaining, MAX_INDIV) : d.remaining, 'Jumlah porsi');
      if (!opts.ack) fail('Centang persetujuan bahwa Anda paham ini makanan sisa yang layak konsumsi sebelum jam batasnya.');
      if (!indiv && d.remaining <= SMALL_CONFIRM && !opts.confirmSmall) fail('Sisa porsi hanya ' + d.remaining + '. Centang konfirmasi bahwa Anda tetap ingin mengambilnya.');
      if (this.db.claims.some(c => c.receiverId === receiverId && c.donationId === donationId && c.status === 'pending')) fail('Anda sudah punya pengajuan yang menunggu untuk paket ini.');
      const c = { id: this.nextId('c'), donationId, donorId: d.donorId, receiverId, qty, status: 'pending', createdAt: this.clock(), decidedAt: null,
        rejectReason: '', cancelledBy: '', cancelledAt: null, noShow: false, pin: '', pinVerifiedAt: null, pickedAt: null, doneAt: null, photo1: '', photo2: '',
        photo1Hash: '', photo2Hash: '', remindedAt: null, escalatedAt: null, ratingByReceiver: null, ratingByDonor: null, receiverKind: kind, reason: clean(opts.reason, 120), snapshot: snapOf(d) };
      this.db.claims.push(c);
      this.notify(d.donorId, this.who(receiverId) + ' (' + KINDS[kind].label + ') mengajukan ' + qty + ' porsi "' + d.name + '". Mohon diputuskan dalam 30 menit.');
      return c;
    });
  }
  takeFromQueue(donorId, claimId) {
    this.requireRole(donorId, 'donor');
    const c = this.claim(claimId); if (!c || c.donorId !== donorId || c.status !== 'pending') fail('Pengajuan ini sudah diproses.');
    const q = this.queueFor(c.donationId);
    if (q.peek().id !== claimId) fail('Proses pengajuan yang masuk lebih dulu agar adil bagi semua pemohon.');
    return q.dequeue() && c;
  }
  newPin(donorId) {
    const used = new Set(this.db.claims.filter(c => c.donorId === donorId && c.status === 'approved').map(c => c.pin));
    let pin; do { pin = String(Math.floor(1000 + Math.random() * 9000)); } while (used.has(pin));
    return pin;
  }
  acceptClaim(donorId, claimId) {
    return this.tx(() => {
      this.requireAllowed(donorId, 'donor');
      const c = this.takeFromQueue(donorId, claimId);
      const d = this.donation(c.donationId);
      if (d.deleted || this.isClosed(d)) fail('Jam ambil paket sudah berakhir.');
      if (d.safetyHold) fail('Paket ini sedang ditinjau pengelola karena ada laporan keamanan pangan.');
      if (c.qty > d.remaining) fail('Sisa porsi hanya ' + d.remaining + '. Tolak pengajuan ini agar pemohon dapat mengajukan ulang.');
      d.remaining -= c.qty;
      Object.assign(c, { status: 'approved', decidedAt: this.clock(), pin: this.newPin(donorId), snapshot: snapOf(d) });
      this.notify(c.receiverId, 'Disetujui: ' + c.qty + ' porsi "' + d.name + '". PIN jemput Anda ' + c.pin + '. Jam ambil ' + hhmm(d.pickupStart) + '–' + hhmm(d.pickupEnd) + ' WIB.', 'good');
      this.audit(donorId, this.who(donorId) + ' menyetujui ' + c.qty + ' porsi untuk ' + this.who(c.receiverId) + '.');
      if (d.remaining === 0) this.queueFor(d.id).toArray().forEach(o => {
        Object.assign(o, { status: 'rejected', decidedAt: this.clock(), rejectReason: 'Porsi sudah habis diambil pemohon yang mengajukan lebih dulu.' });
        this.notify(o.receiverId, 'Pengajuan "' + d.name + '" ditolak: porsi sudah habis.', 'warn');
      });
      return c;
    });
  }
  rejectClaim(donorId, claimId, reason) {
    this.tx(() => {
      reason = clean(reason); if (reason.length < 3) fail('Tuliskan alasan penolakan agar pemohon paham.');
      const c = this.takeFromQueue(donorId, claimId);
      Object.assign(c, { status: 'rejected', decidedAt: this.clock(), rejectReason: reason });
      this.notify(c.receiverId, 'Pengajuan "' + c.snapshot.name + '" ditolak: ' + reason, 'warn');
      this.audit(donorId, this.who(donorId) + ' menolak pengajuan ' + this.who(c.receiverId) + '.');
    });
  }
  cancelByReceiver(receiverId, claimId, reason) {
    this.tx(() => {
      this.requireRole(receiverId, 'receiver');
      const c = this.claim(claimId); if (!c || c.receiverId !== receiverId) fail('Pengajuan tidak ditemukan.');
      const raw = clean(reason, 200), why = raw || 'Dibatalkan oleh penerima.';
      if (c.status === 'pending') {
        this.finish(c, 'cancelled', why, 'receiver');
        this.notify(c.donorId, this.who(receiverId) + ' membatalkan pengajuan "' + c.snapshot.name + '".');
      } else if (c.status === 'approved') {
        if (c.pinVerifiedAt) fail('PIN sudah dicocokkan penyedia, jadi tidak bisa dibatalkan. Lanjutkan dengan mengunggah Foto 1.');
        if (raw.length < 3) fail('Tuliskan alasan pembatalan agar penyedia paham.');
        this.releaseApproved(c, 'receiver', why, false);
        this.notify(c.donorId, this.who(receiverId) + ' membatalkan penjemputan ' + c.qty + ' porsi "' + c.snapshot.name + '": ' + why + ' Porsi tersedia kembali.', 'warn');
      } else fail('Pengajuan ini sudah tidak bisa dibatalkan.');
      this.audit(receiverId, this.who(receiverId) + ' membatalkan klaim "' + c.snapshot.name + '".');
    });
  }
  cancelByDonor(donorId, claimId, reason, noShow = false) {
    this.tx(() => {
      this.requireRole(donorId, 'donor');
      const c = this.claim(claimId); if (!c || c.donorId !== donorId || c.status !== 'approved') fail('Hanya penjemputan yang sudah disetujui dan belum berjalan yang bisa dibatalkan.');
      if (c.pinVerifiedAt) fail('PIN sudah Anda cocokkan, jadi penjemputan ini tidak bisa dibatalkan.');
      reason = clean(reason, 200); if (reason.length < 3) fail('Tuliskan alasan pembatalan.');
      this.releaseApproved(c, 'donor', reason, !!noShow);
      this.notify(c.receiverId, 'Penjemputan "' + c.snapshot.name + '" dibatalkan penyedia: ' + reason, 'warn');
      this.audit(donorId, this.who(donorId) + ' membatalkan penjemputan ' + this.who(c.receiverId) + (noShow ? ' (penerima tidak datang).' : '.'));
    });
  }
  verifyPin(donorId, claimId, pin) {
    this.tx(() => {
      this.requireRole(donorId, 'donor');
      const c = this.claim(claimId); if (!c || c.donorId !== donorId || c.status !== 'approved') fail('Transaksi tidak menunggu penjemputan.');
      if (String(pin).trim() !== c.pin) fail('PIN tidak cocok. Minta penerima menunjukkan PIN-nya sekali lagi.');
      c.pinVerifiedAt = this.clock();
      this.notify(c.receiverId, this.needsDistribution(c) ? 'PIN cocok. Silakan unggah Foto 1 (serah terima di resto).' : 'PIN cocok. Unggah satu foto makanan yang Anda terima.', 'good');
    });
  }
  /* satu foto tidak boleh dipakai lagi pada foto bukti lain */
  proofHash(photo) {
    if (!photo) fail('Pilih foto.');
    const h = hashStr(photo);
    if (this.db.claims.some(x => x.photo1Hash === h || x.photo2Hash === h)) fail('Foto ini sudah pernah dipakai sebagai bukti. Ambil foto baru untuk tahap ini.');
    return h;
  }
  uploadHandover(receiverId, claimId, photo) {
    this.tx(() => {
      this.requireRole(receiverId, 'receiver');
      const c = this.claim(claimId); if (!c || c.receiverId !== receiverId || c.status !== 'approved') fail('Transaksi tidak menunggu penjemputan.');
      if (!c.pinVerifiedAt) fail('Tunjukkan PIN ke penyedia dulu. Foto 1 terbuka setelah penyedia mencocokkannya.');
      const h = this.proofHash(photo);
      Object.assign(c, { status: 'picked', photo1: photo, photo1Hash: h, pickedAt: this.clock() });
      if (!this.needsDistribution(c)) {
        c.status = 'done'; c.doneAt = this.clock();
        this.notify(c.donorId, 'Tersalurkan: "' + c.snapshot.name + '" sudah diterima ' + this.who(c.receiverId) + '. Foto serah terima masuk.', 'good');
      } else this.notify(c.donorId, 'Foto serah terima untuk "' + c.snapshot.name + '" sudah diunggah.');
      this.audit(receiverId, this.who(receiverId) + ' mengunggah Foto 1 untuk "' + c.snapshot.name + '".');
    });
  }
  uploadDistribution(receiverId, claimId, photo) {
    this.tx(() => {
      this.requireRole(receiverId, 'receiver');
      const c = this.claim(claimId); if (!c || c.receiverId !== receiverId || c.status !== 'picked') fail('Transaksi tidak menunggu bukti distribusi.');
      const h = this.proofHash(photo);
      Object.assign(c, { status: 'done', photo2: photo, photo2Hash: h, doneAt: this.clock() });
      this.notify(c.donorId, 'Tersalurkan sempurna: "' + c.snapshot.name + '". Kedua foto bukti sudah masuk.', 'good');
      this.audit(receiverId, this.who(receiverId) + ' menyelesaikan distribusi "' + c.snapshot.name + '".');
    });
  }
  rate(userId, claimId, stars, note) {
    this.tx(() => {
      const u = this.user(userId), c = this.claim(claimId);
      if (!u || !c || c.status !== 'done') fail('Penilaian hanya bisa diberikan setelah transaksi tersalurkan.');
      const key = u.role === 'receiver' && c.receiverId === userId ? 'ratingByReceiver' : u.role === 'donor' && c.donorId === userId ? 'ratingByDonor' : '';
      if (!key) fail('Anda tidak terlibat dalam transaksi ini.');
      if (c[key]) fail('Anda sudah memberi penilaian untuk transaksi ini.');
      const s = intIn(stars, 1, 5, 'Bintang');
      c[key] = { stars: s, note: clean(note, 200), at: this.clock() };
      this.notify(key === 'ratingByReceiver' ? c.donorId : c.receiverId, this.who(userId) + ' memberi penilaian ' + s + ' bintang untuk "' + c.snapshot.name + '".');
    });
  }

  /* ----- tambahan waktu ----- */
  extendResponse(donorId, claimId) {
    this.tx(() => {
      this.requireAllowed(donorId, 'donor');
      const c = this.claim(claimId); if (!c || c.donorId !== donorId || c.status !== 'pending') fail('Pengajuan ini sudah tidak menunggu keputusan.');
      const head = this.queueFor(c.donationId).peek(); if (!head || head.id !== c.id) fail('Perpanjangan hanya untuk pengajuan yang sedang giliran.');
      if (c.extendedMs) fail('Waktu respons pengajuan ini sudah pernah diperpanjang.');
      c.extendedMs = EXTEND_RESPONSE_MS;
      this.notify(c.receiverId, 'Penyedia meminta tambahan ' + (EXTEND_RESPONSE_MS / MIN) + ' menit untuk memutuskan pengajuan "' + c.snapshot.name + '".');
    });
  }
  extendArrival(receiverId, claimId) {
    this.tx(() => {
      this.requireRole(receiverId, 'receiver');
      const c = this.claim(claimId); if (!c || c.receiverId !== receiverId || c.status !== 'approved' || c.pinVerifiedAt) fail('Klaim ini tidak menunggu kedatangan Anda.');
      if (c.arriveExtraMs) fail('Tambahan waktu sudah pernah dipakai untuk klaim ini.');
      const d = this.donation(c.donationId), now = this.clock();
      if (now >= this.arrivalDeadline(c)) fail('Batas tiba sudah lewat.');
      if (d && d.pickupEnd && this.arrivalDeadline(c) >= d.pickupEnd) fail('Jam ambil tinggal sampai batas akhirnya, jadi tidak bisa diperpanjang.');
      c.arriveExtraMs = EXTEND_ARRIVE_MS; c.arriveWarnedAt = null;
      this.notify(c.donorId, this.who(receiverId) + ' sedang dalam perjalanan dan meminta tambahan ' + (EXTEND_ARRIVE_MS / MIN) + ' menit untuk menjemput "' + c.snapshot.name + '".');
      this.audit(receiverId, this.who(receiverId) + ' meminta tambahan waktu tiba untuk "' + c.snapshot.name + '".');
    });
  }

  /* ----- keamanan pangan: laporan dari penerima ----- */
  reportFood(receiverId, claimId, reason) {
    this.tx(() => {
      this.requireRole(receiverId, 'receiver');
      const c = this.claim(claimId); if (!c || c.receiverId !== receiverId) fail('Transaksi tidak ditemukan.');
      if (!(c.status === 'picked' || c.status === 'done' || (c.status === 'approved' && c.pinVerifiedAt))) fail('Laporan makanan bisa dikirim setelah PIN dicocokkan dan makanan Anda terima.');
      reason = clean(reason, 300); if (reason.length < 8) fail('Jelaskan masalahnya (minimal 8 huruf), misalnya berbau asam atau kemasan bocor.');
      if (this.db.reports.some(r => r.kind === 'food' && r.claimId === claimId && r.status === 'open')) fail('Laporan untuk transaksi ini sedang ditinjau.');
      this.db.reports.push({ id: this.nextId('r'), kind: 'food', claimId, donorId: c.donorId, reporterId: receiverId, donationId: c.donationId, reason, status: 'open', resolution: '', valid: false, createdAt: this.clock() });
      const d = this.donation(c.donationId);
      if (d) { d.safetyHold = true; }
      this.notify(c.donorId, 'Ada laporan keamanan pangan untuk "' + c.snapshot.name + '". Paket ditahan sementara sampai pengelola selesai meninjau.', 'warn');
      this.notify('admin', 'Laporan keamanan pangan baru untuk "' + c.snapshot.name + '" dari ' + this.who(receiverId) + '.', 'warn');
      this.db.claims.filter(x => x.donationId === c.donationId && x.id !== c.id && x.status === 'approved' && !x.pinVerifiedAt).forEach(x =>
        this.notify(x.receiverId, 'Paket "' + x.snapshot.name + '" sedang ditinjau karena ada laporan keamanan pangan. Tunda berangkat sampai ada kabar dari kami.', 'warn'));
      this.audit(receiverId, this.who(receiverId) + ' melaporkan makanan bermasalah pada "' + c.snapshot.name + '".');
    });
  }
  resolveFoodReport(adminId, r, action) {
    const c = this.claim(r.claimId), d = this.donation(r.donationId), name = c.snapshot.name;
    if (action === 'valid') {
      r.valid = true; r.resolution = 'Laporan terbukti, paket ditarik';
      if (d) { d.remaining = 0; d.safetyHold = true; }
      this.db.claims.filter(x => x.donationId === r.donationId && x.status === 'approved' && !x.pinVerifiedAt).forEach(x => {
        this.finish(x, 'cancelled', 'Paket ditarik karena laporan keamanan pangan.', 'admin');
        this.notify(x.receiverId, 'Klaim "' + x.snapshot.name + '" dibatalkan: paket ditarik karena laporan keamanan pangan. Ini bukan kesalahan Anda.', 'warn');
      });
      if (d) d.total = this.approvedQty(d.id);
      this.notify(r.donorId, 'Laporan keamanan pangan untuk "' + name + '" terbukti. Paket ditarik dan dicatat pada akun Anda.', 'warn');
      if (this.foodStrikes(r.donorId) >= FOOD_STRIKE_LIMIT) {
        const u = this.user(r.donorId);
        if (u && !this.isSuspended(u)) {
          u.suspendedUntil = this.clock() + SUSPEND_DAYS * DAY; u.suspendNote = 'Ditangguhkan karena ' + FOOD_STRIKE_LIMIT + ' laporan keamanan pangan terbukti.';
          this.notify(r.donorId, 'Akun ditangguhkan ' + SUSPEND_DAYS + ' hari karena laporan keamanan pangan terbukti berulang.', 'warn');
        }
      }
    } else {
      r.resolution = 'Laporan ditinjau, paket tidak bermasalah';
      if (d && !this.db.reports.some(x => x !== r && x.kind === 'food' && x.donationId === r.donationId && x.status === 'open')) d.safetyHold = false;
      this.notify(r.donorId, 'Peninjauan laporan "' + name + '" selesai: tidak ditemukan masalah. Paket tayang kembali.', 'good');
    }
    this.notify(r.reporterId, 'Laporan Anda untuk "' + name + '" sudah ditinjau: ' + r.resolution + '. Terima kasih sudah peduli.');
  }

  /* ----- laporan & audit ----- */
  /* tautan rute: Google Maps tanpa kunci API (skema URL resmi) dan OpenStreetMap sebagai alternatif */
  mapsUrl(dest, waypoints = [], mode = 'driving') {
    const f = p => p.lat.toFixed(6) + ',' + p.lng.toFixed(6);
    return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(f(dest)) + (waypoints.length ? '&waypoints=' + encodeURIComponent(waypoints.slice(0, 8).map(f).join('|')) : '') + '&travelmode=' + mode;
  }
  osmUrl(dest, from) {
    const f = p => p.lat.toFixed(6) + ',' + p.lng.toFixed(6);
    return 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_bike&route=' + encodeURIComponent((from ? f(from) : '') + ';' + f(dest));
  }
  reportAnomaly(donorId, claimId, reason) {
    this.tx(() => {
      this.requireRole(donorId, 'donor');
      const c = this.claim(claimId); if (!c || c.donorId !== donorId || !c.photo1) fail('Belum ada foto yang bisa dilaporkan.');
      reason = clean(reason, 300); if (reason.length < 5) fail('Jelaskan kejanggalannya.');
      if (this.db.reports.some(r => r.kind !== 'food' && r.claimId === claimId && r.status === 'open')) fail('Laporan untuk transaksi ini sedang ditinjau.');
      this.db.reports.push({ id: this.nextId('r'), kind: 'foto', claimId, donorId, reason, status: 'open', resolution: '', createdAt: this.clock() });
      this.notify('admin', 'Laporan kejanggalan baru untuk "' + c.snapshot.name + '".', 'warn');
      this.audit(donorId, this.who(donorId) + ' melaporkan kejanggalan foto pada "' + c.snapshot.name + '".');
    });
  }
  resolveReport(adminId, reportId, action) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const r = this.db.reports.find(x => x.id === reportId); if (!r || r.status !== 'open') fail('Laporan sudah ditangani.');
      const c = this.claim(r.claimId);
      if (r.kind === 'food') {
        if (!['valid', 'dismiss'].includes(action)) fail('Tindakan tidak dikenal.');
        this.resolveFoodReport(adminId, r, action); r.status = 'resolved';
        this.audit(adminId, 'Pengelola menutup laporan keamanan pangan "' + c.snapshot.name + '": ' + r.resolution + '.');
        return;
      }
      if (action === 'reupload') {
        if (c.status !== 'done') fail('Foto distribusi memang belum diunggah.');
        Object.assign(c, { status: 'picked', photo2: '', photo2Hash: '', doneAt: null, remindedAt: null, escalatedAt: null, pickedAt: this.clock() });
        r.resolution = 'Penerima diminta mengunggah ulang foto distribusi';
        this.notify(c.receiverId, 'Pengelola meminta Anda mengunggah ulang foto distribusi "' + c.snapshot.name + '".', 'warn');
      } else r.resolution = 'Foto dinyatakan sesuai';
      r.status = 'resolved';
      this.notify(r.donorId, 'Laporan Anda untuk "' + c.snapshot.name + '" selesai: ' + r.resolution + '.');
      this.audit(adminId, 'Pengelola menutup laporan "' + c.snapshot.name + '": ' + r.resolution + '.');
    });
  }
  remindReceiver(adminId, claimId) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const c = this.claim(claimId); if (!c || c.status !== 'picked') fail('Transaksi ini tidak menunggu Foto 2.');
      this.notify(c.receiverId, 'Pengelola mengingatkan: mohon unggah Foto 2 (distribusi) untuk "' + c.snapshot.name + '".', 'warn');
      this.audit(adminId, 'Pengelola mengingatkan ' + this.who(c.receiverId) + ' untuk mengunggah Foto 2.');
    });
  }
  adminCancel(adminId, claimId, reason) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const c = this.claim(claimId); if (!c || !['pending', 'approved'].includes(c.status)) fail('Hanya transaksi yang menunggu atau disetujui yang bisa dibatalkan.');
      reason = clean(reason, 200) || 'Dibatalkan oleh pengelola.';
      if (c.status === 'approved') this.releaseApproved(c, 'admin', reason, false); else this.finish(c, 'cancelled', reason, 'admin');
      [c.receiverId, c.donorId].forEach(id => this.notify(id, 'Transaksi "' + c.snapshot.name + '" dibatalkan pengelola: ' + reason, 'warn'));
      this.audit(adminId, 'Pengelola membatalkan transaksi "' + c.snapshot.name + '": ' + reason);
    });
  }

  /* ----- wilayah kota ----- */
  saveDistrict(adminId, data) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const name = clean(data.name, 50); if (name.length < 3) fail('Isi nama titik/kecamatan.');
      if (!WILAYAH.includes(data.wilayah)) fail('Pilih wilayah.');
      const lat = Number(data.lat), lng = Number(data.lng);
      if (!inCity(lat, lng)) fail('Koordinat harus berada di sekitar Kota Surabaya.');
      const existing = this.db.districts.find(d => d.name.toLowerCase() === name.toLowerCase());
      if (data.isNew) {
        if (existing) fail('Titik dengan nama ini sudah ada.');
        const km = Number(data.km);
        if (!this.district(data.connectTo) || !(km > 0 && km <= 60)) fail('Hubungkan titik baru ke satu titik lain beserta jaraknya.');
        this.db.districts.push({ name, wilayah: data.wilayah, lat, lng });
        this.db.edges.push({ a: name, b: data.connectTo, km });
      } else {
        if (!existing) fail('Titik tidak ditemukan.');
        Object.assign(existing, { wilayah: data.wilayah, lat, lng });
      }
      this.audit(adminId, 'Pengelola menyimpan titik wilayah ' + name + '.');
    });
  }
  saveEdge(adminId, a, b, km) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      km = Number(km);
      if (!this.district(a) || !this.district(b) || a === b) fail('Pilih dua titik yang berbeda.');
      if (!(km > 0 && km <= 60)) fail('Jarak harus 0,1–60 km.');
      const e = this.db.edges.find(x => (x.a === a && x.b === b) || (x.a === b && x.b === a));
      if (e) e.km = km; else this.db.edges.push({ a, b, km });
      this.audit(adminId, 'Pengelola menyimpan jalur ' + a + ' – ' + b + ' (' + km + ' km).');
    });
  }
  removeEdge(adminId, a, b) {
    this.tx(() => {
      this.requireRole(adminId, 'admin');
      const rest = this.db.edges.filter(x => !((x.a === a && x.b === b) || (x.a === b && x.b === a)));
      const g = new SurabayaRouteGraph(this.db.districts, rest);
      if (g.dijkstra(a, b).distance === Infinity) fail('Jalur ini satu-satunya penghubung. Tambahkan jalur lain sebelum menghapusnya.');
      this.db.edges = rest;
      this.audit(adminId, 'Pengelola menghapus jalur ' + a + ' – ' + b + '.');
    });
  }

  /* ----- lokasi & rute jemput ----- */
  /* titik peta: koordinat penyedia bila titik ambil = kecamatannya, jika tidak pusat kecamatan.
     exact=false dipakai di peta publik: dibulatkan ±100 m, titik tepat hanya untuk penerima yang disetujui */
  pointFor(donorId, districtName, exact = true) {
    const u = this.user(donorId), d = this.district(districtName);
    const p = u && u.district === districtName ? { lat: u.lat, lng: u.lng } : { lat: d.lat, lng: d.lng };
    return exact ? p : { lat: Math.round(p.lat * 1000) / 1000, lng: Math.round(p.lng * 1000) / 1000 };
  }
  pickupPlace(donorId, districtName) {
    const u = this.user(donorId);
    return u && u.district === districtName && u.address ? u.address : 'Titik di Kecamatan ' + districtName + ' (lihat patokan dari penyedia)';
  }
  pickupRoute(receiverId) {
    const me = this.user(receiverId), now = this.clock();
    const open = this.db.claims.filter(c => c.receiverId === receiverId && c.status === 'approved');
    /* posisi awal: resto terakhir yang selesai dijemput dalam 3 jam, jika tidak ada: lokasi penerima */
    const recent = this.db.claims.filter(c => c.receiverId === receiverId && c.pickedAt && now - c.pickedAt < 3 * HOUR).sort((a, b) => b.pickedAt - a.pickedAt);
    const last = open.length && recent.length ? recent[0] : null;
    const start = last ? last.snapshot.district : me.district;
    const stops = new Map();
    open.forEach(c => {
      const key = c.donorId + '|' + c.snapshot.district;
      if (!stops.has(key)) stops.set(key, { donorId: c.donorId, district: c.snapshot.district, claims: [] });
      stops.get(key).claims.push(c);
    });
    return { start, startIsHome: !last, startDonorId: last ? last.donorId : null, done: open.length ? recent.slice().reverse() : [], stops: this.graph.nearestFirstRoute(start, [...stops.values()]) };
  }

  /* ----- rekap kota & CSV ----- */
  decisionStats() {
    const out = Object.keys(KINDS).map(k => ({ kind: k, label: KINDS[k].label, asked: 0, approved: 0, rejected: 0 }));
    this.db.claims.forEach(c => { const r = out.find(o => o.kind === this.claimKind(c)); if (!r) return; r.asked++; if (c.pin) r.approved++; else if (c.status === 'rejected') r.rejected++; });
    return out;
  }
  savedClaims() { return this.db.claims.filter(c => c.status === 'picked' || c.status === 'done'); }
  cityRecap() {
    const items = this.savedClaims().map(c => ({ id: c.id, name: c.snapshot.name, dishType: c.snapshot.dishType, storage: c.snapshot.storage, district: c.snapshot.district, qty: c.qty }));
    const food = this.foodTree(items, i => i.qty), area = this.districtTree(items, i => i.qty);
    return {
      total: countPortionsRecursive(food.root),
      food: food.root.children.map(n => ({ label: n.label, portions: countPortionsRecursive(n), sub: n.children.map(s => ({ label: s.label, portions: countPortionsRecursive(s) })).filter(s => s.portions) })),
      area: area.root.children.flatMap(w => w.children.map(k => ({ wilayah: w.label, label: k.label, portions: countPortionsRecursive(k) }))).filter(k => k.portions).sort((a, b) => b.portions - a.portions)
    };
  }
}

function toCsv(rows) {
  const cell = v => {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;           // cegah rumus berbahaya di spreadsheet
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
}
/* =====================================================================
 * SINKRONISASI MULTI-USER REAL-TIME KE SUPABASE
 * ===================================================================== */
const _origLoad = WaregRekService.prototype.load;
const _origSave = WaregRekService.prototype.save;

WaregRekService.prototype.save = function () {
  _origSave.call(this);
  if (db && this.db) {
    const rows = TABLES.map(t => ({
      table_name: t,
      data: this.db[t],
      updated_at: new Date().toISOString()
    }));
    rows.push({
      table_name: 'meta',
      data: { version: this.db.version, seq: this.db.seq },
      updated_at: new Date().toISOString()
    });
    db.from('wareg_store').upsert(rows).then(({ error }) => {
      if (error) console.error('Gagal sinkron ke Supabase:', error.message);
      else console.log('Data multi-user tersimpan ke Supabase.');
    });
  }
};

async function muatDataDariSupabase() {
  if (!db) return;
  const { data, error } = await db.from('wareg_store').select('table_name, data');
  if (error) {
    console.error('Gagal memuat data cloud:', error.message);
    return;
  }
  if (data && data.length > 0) {
    data.forEach(row => {
      if (row.table_name === 'meta') {
        localStorage.setItem(PREFIX + 'meta', JSON.stringify(row.data));
      } else {
        localStorage.setItem(PREFIX + row.table_name, JSON.stringify(row.data));
      }
    });
    console.log('Data multi-user berhasil disinkronkan dari Supabase!');
    if (window.app && typeof window.app.refresh === 'function') window.app.refresh();
  } else {
    console.log('Database cloud masih kosong, mengunggah data awal...');
    const seed = buildSeed(Date.now());
    const rows = TABLES.map(t => ({ table_name: t, data: seed[t], updated_at: new Date().toISOString() }));
    rows.push({ table_name: 'meta', data: { version: seed.version, seq: seed.seq }, updated_at: new Date().toISOString() });
    await db.from('wareg_store').upsert(rows);
  }
}
muatDataDariSupabase();

const api = { TreeNode, CategoryTree, countPortionsRecursive, filterByBranchRecursive, DonationLinkedList, ClaimQueue, ActionHistoryStack,
  SurabayaRouteGraph, WaregRekService, AppError, toCsv, normalizeWa, illustration, buildSeed, hhmm, atTime, hashStr,
  DISH_TYPES, STORAGES, WILAYAH, ALLERGENS, HALAL, ORG_TYPES, KINDS, TICKET_SUBJECTS, NOSHOW_LIMIT, SUSPEND_DAYS, SAFETY_CHECKS, SAFETY_KEYS, maxShelfHours, ARRIVE_MS, EXTEND_ARRIVE_MS, EXTEND_RESPONSE_MS, FOOD_STRIKE_LIMIT, kindOfType, isIndividualKind, normalizeId, MAX_INDIV, SMALL_NOTICE, SMALL_CONFIRM, STATUS, BY, PHOTO, HOUR, MIN, RESPONSE_MS, REMIND_MS, ESCALATE_MS, PREFIX };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FRS = api;
})(this);