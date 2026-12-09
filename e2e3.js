const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1366,height:850}});
await ctx.route(/^https?:/,r=>r.abort());
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|Failed to load/.test(m.text()))errs.push(m.text())});
await p.goto('file://'+__dirname+'/wareg-rek.html'); await p.waitForTimeout(800);
const shot=n=>p.screenshot({path:'shot-'+n+'.png'}); const click=s=>p.click(s,{timeout:4000}); const log=(...a)=>console.log(...a);
const login=async(n,e)=>{await click('.topbar [data-act=auth]');await p.fill('#a-name',n);await p.fill('#a-email',e);await click('[data-form=auth] button');await p.waitForTimeout(350)};
const logout=async()=>{await click('[data-act=logout]');await p.waitForTimeout(200)};
const tab=async t=>{await click(`.nav [data-tab=${t}]`);await p.waitForTimeout(150)};
const toast=async()=>(await p.locator('.toast').allInnerTexts()).join('|');
// bantuan tanpa login
await click('[data-act=help]:visible'); await p.waitForTimeout(200); log('faq',await p.locator('.modal details').count(),'| tanpa form',await p.locator('[data-form=ticket]').count()); await shot('bantuan-tamu'); await click('.modal .x');
// unggah ulang (Dapur Arum punya Kue Basah Hantaran yang sudah habis)
await login('Bagus Pratama','dapurarum.contoh@gmail.com'); await tab('etalase'); log('tombol ulang',await p.locator('[data-act=reuse]').count()); await shot('etalase-ulang');
await p.locator('[data-act=reuse]').first().click(); await p.waitForTimeout(250); log('nama terisi',await p.inputValue('#p-name'),'| foto wajib?',await p.locator('#m-photo[required]').count());
await shot('unggah-ulang'); for (const b of await p.locator('input[name=safety]').all()) await b.check(); await click('[data-form=donation] button.block'); await p.waitForTimeout(400); log('hasil',await toast()); await logout();
// pesan ke pengelola
await login('Pak Yusuf','rumahteduh.contoh@gmail.com'); await click('[data-act=help]:visible'); await p.waitForTimeout(200);
await p.fill('#t-message','pendek'); await click('[data-form=ticket] button.block'); await p.waitForTimeout(250); log('err pendek:',await p.locator('.modal .error').innerText());
await p.fill('#t-message','Mohon dibantu, kami ingin tahu status verifikasi akun kami.'); await click('[data-form=ticket] button.block'); await p.waitForTimeout(400); log('kirim',await toast(),'| daftar pesan',await p.locator('.modal h3:has-text("Pesan Anda")').count()); await shot('bantuan-pesan'); await click('.modal .x'); await logout();
await p.evaluate(()=>{location.hash='#kelola'}); await p.waitForTimeout(400); await p.fill('#adm-code','KELOLA-SBY'); await click('[data-form=admin] button.block'); await p.waitForTimeout(400);
await tab('pesan'); await shot('admin-pesan'); log('pesan terbuka',await p.locator('[data-form=reply]').count());
await p.fill('[data-form=reply] textarea','Sedang kami tinjau, mohon tunggu ya.'); await p.locator('[data-form=reply] button').click(); await p.waitForTimeout(400); log('balas',await toast()); await logout();
await login('Pak Yusuf','rumahteduh.contoh@gmail.com'); await click('[data-act=help]:visible'); await p.waitForTimeout(200); log('balasan terlihat',await p.locator('.modal:has-text("Sedang kami tinjau")').count()); await click('.modal .x'); await logout();
// hapus akun (Rani, mahasiswa)
await login('Rani Putri','ranimhs.contoh@gmail.com'); await tab('profil'); await shot('profil-hapus'); await click('[data-act=delacc-ask]'); await p.fill('#m-confirm','salah'); await click('[data-form=delacc] button'); await p.waitForTimeout(250); log('err hapus:',await p.locator('.modal .error').innerText());
await p.fill('#m-confirm','HAPUS'); await click('[data-form=delacc] button'); await p.waitForTimeout(500); log('setelah hapus',await toast(),'| tombol masuk',await p.locator('.topbar [data-act=auth]').count());
await login('Rani Putri','ranimhs.contoh@gmail.com'); log('login lama -> daftar',await p.locator('[data-form=register]').count());
await p.setViewportSize({width:390,height:800}); await p.reload(); await p.waitForTimeout(400); log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth)); await click('[data-act=help]:visible'); await p.waitForTimeout(200); await shot('mobile-bantuan'); log('overflow modal',await p.evaluate(()=>document.documentElement.scrollWidth));
log('errors',errs); await b.close();})().catch(e=>{console.error(e.message);process.exit(1)});
