const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1366,height:850}});
await ctx.route(/^https?:/,r=>r.abort());
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load/.test(m.text()))errs.push(m.text())});
await p.goto('file://'+__dirname+'/wareg-rek.html'); await p.waitForTimeout(800);
const shot=n=>p.screenshot({path:'shot-'+n+'.png'}); const click=s=>p.click(s,{timeout:4000}); const log=(...a)=>console.log(...a);
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWMjWgAAAABJRU5ErkJggg==','base64');
const png2=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mNk+M/wn4EIwDiqEF8AAJ6YAQ0kV8mvAAAAAElFTkSuQmCC','base64');
const f1={name:'a.png',mimeType:'image/png',buffer:png}, f2={name:'b.png',mimeType:'image/png',buffer:png2};
const login=async(n,e)=>{await click('.topbar [data-act=auth]');await p.fill('#a-name',n);await p.fill('#a-email',e);await click('[data-form=auth] button');await p.waitForTimeout(350)};
const logout=async()=>{await click('[data-act=logout]');await p.waitForTimeout(200)};
const tab=async t=>{await click(`.nav [data-tab=${t}]`);await p.waitForTimeout(150)};
const toast=async()=>(await p.locator('.toast').allInnerTexts()).join('|');
// daftar warga umum
await login('Budi Warga','budiwarga@gmail.com'); await p.check('input[value=receiver]'); await p.selectOption('#r-type','Warga Umum');
log('org hidden',await p.locator('#r-org-box').isHidden(),'idn field',await p.locator('#r-idn').count());
await p.selectOption('#r-type','Mahasiswa'); log('mhs fields',await p.locator('#r-inst').count(),await p.locator('#r-exp').count()); await shot('daftar-mhs');
await p.selectOption('#r-type','Warga Umum');
await p.fill('#r-idn','123'); await p.fill('#r-wa','081200009999'); await p.selectOption('#r-dist','Gubeng'); await p.fill('#r-addr','Jl. Raya Gubeng No. 99, Surabaya'); await p.setInputFiles('#m-photo',f1); await click('[data-form=register] button.block'); await p.waitForTimeout(300); log('tanpa setuju:',await p.locator('.modal .error').innerText()); await p.check('#r-agree'); await click('[data-form=register] button.block'); await p.waitForTimeout(300); log('nik salah:',await p.locator('.modal .error').innerText());
await p.fill('#r-idn','3578010101900055'); await click('[data-form=register] button.block'); await p.waitForTimeout(500);
log('masuk',await p.locator('.who b').innerText(),'| badge kind', await p.locator('.who').innerText());
await p.click('.topbar [data-act=radar]').catch(()=>{}); await p.waitForTimeout(300);
log('claim disabled',await p.locator('.food button:has-text("Menunggu verifikasi admin")').count()); await shot('belum-verifikasi'); await logout();
// admin verifikasi
await p.evaluate(()=>{location.hash='#kelola'}); await p.waitForTimeout(400); await p.fill('#adm-code','KELOLA-SBY'); await click('[data-form=admin] button.block'); await p.waitForTimeout(400);
await tab('verifikasi'); await shot('verifikasi-baru');
const card=p.locator('.applicant',{hasText:'Budi Warga'}); log('admin lihat NIK',await card.locator('text=3578010101900055').count()); await card.locator('[data-act=verify]').click(); await p.waitForTimeout(300);
await tab('rekap'); await shot('rekap-keputusan'); await tab('transaksi'); await p.selectOption('#tx-kind','pelajar'); await p.waitForTimeout(200); log('tx pelajar rows',await p.locator('#tx-table tbody tr').count()); await logout();
// klaim sebagai individu
await login('Budi Warga','budiwarga@gmail.com'); await p.waitForTimeout(200);
await tab('jelajah'); await p.locator('[data-act=claim]:not([disabled])').first().click(); await p.waitForTimeout(300); await shot('klaim-individu');
await p.fill('#k-qty','5'); await click('[data-form=claim] button.block'); await p.waitForTimeout(250); log('err qty:',await p.locator('.modal .error').innerText());
await p.fill('#k-qty','2'); await click('[data-form=claim] button.block'); await p.waitForTimeout(250); log('err ack:',await p.locator('.modal .error').innerText());
await p.fill('#k-reason','Anak kos, belum gajian'); await p.check('#k-ack'); await click('[data-form=claim] button.block'); await p.waitForTimeout(400); log('toast',await toast()); await shot('tiket-individu');
const donorOrg=await p.locator('.ticket h3 ~ p, .ticket .muted').first().innerText().catch(()=>''); log('tiket',donorOrg.slice(0,80)); await logout();
// penyedia melihat label
const donors=['dapurarum.contoh@gmail.com|Bagus Pratama','lumbungrasa.contoh@gmail.com|Hendra Wijaya','terashijau.contoh@gmail.com|Nadia Kusuma','rotipagi.contoh@gmail.com|Sari Wulandari'];
let found=false;
for(const d of donors){const [e,n]=d.split('|'); await login(n,e); await tab('permohonan'); if(await p.locator('.applicant:has-text("Budi")').count()){found=true; await shot('permohonan-label'); log('donor lihat',n,'| label Umum',await p.locator('.applicant:has-text("Budi") .kind').innerText(),'| alasan',await p.locator('.applicant:has-text("Budi") .reason').innerText(),'| WA tersembunyi',await p.locator('.applicant:has-text("Budi")').innerText().then(t=>!/6281200009999|081200009999/.test(t)));
  // antrean FIFO: proses yang lebih dulu sampai Budi
  for(let i=0;i<6;i++){ if(!await p.locator('.applicant.next:has-text("Budi")').count()){ await p.locator('.applicant.next [data-act=reject]').first().click().catch(()=>{}); await p.fill('#m-reason','Uji antrean').catch(()=>{}); await p.click('.modal button.block').catch(()=>{}); await p.waitForTimeout(300);} else break; }
  await p.locator('.applicant.next:has-text("Budi") [data-act=accept]').click(); await p.waitForTimeout(300); const pin=await p.locator('.modal .pin b').innerText(); log('pin',pin); await p.click('.modal .x');
  await tab('pantauan'); await shot('pantauan-individu'); const tk=p.locator('.ticket:has-text("Budi")').first(); await tk.locator('input[name=pin]').fill(pin); await tk.locator('[data-form=pin] button').click(); await p.waitForTimeout(300); log('pin cocok',await p.locator('text=PIN cocok').count()); await logout(); break;} await logout();}
log('donor ditemukan',found);
await login('Budi Warga','budiwarga@gmail.com'); await tab('bukti'); log('tombol foto',await p.locator('[data-act=upload1]').innerText(),'upload2',await p.locator('[data-act=upload2]').count());
await p.click('[data-act=upload1]'); await p.setInputFiles('#m-photo',f2); await click('.modal button.block'); await p.waitForTimeout(400); log('selesai',await toast(),'| status',await p.locator('.card .badge:has-text("Tersalurkan")').count()); await shot('bukti-individu');
await tab('jelajah'); log('bisa klaim lagi',await p.locator('[data-act=claim]:not([disabled])').count()>0);
// HP
await p.setViewportSize({width:390,height:800}); await p.reload(); await p.waitForTimeout(400); log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth)); await shot('mobile-individu');
await logout(); await click('.topbar [data-act=auth]'); await p.fill('#a-name',"Calon Baru"); await p.fill('#a-email','calon@gmail.com'); await click('[data-form=auth] button'); await p.waitForTimeout(300); await p.check('input[value=receiver]'); await p.selectOption('#r-type','Mahasiswa'); await shot('mobile-daftar'); log('overflow daftar',await p.evaluate(()=>document.documentElement.scrollWidth));
log('errors',errs); await b.close();})().catch(e=>{console.error(e.message);process.exit(1)});
