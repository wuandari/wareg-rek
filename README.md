# 🍲 Wareg Rek — Platform Distribusi Surplus Makanan Kota Surabaya
**Wareg Rek** adalah aplikasi web berbasis komunitas untuk menyelamatkan dan mendistribusikan surplus makanan layak konsumsi dari pelaku usaha kuliner (toko roti, kafe, katering, restoran) kepada masyarakat serta lembaga sosial (panti asuhan, rumah singgah, komunitas relawan, mahasiswa) di wilayah **Kota Surabaya**.
Proyek ini dikembangkan sebagai Tugas Proyek Akhir Mata Kuliah **Struktur Data** — Program Studi **S1 Pendidikan Teknologi Informasi, Fakultas Teknik, Universitas Negeri Surabaya**.

## 📌 Latar Belakang Masalah, Tujuan, dan Solusi

### 1. Latar Belakang Masalah
Di kawasan perkotaan seperti Surabaya, pelaku usaha jasa boga kerap menghasilkan makanan berlebih (*surplus food*) yang masih sangat layak konsumsi menjelang jam tutup operasional. Di sisi lain, banyak lembaga kesejahteraan sosial dan kelompok masyarakat rentan membutuhkan pasokan pangan harian yang layak dan terjadwal. Kesenjangan informasi waktu nyata, ketidakadilan urutan pengambilan saat permintaan melebihi stok, serta lemahnya pengawasan keamanan pangan sering menyebabkan surplus makanan terbuang percuma.

### 2. Tujuan Proyek
* Membangun platform web multi-peran yang menjembatani mitra penyedia surplus makanan dengan penerima manfaat di Kota Surabaya secara cepat dan transparan.
* Mengintegrasikan **6 struktur data klasik** (`Tree`, `Rekursif`, `Linked List`, `Queue`, `Stack`, dan `Graph`) dalam satu mesin logika terpadu yang tersinkronisasi dengan basis data *cloud* waktu nyata (*real-time*).
* Menerapkan protokol keamanan pangan dan akuntabilitas penyaluran melalui batas waktu layak konsumsi, verifikasi kode PIN 4 digit, dan audit bukti foto dua tahap.

### 3. Solusi yang Ditawarkan
* **Radar Kota Interaktif:** Peta digital Kota Surabaya (Leaflet.js) yang menampilkan titik lokasi mitra penyedia dan ketersediaan porsi secara *real-time* melalui sinkronisasi **Supabase PostgreSQL**.
* **Antrean Klaim Adil (FIFO) & Rekomendasi Rute:** Pengajuan porsi diproses berdasarkan urutan waktu pengajuan, dilengkapi perhitungan rute penjemputan terpendek antarkecamatan menggunakan algoritma **Dijkstra**.
* **Audit Keamanan Pangan & Bukti Distribusi:** Setiap paket memuat jam masak, suhu penyimpanan, dan informasi alergen. Serah terima dikunci dengan **PIN 4 digit**, serta mewajibkan **Foto 1** (serah terima di lokasi) dan **Foto 2** (bukti distribusi kepada penerima akhir untuk akun lembaga).

## 🌍 Kaitan dengan Sustainable Development Goals (SDGs)
* **SDG 2 — Tanpa Kelaparan (*Zero Hunger*):** Memastikan akses terhadap pangan yang aman, bergizi, dan layak konsumsi bagi masyarakat rentan, mahasiswa, serta penghuni panti asuhan dan rumah singgah melalui penyelamatan surplus makanan siap santap.
* **SDG 10 — Berkurangnya Kesenjangan (*Reduced Inequalities*):** Mempersempit kesenjangan distribusi sumber daya pangan perkotaan dengan menyalurkan kelebihan produksi dari sektor usaha kuliner secara merata ke berbagai kecamatan di Kota Surabaya.

## 🧠 Arsitektur & Penjelasan 6 Struktur Data Wajib
Seluruh logika inti aplikasi diimplementasikan secara mandiri pada berkas [`src/logic.js`](src/logic.js):
| No | Struktur Data | Kelas / Fungsi Utama | Operasi yang Dibuat | Kompleksitas (Waktu / Ruang) | Alasan Pemilihan & Peran dalam Aplikasi | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| **1** | **Tree** | `TreeNode`, `CategoryTree` | `child()`, `insert()`, `ensure()`, `find()` | $O(N)$ / $O(H)$ | Menyusun taksonomi kategori makanan secara hierarkis (*Semua Pangan* $\rightarrow$ *Jenis Hidangan* $\rightarrow$ *Suhu Penyimpanan* $\rightarrow$ *Paket Item*). | 
| **2** | **Rekursif** | `countPortionsRecursive()` | Penelusuran cabang (*tree traversal*) | $O(N)$ / $O(H)$ | Menelusuri seluruh simpul anak pada pohon kategori secara berulang untuk menghitung akumulasi porsi tersedia maupun tersalurkan. | 
| **3** | **Linked List** | `DonationLinkedList` | `append()`, `findById()`, `update()`, `remove()`, `toArray()` | $O(1)$ sisip / $O(N)$ cari | Mengelola daftar paket surplus makanan yang dinamis (penambahan, pembaruan stok, dan penghapusan etalase) tanpa perlu realokasi ukuran blok memori. | 
| **4** | **Queue (FIFO)** | `ClaimQueue` | `enqueue()`, `dequeue()`, `peek()`, `size()` | $O(1)$ / $O(N)$ | Mengatur antrean pengajuan klaim porsi berdasarkan prinsip *First-In, First-Out* agar pembagian stok berjalan adil sesuai urutan waktu pengajuan. | 
| **5** | **Stack (LIFO)** | `ActionHistoryStack` | `push()`, `pop()`, `peek()`, `clear()` | $O(1)$ / $O(N)$ | Merekam riwayat aksi penyedia (tambah/edit/hapus paket) untuk fitur **Batalkan Perubahan Terakhir (*Undo*)** secara aman tanpa membatalkan porsi yang sudah diklaim. | 
| **6** | **Graph** | `SurabayaRouteGraph` | `addNode()`, `addEdge()`, `dijkstra(start, goal)` | $O(V^2)$ / $O(V + E)$ | Memodelkan 31 kecamatan di Kota Surabaya sebagai simpul ($V$) dan jarak kilometer sebagai bobot sisi ($E$) untuk menghitung rekomendasi rute penjemputan terdekat. | 

## 🚀 Cara Menjalankan Aplikasi
### Opsi A: Akses Langsung (Online via GitHub Pages)
Buka tautan publik berikut melalui peramban web (Chrome/Edge/Safari) di komputer maupun ponsel:
👉 [**https://wuandari.github.io/wareg-rek/**](https://wuandari.github.io/wareg-rek/)
### Opsi B: Menjalankan & Merakit Secara Lokal
1. **Kloning repositori ini:**
   ```
   git clone https://github.com/wuandari/wareg-rek.git
   cd wareg-rek   
   ```
2. **Jalankan pengujian unit otomatis (membutuhkan Node.js):**
   ```
   node test-logic.js   
   ```
3. **Rakit ulang berkas produksi dari folder `src/` (membutuhkan Python 3):**
   ```
   python build.py   
   ```
4. **Buka aplikasi:** Buka berkas `index.html` atau `wareg-rek.html` langsung di peramban web.
## 🔑 Akun Demo Bawaan (Login Tanpa Kata Sandi)
Sistem menggunakan autentikasi cepat berbasis pencocokan **Nama** dan **Alamat Gmail** terdaftar:
| Peran Pengguna | Nama | Alamat Email | Instansi / Wilayah | 
| ----- | ----- | ----- | ----- | 
| **Pengelola Kota (Admin)** | `Pengelola Kota` | `pengelola@wareg-rek.local` | Pusat Kendali Kota Surabaya | 
| **Mitra Penyedia (Donor)** | `Sari Wulandari` | `rotipagi.contoh@gmail.com` | Roti Pagi Sejahtera (Gubeng) | 
| **Mitra Penyedia (Donor)** | `Bagus Pratama` | `dapurarum.contoh@gmail.com` | Dapur Arum Katering (Wonokromo) | 
| **Penerima (Lembaga)** | `Ibu Rahmawati` | `cahayaharapan.contoh@gmail.com` | Panti Asuhan Cahaya Harapan (Sukolilo) | 
| **Penerima (Mahasiswa)** | `Rani Putri` | `ranimhs.contoh@gmail.com` | Universitas Contoh Surabaya (Mulyorejo) | 
## ✅ Bukti Pengujian Otomatis
Validasi fungsionalitas seluruh struktur data dan aturan keamanan pangan dijalankan melalui `node test-logic.js` dengan hasil **33 kelompok uji lulus (100%)**:
```
PS D:\MyProject\wareg-rek-sumber> node test-logic.js
ok kunci anti-penyalahgunaan
ok PIN, dua foto, foto duplikat ditolak
ok stok habis menolak antrean sisanya
ok undo tambah/edit/hapus
ok undo tidak menghidupkan porsi yang sudah diklaim
ok jam ambil, keamanan pangan, validasi
ok pembatalan mengembalikan porsi
ok penilaian
ok profil, alamat, dan titik peta publik
ok peran, admin, jejak
ok registrasi, login, persist
ok penyimpanan penuh dibatalkan utuh
ok CSV aman & rekap
...
33 kelompok uji lulus

```
## 👥 Tim Pengembang & Mata Kuliah
* **Program Studi:** S1 Pendidikan Teknologi Informasi — Fakultas Teknik, Universitas Negeri Surabaya
* **Mata Kuliah:** Struktur Data
* **Dosen Pengampu:** \[Bapak Muhammad Sonhaji Akbar, S.Pd., M.Kom\]
* **Anggota Kelompok:**
  1. \[Fitri Wulandari\] — \[25050974056\]
  2. \[Aulia Revalin\] — \[25050974046\]
  3. \[Vania Pusparani\] — \[25050974062\]
  4. \[Azidni Taftazani Amirullah Uchsan\] — \[25050974040\]
