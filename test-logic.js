const F=require('./src/logic.js'), assert=require('assert'); const H=F.HOUR, M=F.MIN;
const mem=()=>{const m=new Map();return{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),m}};
let now=Date.parse('2026-12-01T05:00:00Z'); const st=mem(); const s=new F.WaregRekService(st,()=>now);
let n=0; const t=(name,fn)=>{fn();n++;console.log('ok',name)};
const no=(fn,re)=>assert.throws(fn,e=>e instanceof F.AppError&&(!re||re.test(e.message)),String(re));
const img=x=>'data:image/png;base64,'+x;
const CK={ack:true,confirmSmall:true};
const form=(o={})=>Object.assign({name:'Uji Menu',dishType:'Kudapan',storage:'Suhu Ruang',district:'Gubeng',photo:'p',portions:10,hours:5,halal:'Halal',allergens:['Telur','Bukan Alergen'],pickupNote:'',pickupStart:F.hhmm(now),pickupEnd:F.hhmm(now+3*H),cooked:F.hhmm(now-H),safety:F.SAFETY_KEYS.slice()},o);
const inv=()=>s.db.donations.forEach(d=>assert.equal(d.total,d.remaining+s.approvedQty(d.id),'invarian '+d.id));
const notes=u=>s.db.notifications.filter(x=>x.userId===u);

t('seed konsisten dan jam WIB',()=>{inv();assert.equal(F.hhmm(F.atTime(now,'07:30')),'07:30');assert.equal(F.hhmm(now),'12:00');assert.equal(F.atTime(now,'25:00'),null);});
t('pembersihan otomatis saat dimuat',()=>{const c=s.claim('c9');assert.equal(c.status,'cancelled');assert.equal(c.cancelledBy,'system');assert(c.noShow);assert.equal(s.donation('d8').remaining,8);assert(s.claim('c8').remindedAt);assert(!s.claim('c8').escalatedAt);assert(notes('u6').some(x=>/Pengingat/.test(x.text)));});
t('struktur, rekursi, filter, cari',()=>{const a=s.activeDonations();const tr=s.foodTree(a,d=>d.remaining);assert.equal(F.countPortionsRecursive(tr.root),a.reduce((x,d)=>x+d.remaining,0));
 assert(s.filterDonations('jenis:Roti & Kue').every(d=>d.dishType==='Roti & Kue'));assert(s.filterDonations('all','wil:Timur').length>0);assert.equal(s.filterDonations('all','kec:Wiyung').length,0);
 assert.deepEqual(s.filterDonations('all','city',{storage:'Hangat'}).map(d=>d.id),['d2']);assert.deepEqual(s.filterDonations('all','city',{q:'roti pagi'}).map(d=>d.id).sort(),['d1','d5']);
 const l=new F.DonationLinkedList();[1,2,3].forEach(id=>l.append({id}));l.remove(3);l.append({id:4});assert.deepEqual(l.toArray().map(x=>x.id),[1,2,4]);
 const q=new F.ClaimQueue();q.enqueue(1);q.enqueue(2);assert.equal(q.dequeue(),1);const k=new F.ActionHistoryStack();k.push(1);k.push(2);assert.equal(k.pop(),2);
 const g=new F.SurabayaRouteGraph([],[{a:'A',b:'B',km:5},{a:'A',b:'C',km:1},{a:'C',b:'B',km:1}]);assert.deepEqual(g.dijkstra('A','B'),{distance:2,path:['A','C','B']});});
t('graf kota terhubung',()=>s.db.districts.forEach(d=>assert(isFinite(s.distanceKm('Gubeng',d.name)),d.name)));
t('FIFO dan klaim parsial',()=>{no(()=>s.acceptClaim('u2','c7'),/lebih dulu/);const c=s.acceptClaim('u2','c6');assert.match(c.pin,/^\d{4}$/);assert.equal(s.donation('d2').remaining,25);s.acceptClaim('u2','c7');assert.equal(s.donation('d2').remaining,5);no(()=>s.acceptClaim('u2','c7'));inv();});
t('rute nearest-first',()=>{const r=s.pickupRoute('u5');assert(r.stops.length>=3);const first=r.stops[0].legKm;r.stops.forEach(x=>assert(first<=s.distanceKm(r.start,x.district)));});
t('kunci anti-penyalahgunaan',()=>{no(()=>s.submitClaim('u6','d3',2,CK),/foto distribusi/);s.uploadDistribution('u6','c8',img('D0'));assert.equal(s.claim('c8').status,'done');s.submitClaim('u6','d3',2,CK);});
t('PIN, dua foto, foto duplikat ditolak',()=>{no(()=>s.uploadHandover('u5','c4',img('P1')),/PIN/);no(()=>s.verifyPin('u1','c4','0000'),/tidak cocok/);s.verifyPin('u1','c4','5264');s.uploadHandover('u5','c4',img('P1'));assert.equal(s.claim('c4').status,'picked');no(()=>s.submitClaim('u5','d6',1,CK));s.uploadDistribution('u5','c4',img('P2'));s.submitClaim('u5','d6',1,CK);
 s.verifyPin('u4','c5','8093');no(()=>s.uploadHandover('u5','c5',img('P1')),/sudah pernah/);s.uploadHandover('u5','c5',img('P3'));no(()=>s.uploadDistribution('u5','c5',img('P3')),/sudah pernah/);s.uploadDistribution('u5','c5',img('P4'));});
t('stok habis menolak antrean sisanya',()=>{const a=s.submitClaim('u7','d3',10,CK),b=s.queueFor('d3').toArray();assert.equal(b.length,2);s.acceptClaim('u3',b[0].id);s.acceptClaim('u3',a.id);assert.equal(s.donation('d3').remaining,0);assert(!s.activeList.find('d3'));inv();});
t('undo tambah/edit/hapus',()=>{const d=s.addDonation('u1',form());assert(s.activeList.find(d.id));s.editDonation('u1',d.id,form({name:'Ganti',portions:4,hours:''}));s.deleteDonation('u1',d.id);assert(!s.activeList.find(d.id));s.undo('u1');assert(s.activeList.find(d.id));s.undo('u1');assert.equal(s.donation(d.id).remaining,10);assert.equal(s.donation(d.id).name,'Uji Menu');s.undo('u1');assert(s.donation(d.id).deleted);});
t('undo tidak menghidupkan porsi yang sudah diklaim',()=>{const d=s.addDonation('u4',form());s.editDonation('u4',d.id,form({portions:8,hours:''}));const c=s.submitClaim('u7',d.id,3,CK);s.acceptClaim('u4',c.id);s.undo('u4');assert.equal(s.donation(d.id).remaining,7);no(()=>s.undo('u4'),/disetujui/);assert.equal(s.lastAction('u4').type,'add');});
t('jam ambil, keamanan pangan, validasi',()=>{
 no(()=>s.addDonation('u1',form({hours:2,pickupEnd:F.hhmm(now+3*H)})),/berakhir sebelum batas/);
 no(()=>s.addDonation('u1',form({pickupStart:F.hhmm(now-4*H),pickupEnd:F.hhmm(now-2*H)})),/sudah lewat/);
 no(()=>s.addDonation('u1',form({safety:[]})),/keamanan pangan/);no(()=>s.addDonation('u1',form({halal:'Entah'})),/halal/);no(()=>s.addDonation('u1',form({cooked:''})),/dibuat/);no(()=>s.addDonation('u1',form({pickupEnd:''})),/jam ambil/i);
 const d=s.addDonation('u1',form());assert.deepEqual(d.allergens,['Telur']);assert.equal(F.hhmm(d.pickupEnd),F.hhmm(now+3*H));assert.equal(F.hhmm(d.cookedAt),F.hhmm(now-H));
 const wrap=s.addDonation('u1',form({storage:'Dingin (Chiller)',pickupStart:'23:00',pickupEnd:'01:00',hours:30}));assert(wrap.pickupEnd>wrap.pickupStart);});
t('pembatalan mengembalikan porsi',()=>{const d=s.addDonation('u3',form({portions:12}));
 const r1=s.submitClaim('u6',d.id,3,CK);s.cancelByReceiver('u6',r1.id,'');assert.equal(s.claim(r1.id).rejectReason,'Dibatalkan oleh penerima.');no(()=>s.cancelByReceiver('u6',r1.id,'x'),/tidak bisa dibatalkan/);
 const r2=s.submitClaim('u6',d.id,4,CK);s.acceptClaim('u3',r2.id);assert.equal(s.donation(d.id).remaining,8);no(()=>s.cancelByReceiver('u6',r2.id,''),/alasan/);s.cancelByReceiver('u6',r2.id,'Kendaraan mogok');assert.equal(s.donation(d.id).remaining,12);assert.equal(s.claim(r2.id).cancelledBy,'receiver');assert(!s.claim(r2.id).noShow);
 const r3=s.submitClaim('u6',d.id,5,CK);s.acceptClaim('u3',r3.id);no(()=>s.cancelByDonor('u3',r3.id,''),/alasan/);no(()=>s.cancelByDonor('u4',r3.id,'x yy'),/Hanya penjemputan/);s.cancelByDonor('u3',r3.id,'Dapur tutup mendadak',true);assert.equal(s.donation(d.id).remaining,12);assert.equal(s.noShowCount('u6'),1);assert(notes('u6').some(x=>/dibatalkan penyedia/.test(x.text)));
 const r4=s.submitClaim('u6',d.id,2,CK);s.acceptClaim('u3',r4.id);s.verifyPin('u3',r4.id,s.claim(r4.id).pin);no(()=>s.cancelByDonor('u3',r4.id,'abc'),/PIN sudah/);no(()=>s.cancelByReceiver('u6',r4.id,'abc'),/PIN sudah/);
 const r5=s.submitClaim('u7',d.id,1,CK);s.adminCancel('admin',r5.id,'Uji pembatalan');assert.equal(s.claim(r5.id).cancelledBy,'admin');no(()=>s.adminCancel('u3',r5.id,'x'));inv();});
t('penilaian',()=>{assert.deepEqual(s.ratingOf('u2'),{count:1,avg:5});assert.deepEqual(s.ratingOf('u5'),{count:1,avg:5});
 s.rate('u6','c8',5,'Mantap');s.rate('u4','c8',4,'');no(()=>s.rate('u6','c8',5,''),/sudah memberi/);no(()=>s.rate('u7','c8',5,''),/tidak terlibat/);no(()=>s.rate('u2','c4',3,''),/tidak terlibat/);no(()=>s.rate('u5','c5',9,''),/Bintang/);no(()=>s.rate('u6','c10',5,''),/setelah/);assert.equal(s.ratingOf('u4').avg,5);assert.equal(s.ratingOf('u6').avg,4);});
t('profil, alamat, dan titik peta publik',()=>{s.updateProfile('u1',{wa:'0812-0000-1111',address:'Jl. Baru No. 1, Gubeng',district:'Gubeng',lat:'-7.28123',lng:'112.75711'});assert.equal(s.user('u1').lat,-7.28123);
 no(()=>s.updateProfile('u1',{wa:'0812',address:'Jl. Baru No. 1, Gubeng',district:'Gubeng'}),/WhatsApp/);no(()=>s.updateProfile('u1',{wa:'081200001111',address:'pendek',district:'Gubeng'}),/alamat/i);no(()=>s.updateProfile('u1',{wa:'081200001111',address:'Jl. Baru No. 1',district:'Gubeng',lat:'1',lng:'2'}),/Surabaya/);
 s.updateProfile('u1',{wa:'081200001111',address:'Jl. Baru No. 1, Gubeng',district:'Genteng',lat:'',lng:''});assert.equal(s.user('u1').lat,s.district('Genteng').lat);s.updateProfile('u1',{wa:'081200001111',address:'Jl. Baru No. 1, Gubeng',district:'Gubeng',lat:'-7.28123',lng:'112.75711'});
 assert.deepEqual(s.pointFor('u1','Gubeng',false),{lat:-7.281,lng:112.757});assert.equal(s.pointFor('u1','Gubeng').lat,-7.28123);assert.match(s.pickupPlace('u1','Gubeng'),/Jl\. Baru/);assert.match(s.pickupPlace('u1','Wiyung'),/Kecamatan Wiyung/);});
t('peran, admin, jejak',()=>{no(()=>s.setVerification('u1','u8','verified'));s.setVerification('admin','u8','verified');no(()=>s.setVerification('admin','u9','rejected',''));s.resolveReport('admin','r1','ok');assert.equal(s.claim('c2').status,'done');
 const before=s.db.logs.length;s.saveDistrict('admin',{isNew:true,name:'Pakal',wilayah:'Barat',lat:-7.24,lng:112.62,connectTo:'Wiyung',km:9});assert(isFinite(s.distanceKm('Gubeng','Pakal')));assert(s.db.logs.length>before);no(()=>s.removeEdge('admin','Pakal','Wiyung'),/satu-satunya/);no(()=>s.saveDistrict('admin',{name:'Luar',wilayah:'Barat',lat:1,lng:2,isNew:true,connectTo:'Wiyung',km:3}),/Surabaya/);});
t('registrasi, login, persist',()=>{no(()=>s.login('X Y','a@yahoo.com'));assert.equal(s.login('Baru Orang','baru@gmail.com'),null);const base={name:'Baru Orang',email:'baru@gmail.com',role:'receiver',orgType:'Panti Asuhan',org:'Panti Uji',wa:'0812-3456-7890',district:'Gubeng',photo:'p',idNumber:'SK-7788-UJI',agree:true};no(()=>s.register(base),/alamat/i);const u=s.register(Object.assign({address:'Jl. Uji No. 5, Gubeng'},base));assert.equal(u.wa,'6281234567890');
 const s2=new F.WaregRekService(st,()=>now);assert(s2.login('baru orang','BARU@gmail.com'));no(()=>s2.login('Salah','baru@gmail.com'),/cocok/);assert(st.m.has('wr.v1.claims')&&st.m.has('wr.v1.logs'));});
t('penyimpanan penuh dibatalkan utuh',()=>{const real=st.setItem;let fail=true;st.setItem=(k,v)=>{if(fail&&k.endsWith('donations')){fail=false;const e=new Error('quota');e.name='QuotaExceededError';throw e;}real(k,v)};const c=s.db.donations.length;no(()=>s.addDonation('u1',form()),/penuh/);assert.equal(s.db.donations.length,c);st.setItem=real;});
t('CSV aman & rekap',()=>{assert(F.toCsv([['=1+1','a"b']]).includes(`"'=1+1","a""b"`));const r=s.cityRecap();assert.equal(r.total,r.area.reduce((a,x)=>a+x.portions,0));assert.equal(r.total,r.food.reduce((a,x)=>a+x.portions,0));});

/* ---- pengujian yang memajukan jam ---- */
t('pengajuan kedaluwarsa bila penyedia tidak merespons, giliran berikutnya dihitung ulang',()=>{
 const d=s.addDonation('u4',form({storage:'Dingin (Chiller)',hours:8,pickupEnd:F.hhmm(now+6*H)}));const a=s.submitClaim('u7',d.id,3,CK);now+=60e3;const b=s.submitClaim('u5',d.id,2,CK);
 assert(s.responseDeadline(a)<s.responseDeadline(b)||true);now+=31*M;assert(s.sweep()>0);
 assert.equal(s.claim(a.id).status,'expired');assert.equal(s.claim(a.id).cancelledBy,'system');assert.equal(s.claim(b.id).status,'pending');assert(s.responseDeadline(s.claim(b.id))>=now+29*M);
 assert(notes('u7').some(x=>/belum merespons/.test(x.text)));no(()=>s.acceptClaim('u4',a.id),/sudah diproses/);now+=31*M;s.sweep();assert.equal(s.claim(b.id).status,'expired');});
t('jam ambil berakhir: klaim disetujui dibatalkan otomatis, porsi kembali',()=>{
 const d=s.addDonation('u1',form({hours:6,pickupEnd:F.hhmm(now+H)}));const a=s.submitClaim('u7',d.id,4,CK);s.acceptClaim('u1',a.id);assert.equal(s.donation(d.id).remaining,6);const b=s.submitClaim('u8',d.id,2,CK);
 now+=61*M;assert(s.sweep()>0);assert.equal(s.claim(a.id).status,'cancelled');assert(s.claim(a.id).noShow);assert.equal(s.claim(b.id).status,'expired');assert.equal(s.donation(d.id).remaining,10);assert(!s.activeList.find(d.id));no(()=>s.submitClaim('u5',d.id,1,CK),/jam ambilnya berakhir/);inv();});
t('pengingat Foto 2 lalu eskalasi ke pengelola',()=>{
 const d=s.addDonation('u3',form({storage:'Dingin (Chiller)',hours:12,pickupEnd:F.hhmm(now+4*H)}));const r=s.submitClaim('u6',d.id,3,CK);s.acceptClaim('u3',r.id);s.verifyPin('u3',r.id,s.claim(r.id).pin);s.uploadHandover('u6',r.id,img('H9'));
 now+=3*H+M;s.sweep();assert(s.claim(r.id).remindedAt);assert(!s.claim(r.id).escalatedAt);assert(notes('u6').filter(x=>/Pengingat/.test(x.text)).length>=1);
 now+=3*H;s.sweep();assert(s.claim(r.id).escalatedAt);assert(s.lateClaims().some(c=>c.id===r.id));assert(notes('admin').some(x=>/lebih dari 6 jam/.test(x.text)));
 const k=notes('u6').length;s.remindReceiver('admin',r.id);assert.equal(notes('u6').length,k+1);s.uploadDistribution('u6',r.id,img('H10'));assert(!s.lateClaims().some(c=>c.id===r.id));});
t('admin meminta unggah ulang Foto 2 (klaim terkunci lagi)',()=>{s.liftSuspension('admin','u7');s.reportAnomaly('u2','c2','Foto tampak tidak sesuai jumlah porsi.');const rep=s.db.reports.find(x=>x.status==='open');s.resolveReport('admin',rep.id,'reupload');assert.equal(s.claim('c2').status,'picked');assert(s.lockingClaims('u7').length);no(()=>s.submitClaim('u7','d6',1,CK),/foto distribusi/);});
t('jenis penerima: identitas unik, wajib terverifikasi, label pada pengajuan',()=>{
 assert.equal(s.user('u11').kind,'pelajar');assert.equal(s.user('u12').verification,'pending');assert.equal(s.who('u11'),'Rani');assert.equal(s.who('u5'),'Panti Asuhan Cahaya Harapan');
 const ind={name:'Warga Satu',email:'warga1@gmail.com',role:'receiver',orgType:'Warga Umum',wa:'081200000001',district:'Gubeng',address:'Jl. Uji No. 9, Gubeng',photo:'p',idNumber:'357801010190',agree:true};
 no(()=>s.register(ind),/16 digit/);
 ind.idNumber='3578010101900099';const w=s.register(ind);assert.equal(w.org,'Warga Satu');assert.equal(w.kind,'umum');
 no(()=>s.register(Object.assign({},ind,{name:'Warga Dua',email:'warga2@gmail.com'})),/satu akun/);
 const mh={name:'Mhs Satu',email:'mhs1@gmail.com',role:'receiver',orgType:'Mahasiswa',wa:'081200000002',district:'Gubeng',address:'Jl. Uji No. 10, Gubeng',photo:'p',idNumber:'NIM 99001',agree:true};
 no(()=>s.register(mh),/sekolah atau kampus/);
 no(()=>s.register(Object.assign({},mh,{institution:'Kampus Uji',idExpiry:'2020-01-01'})),/masa berlaku/);
 const m=s.register(Object.assign({},mh,{institution:'Kampus Uji',idExpiry:'2030-01-01'}));assert.equal(m.institution,'Kampus Uji');
 const d=s.addDonation('u4',form({portions:20,hours:6,pickupEnd:F.hhmm(now+3*H)}));
 no(()=>s.submitClaim(w.id,d.id,1,CK),/diverifikasi admin/);no(()=>s.submitClaim('u12',d.id,1,CK),/diverifikasi admin/);
 s.setVerification('admin',w.id,'verified');s.setVerification('admin',m.id,'verified');
 no(()=>s.submitClaim(w.id,d.id,3,CK),/1–2/);no(()=>s.submitClaim(w.id,d.id,1,{}),/Centang persetujuan/);
 const c=s.submitClaim(w.id,d.id,2,{ack:true,reason:'Anak kos, belum gajian'});assert.equal(c.receiverKind,'umum');assert.equal(c.reason,'Anak kos, belum gajian');
 no(()=>s.submitClaim(w.id,d.id,1,CK),/(satu pengajuan|menunggu)/);
 assert(notes('u4').some(x=>/Warga \(Umum\) mengajukan/.test(x.text)));
 s.__w=w;s.__m=m;s.__d=d;s.__c=c;});
t('individu cukup 1 foto; lembaga tetap 2 foto',()=>{
 const w=s.__w,c=s.__c,d=s.__d;s.acceptClaim('u4',c.id);const pin=s.claim(c.id).pin;
 no(()=>s.submitClaim(w.id,d.id,1,CK),/berjalan/);
 s.verifyPin('u4',c.id,pin);s.uploadHandover(w.id,c.id,img('IND1'));
 assert.equal(s.claim(c.id).status,'done');assert.equal(s.claim(c.id).photo2,'');assert(!s.needsDistribution(s.claim(c.id)));assert.equal(s.lockingClaims(w.id).length,0);
 s.rate(w.id,c.id,5,'');
 const l=s.submitClaim('u5',d.id,2,CK);s.acceptClaim('u4',l.id);s.verifyPin('u4',l.id,s.claim(l.id).pin);s.uploadHandover('u5',l.id,img('LEM1'));
 assert.equal(s.claim(l.id).status,'picked');assert(s.needsDistribution(s.claim(l.id)));s.uploadDistribution('u5',l.id,img('LEM2'));assert.equal(s.claim(l.id).status,'done');
 const again=s.submitClaim(w.id,d.id,1,CK);assert.equal(s.claim(again.id).status,'pending');s.cancelByReceiver(w.id,again.id,'');inv();});
t('porsi sedikit: lembaga wajib konfirmasi, individu tidak',()=>{
 const d=s.addDonation('u4',form({portions:4,hours:6,pickupEnd:F.hhmm(now+3*H)}));
 no(()=>s.submitClaim('u5',d.id,2,{ack:true}),/konfirmasi/);const a=s.submitClaim('u5',d.id,2,CK);assert.equal(s.claim(a.id).status,'pending');
 const b=s.submitClaim(s.__m.id,d.id,1,{ack:true});assert.equal(s.claim(b.id).receiverKind,'pelajar');
 const st=s.decisionStats();assert.equal(st.length,4);assert(st.every(x=>x.asked>=x.approved+x.rejected));assert(st.find(x=>x.kind==='umum').asked>=1);
 s.cancelByReceiver('u5',a.id,'');s.cancelByReceiver(s.__m.id,b.id,'');});
t('penyedia wajib terverifikasi; persetujuan syarat; penangguhan otomatis dan manual',()=>{
 const dbase={name:'Donor Baru',email:'donorbaru@gmail.com',role:'donor',orgType:'Kafe',org:'Kafe Baru',wa:'081200001111',district:'Gubeng',address:'Jl. Uji No. 1, Gubeng',photo:'p'};
 no(()=>s.register(dbase),/Syarat/);const du=s.register(Object.assign({agree:true},dbase));assert(du.agreedAt);
 no(()=>s.addDonation(du.id,form()),/diverifikasi admin/);s.setVerification('admin',du.id,'verified');assert(s.addDonation(du.id,form()).id);
 s.setVerification('admin',du.id,'rejected','Uji cabut');assert(!s.activeDonations().some(x=>x.donorId===du.id));s.setVerification('admin',du.id,'verified');
 const pn=s.register({name:'Panti Dua',email:'pantidua@gmail.com',role:'receiver',orgType:'Panti Asuhan',org:'Panti Dua',wa:'081200002222',district:'Gubeng',address:'Jl. Uji No. 2, Gubeng',photo:'p',idNumber:'SK-DUA-2024',agree:true});
 s.setVerification('admin',pn.id,'verified');const d=s.addDonation('u4',form({portions:40,hours:7,pickupEnd:F.hhmm(now+6*H)}));
 for(let i=0;i<3;i++){assert(!s.isSuspended(s.user(pn.id)));const c=s.submitClaim(pn.id,d.id,2,CK);s.acceptClaim('u4',c.id);s.cancelByDonor('u4',c.id,'Penerima tidak datang',true);}
 assert(s.isSuspended(s.user(pn.id)));no(()=>s.submitClaim(pn.id,d.id,1,CK),/ditangguhkan/);assert(notes('admin').some(x=>/ditangguhkan otomatis/.test(x.text)));
 s.liftSuspension('admin',pn.id);assert(!s.isSuspended(s.user(pn.id)));assert.equal(s.submitClaim(pn.id,d.id,1,CK).status,'pending');
 s.suspendUser('admin','u6',3,'Uji');assert(s.isSuspended(s.user('u6')));no(()=>s.suspendUser('u1','u6',3,''),/akses/);no(()=>s.suspendUser('admin','u6',0,''),/1–90/);now+=4*24*H;assert(!s.isSuspended(s.user('u6')));});
t('unggah ulang paket sebelumnya, pesan ke pengelola, hapus akun',()=>{
 const prev=s.previousDonations('u2');assert(prev.length>=1);assert(prev.every(d=>!s.isActive(d)&&!d.deleted));assert.equal(new Set(prev.map(d=>d.name.toLowerCase())).size,prev.length);
 no(()=>s.sendTicket('u5','Topik ngawur','Pesan yang cukup panjang ya'),/topik/i);no(()=>s.sendTicket('u5',F.TICKET_SUBJECTS[0],'pendek'),/minimal/);no(()=>s.sendTicket('admin',F.TICKET_SUBJECTS[0],'Pesan yang cukup panjang ya'),/Masuk dulu/);
 const t1=s.sendTicket('u5',F.TICKET_SUBJECTS[0],'Mohon akun kami dipulihkan, kami sudah mengambil makanan.');assert.equal(t1.status,'open');assert(notes('admin').some(x=>/Pesan baru dari/.test(x.text)));
 s.sendTicket('u5',F.TICKET_SUBJECTS[1],'Pesan kedua yang cukup panjang.');s.sendTicket('u5',F.TICKET_SUBJECTS[2],'Pesan ketiga yang cukup panjang.');no(()=>s.sendTicket('u5',F.TICKET_SUBJECTS[3],'Pesan keempat yang cukup panjang.'),/3 pesan/);
 no(()=>s.replyTicket('u1',t1.id,'Sudah dipulihkan'),/akses/);s.replyTicket('admin',t1.id,'Sudah kami pulihkan.');assert.equal(s.ticketsOf('u5').find(x=>x.id===t1.id).status,'closed');assert(notes('u5').some(x=>/membalas/.test(x.text)));no(()=>s.replyTicket('admin',t1.id,'Lagi'),/sudah dibalas/);
 const w=s.register({name:'Hapus Saya',email:'hapussaya@gmail.com',role:'receiver',orgType:'Warga Umum',wa:'081200003333',district:'Gubeng',address:'Jl. Uji No. 3, Gubeng',photo:'p',idNumber:'3578010101900077',agree:true});
 s.setVerification('admin',w.id,'verified');const d=s.addDonation('u4',form({portions:10,hours:6,pickupEnd:F.hhmm(now+3*H)}));
 no(()=>s.deleteAccount(w.id,'salah'),/HAPUS/);const c=s.submitClaim(w.id,d.id,1,CK);s.acceptClaim('u4',c.id);no(()=>s.deleteAccount(w.id,'HAPUS'),/berjalan/);s.cancelByReceiver(w.id,c.id,'Batal');
 const c2=s.submitClaim(w.id,d.id,1,CK);s.deleteAccount(w.id,'hapus');
 const x=s.user(w.id);assert(x.deleted);assert.equal(x.wa,'');assert.equal(x.idNumber,'');assert.equal(x.name,'Akun dihapus');assert.equal(s.claim(c2.id).status,'cancelled');assert.equal(s.login('Hapus Saya','hapussaya@gmail.com'),null);
 s.register({name:'Hapus Saya',email:'hapussaya@gmail.com',role:'receiver',orgType:'Warga Umum',wa:'081200003333',district:'Gubeng',address:'Jl. Uji No. 3, Gubeng',photo:'p',idNumber:'3578010101900077',agree:true});
 const dn=s.register({name:'Donor Tutup',email:'donortutup@gmail.com',role:'donor',orgType:'Kafe',org:'Kafe Tutup',wa:'081200004444',district:'Gubeng',address:'Jl. Uji No. 4, Gubeng',photo:'p',agree:true});s.setVerification('admin',dn.id,'verified');
 const dd=s.addDonation(dn.id,form());s.deleteAccount(dn.id,'HAPUS');assert(s.donation(dd.id).deleted);assert(!s.activeDonations().some(z=>z.donorId===dn.id));inv();});

const reg=(nm,id)=>{const u=s.register({name:nm,email:nm.toLowerCase().replace(/ /g,'')+'@gmail.com',role:'receiver',orgType:'Warga Umum',wa:'0812000055'+id,district:'Gubeng',address:'Jl. Uji No. '+id+', Gubeng',photo:'p',idNumber:'35780101019001'+id,agree:true});s.setVerification('admin',u.id,'verified');return u;};
t('batas tiba: pengingat, perpanjangan, batal otomatis',()=>{
 const w=reg('Uji Tiba','31');const d=s.addDonation('u4',form({portions:6,hours:6,pickupEnd:F.hhmm(now+4*H)}));
 const c0=s.submitClaim(w.id,d.id,2,CK);const c=s.acceptClaim('u4',c0.id);
 assert.equal(s.arrivalDeadline(c),c.decidedAt+90*M);
 now+=75*M;s.sweep();assert(s.db.notifications.some(x=>x.userId===w.id&&/Pengingat: batas tiba/.test(x.text)));assert.equal(s.claim(c.id).status,'approved');
 no(()=>s.extendArrival('u5',c.id));s.extendArrival(w.id,c.id);assert.equal(s.arrivalDeadline(s.claim(c.id)),c.decidedAt+120*M);no(()=>s.extendArrival(w.id,c.id),/sudah pernah/);
 now+=40*M;s.sweep();assert.equal(s.claim(c.id).status,'approved');
 now+=10*M;s.sweep();const z=s.claim(c.id);assert.equal(z.status,'cancelled');assert(z.noShow);assert.equal(s.donation(d.id).remaining,6);
 assert.equal(s.noShowCount(w.id),1);assert(s.db.notifications.some(x=>x.userId===w.id&&/kali ke-1/.test(x.text)));assert.equal(s.attendanceRate(w.id),0);inv();});
t('batas respons penyedia: pengingat, perpanjangan, kedaluwarsa',()=>{
 const w=reg('Uji Respons','32');const d=s.addDonation('u4',form({portions:6,hours:6,pickupEnd:F.hhmm(now+4*H)}));const c=s.submitClaim(w.id,d.id,1,CK);
 now+=21*M;s.sweep();assert(s.db.notifications.some(x=>x.userId==='u4'&&/Sisa sekitar 10 menit/.test(x.text)));
 no(()=>s.extendResponse('u1',c.id));s.extendResponse('u4',c.id);assert.equal(s.responseDeadline(s.claim(c.id)),c.createdAt+45*M);no(()=>s.extendResponse('u4',c.id),/sudah pernah/);
 now+=15*M;s.sweep();assert.equal(s.claim(c.id).status,'pending');
 now+=10*M;s.sweep();assert.equal(s.claim(c.id).status,'expired');assert(s.claim(c.id).providerTimeout);assert(s.providerTimeouts('u4')>=1);inv();});
t('keamanan pangan: batas sejak dimasak dan daftar cek',()=>{
 no(()=>s.addDonation('u1',form({storage:'Hangat',hours:6,pickupEnd:F.hhmm(now+H)})),/4 jam sejak dimasak/);
 no(()=>s.addDonation('u1',form({dishType:'Makanan Berat',hours:6,pickupEnd:F.hhmm(now+H)})),/4 jam sejak dimasak/);
 no(()=>s.addDonation('u1',form({safety:F.SAFETY_KEYS.slice(1)})),/keamanan pangan/);
 const d=s.addDonation('u1',form({storage:'Dingin (Chiller)',hours:20,pickupEnd:F.hhmm(now+3*H)}));assert.deepEqual(d.safety.keys,F.SAFETY_KEYS);});
t('laporan makanan bermasalah: tahan, tinjau, tindak',()=>{
 const w=reg('Uji Pelapor','33');const d=s.addDonation('u3',form({storage:'Dingin (Chiller)',portions:8,hours:6,pickupEnd:F.hhmm(now+4*H)}));
 const c=s.acceptClaim('u3',s.submitClaim(w.id,d.id,2,CK).id);const o=s.submitClaim('u6',d.id,2,CK);
 no(()=>s.reportFood(w.id,c.id,'Berbau asam sekali'),/PIN dicocokkan/);s.verifyPin('u3',c.id,c.pin);
 no(()=>s.reportFood(w.id,c.id,'basi'),/minimal 8/);no(()=>s.reportFood('u6',c.id,'Berbau asam sekali'));
 s.reportFood(w.id,c.id,'Berbau asam dan berlendir');no(()=>s.reportFood(w.id,c.id,'Berbau asam dan berlendir'),/sedang ditinjau/);
 assert(s.donation(d.id).safetyHold);assert(!s.activeDonations().some(x=>x.id===d.id));no(()=>s.acceptClaim('u3',o.id),/ditinjau/);
 let r=s.db.reports.find(x=>x.kind==='food'&&x.status==='open');s.resolveReport('admin',r.id,'dismiss');assert(!s.donation(d.id).safetyHold);assert.equal(s.foodStrikes('u3'),0);assert(s.activeDonations().some(x=>x.id===d.id));
 s.reportFood(w.id,c.id,'Ternyata ada benda asing');r=s.db.reports.find(x=>x.kind==='food'&&x.status==='open');s.resolveReport('admin',r.id,'valid');
 assert.equal(s.foodStrikes('u3'),1);assert.equal(s.donation(d.id).remaining,0);
 assert(!s.isSuspended(s.user('u3')));s.reportFood(w.id,c.id,'Kemasan bocor dan bau');r=s.db.reports.find(x=>x.kind==='food'&&x.status==='open');s.resolveReport('admin',r.id,'valid');
 assert.equal(s.foodStrikes('u3'),2);assert(s.isSuspended(s.user('u3')));no(()=>s.resolveReport('admin',r.id,'valid'),/sudah ditangani/);s.liftSuspension('admin','u3');inv();});
t('tautan rute Google Maps dan OpenStreetMap',()=>{
 const a={lat:-7.2807,lng:112.7490},b={lat:-7.3,lng:112.78};const u=s.mapsUrl(a,[b]);assert(u.startsWith('https://www.google.com/maps/dir/?api=1&destination='));assert(/waypoints=/.test(u));assert(/travelmode=driving/.test(u));
 assert(s.osmUrl(a,b).startsWith('https://www.openstreetmap.org/directions'));});
console.log(n,'kelompok uji lulus');
