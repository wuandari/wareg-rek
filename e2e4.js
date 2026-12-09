const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1366,height:850}});
await ctx.route(/^https?:/,r=>r.abort());
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load/.test(m.text()))errs.push(m.text())});
await p.goto('file://'+__dirname+'/wareg-rek.html'); await p.waitForTimeout(800);
const shot=n=>p.screenshot({path:'/tmp/shot-'+n+'.png'}); const click=s=>p.click(s,{timeout:4000}); const log=(...a)=>console.log(...a);
const login=async(n,e)=>{await click('.topbar [data-act=auth]');await p.fill('#a-name',n);await p.fill('#a-email',e);await click('[data-form=auth] button');await p.waitForTimeout(350)};
const logout=async()=>{await click('[data-act=logout]');await p.waitForTimeout(200)};
const tab=async t=>{await click(`.nav [data-tab=${t}]`);await p.waitForTimeout(200)};
const toast=async()=>(await p.locator('.toast').allInnerTexts()).join('|');
// penerima: tiket dengan batas tiba, rute, tambah waktu
await login('Ibu Rahmawati','cahayaharapan.contoh@gmail.com'); await tab('tiket');
log('batas tiba',await p.locator('text=Batas tiba').count(),'gmaps',await p.locator('a[href*="google.com/maps/dir"]').count(),'osm',await p.locator('a[href*="openstreetmap.org/directions"]').count());
await shot('tiket');
await click('[data-act=extarr]'); await p.waitForTimeout(300); log('extend',await toast());
await tab('rute'); log('rute gmaps',await p.locator('a[href*="google.com/maps/dir"]').count()); await shot('rute');
// penerima menolak makanan: lapor (butuh PIN cocok) -> penyedia cocokkan PIN dulu
const pin=await (async()=>{await tab('tiket');return (await p.locator('.ticket .pin b').first().innerText())})();
await logout();
await login('Sari Wulandari','rotipagi.contoh@gmail.com'); await tab('pantauan');
log('batas tiba penyedia',await p.locator('text=Batas tiba penerima').count());
await p.fill('input[name=pin]',pin); await click('[data-form=pin] button'); await p.waitForTimeout(300); log('pin',await toast()); await logout();
await login('Ibu Rahmawati','cahayaharapan.contoh@gmail.com'); await tab('tiket');
await click('[data-act=foodrep]'); await p.fill('#m-reason','Berbau asam dan berlendir saat dibuka'); await click('.modal button.btn.block'); await p.waitForTimeout(300); log('lapor',await toast());
await logout();
await login('Sari Wulandari','rotipagi.contoh@gmail.com'); log('pemberitahuan',(await p.locator('.toast').allInnerTexts()).join('|').slice(0,160)); await tab('etalase'); await logout();
await click('[data-act=admin]').catch(()=>{});
await p.goto('file://'+__dirname+'/wareg-rek.html#kelola'); await p.waitForTimeout(500);
await p.fill('input[name=code]','KELOLA-SBY'); await click('[data-form=admin] button'); await p.waitForTimeout(400);
await tab('audit'); log('lapor pangan terlihat',await p.locator('text=Laporan keamanan pangan').count()); await shot('audit');
await click('[data-act=resolve][data-do=valid]'); await p.waitForTimeout(300); log('tindak',await toast());
log('errors',JSON.stringify(errs));
await b.close();})();
