const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1366,height:850},acceptDownloads:true});
await ctx.route(/^https?:/,r=>r.abort());
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load/.test(m.text()))errs.push(m.text())});
await p.goto('file://'+__dirname+'/wareg-rek.html'); await p.waitForTimeout(800);
const shot=n=>p.screenshot({path:'shot-'+n+'.png'});
const click=s=>p.click(s,{timeout:4000});
const log=(...a)=>console.log(...a);
const toast=async()=>{const t=await p.locator('.toast').allInnerTexts();return t.join('|')};
await shot('landing');
log('beranda tanpa paket/alur',await p.locator('.food').count(),await p.locator('.band').count(),'info',await p.locator('.about article').count());
await click('.topbar [data-act=auth]');await p.fill('#a-name','Rani Putri');await p.fill('#a-email','ranimhs.contoh@gmail.com');await click('[data-form=auth] button');await p.waitForTimeout(350);await click('.topbar [data-act=radar]');await p.waitForTimeout(300);
log('cards',await p.locator('.food').count(),'pins',await p.locator('.mk').count(),'alur',await p.locator('.band .track').count());
await click('.chip:has-text("Roti")'); log('roti',await p.locator('.food').count());
await click('.chip:first-child');
await p.fill('#f-q','nasi'); await p.waitForTimeout(200); log('cari nasi',await p.locator('.food').count());
await p.fill('#f-q','zzzz'); await p.waitForTimeout(200); log('cari kosong',await p.locator('.food').count(), await p.locator('.empty').count()); await p.fill('#f-q','');
await p.selectOption('#f-sort','porsi'); await p.selectOption('#f-area','city');
await click('[data-act=logout]');await p.waitForTimeout(250);
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWMjWgAAAABJRU5ErkJggg==','base64');
const png2=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR42mNk+M/wn4EIwDiqEF8AAJ6YAQ0kV8mvAAAAAElFTkSuQmCC','base64');
const file={name:'a.png',mimeType:'image/png',buffer:png};
const login=async(n,e)=>{await click('.topbar [data-act=auth]');await p.fill('#a-name',n);await p.fill('#a-email',e);await click('[data-form=auth] button');await p.waitForTimeout(350)};
const logout=async()=>{await click('[data-act=logout]');await p.waitForTimeout(200)};
const tab=async t=>{await click(`.nav [data-tab=${t}]`);await p.waitForTimeout(150)};
// register donor
await login('Uji Baru','ujibaru@gmail.com');
await p.check('input[value=donor]'); await p.selectOption('#r-type','Kafe'); await p.fill('#r-org','Kafe Uji'); await p.fill('#r-wa','081234567890'); await p.selectOption('#r-dist','Gubeng'); await p.fill('#r-addr','Jl. Raya Gubeng No. 12, Surabaya'); await p.setInputFiles('#m-photo',file); await p.check('#r-agree'); await click('[data-form=register] button.block'); await p.waitForTimeout(500);
log('registered',await p.locator('.who b').innerText().catch(()=>'ERR '+errs.join()));
await shot('ringkasan-donor');
log('unggah dinonaktifkan',await p.locator('[data-act=add][disabled]').count()); await logout(); await login('Bagus Pratama','dapurarum.contoh@gmail.com');
await tab('etalase'); await click('[data-act=add]'); await p.waitForTimeout(200);
await p.fill('#p-name','Menu Uji'); await p.setInputFiles('#m-photo',file); await p.fill('#p-portions','8'); await p.fill('#p-hours','4');
log('default times',await p.inputValue('#p-ps'),await p.inputValue('#p-pe'),await p.inputValue('#p-ck'));
await click('[data-form=donation] button.block'); await p.waitForTimeout(300); log('tanpa ack:',(await p.locator('.error').allInnerTexts()).join('|'));
await shot('donasi-modal');
for (const b of await p.locator('input[name=safety]').all()) await b.check(); await p.check('input[name=allergens][value=Telur]'); await click('[data-form=donation] button.block'); await p.waitForTimeout(400);
log('listed',await p.locator('text=Sisa 8/8').count(),await toast());
await click('[data-act=undo]'); log('after undo',await p.locator('text=Sisa 8/8').count()); await logout();
// donor accept
await login('Bagus Pratama','dapurarum.contoh@gmail.com'); await tab('ringkasan'); await shot('ringkasan-donor2'); await tab('permohonan'); await shot('permohonan');
await click('[data-act=accept]'); await p.waitForTimeout(300); log('modal pin',await p.locator('.modal .pin b').innerText()); await click('.modal .x'); 
await tab('pantauan'); await shot('pantauan');
await tab('profil'); await shot('profil'); await p.fill('#pf-addr','Jl. Embong Malang No. 5, Surabaya').catch(()=>{}); 
await tab('arsip'); const dl=p.waitForEvent('download',{timeout:4000}); await click('[data-act=csv-donor]'); log('csv',(await dl).suggestedFilename()); await logout();
// receiver
await login('Pak Yusuf','rumahteduh.contoh@gmail.com'); await tab('ringkasan'); await shot('ringkasan-receiver'); log('locked btns',await p.locator('.food button:disabled').count()); await tab('tiket'); await shot('tiket');
const rc=await p.locator('[data-act=rcancel]').count(); log('rcancel btns',rc);
await tab('bukti'); await shot('bukti'); if(await p.locator('[data-act=upload2]').count()){await click('[data-act=upload2]'); await p.setInputFiles('#m-photo',file); await click('.modal button.block'); await p.waitForTimeout(400); log('foto2',await toast());}
await logout();
await login('Ibu Rahmawati','cahayaharapan.contoh@gmail.com'); await tab('rute'); await p.waitForTimeout(300); await shot('rute'); await tab('profil'); await shot('profil-receiver'); await logout();
await login('Sari Wulandari','rotipagi.contoh@gmail.com'); await tab('pantauan'); await p.fill('#pin-c4','5264').catch(()=>{}); await click('[data-form=pin][data-id=c4] button').catch(()=>{}); await p.waitForTimeout(300); log('pin',await p.locator('text=PIN cocok').count()); log('dcancel',await p.locator('[data-act=dcancel]').count()); await logout();
// admin via hash
await p.evaluate(()=>{location.hash='#kelola'}); await p.waitForTimeout(400);
await p.fill('#adm-code','KELOLA-SBY'); await click('[data-form=admin] button.block'); await p.waitForTimeout(400);
await shot('admin');
for(const t of ['verifikasi','audit','transaksi','wilayah','rekap']){await tab(t);await p.waitForTimeout(200);await shot(t);}
await tab('transaksi'); await p.fill('#tx-q','roti'); await p.waitForTimeout(200); log('tx rows roti',await p.locator('.tablewrap tbody tr, .tx').count());
await p.reload(); await p.waitForTimeout(500); log('persist session',await p.locator('.side.admin').count());
await p.setViewportSize({width:390,height:800});
for(const t of ['ringkasan','verifikasi','transaksi','wilayah','rekap']){await tab(t);log('overflow',t,await p.evaluate(()=>document.documentElement.scrollWidth));}
await shot('mobile-admin');
await logout(); await p.waitForTimeout(300); log('overflow landing',await p.evaluate(()=>document.documentElement.scrollWidth)); await shot('mobile');
await login('Pak Yusuf','rumahteduh.contoh@gmail.com'); await tab('jelajah'); await shot('mobile-jelajah'); log('overflow receiver',await p.evaluate(()=>document.documentElement.scrollWidth));
log('errors',errs); await b.close();})().catch(e=>{console.error(e.message);process.exit(1)});
