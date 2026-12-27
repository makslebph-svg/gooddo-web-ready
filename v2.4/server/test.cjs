// Run against an isolated local deployment. No outgoing notifications.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gooddo-test-'));
const port=process.env.TEST_PORT||'34624';
const url='http://127.0.0.1:'+port+'/';
const server=spawn(process.execPath,['serve.mjs'],{cwd:path.resolve(process.argv[2]),env:{
  ...process.env,HOST:'127.0.0.1',PORT:port,GOODDO_DATA:dir,SMTP_HOST:'',TELEGRAM_BOT_TOKEN:'',TELEGRAM_CHAT_ID:''
}});
server.stderr.pipe(process.stderr);
let browser,db;
(async()=>{
  await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Server failed')})]);
  db=new DatabaseSync(path.join(dir,'gooddo.sqlite'),{readOnly:true});
  const rows=()=>db.prepare('SELECT * FROM leads').all();
  browser=await chromium.launch({channel:'chrome'});
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())});
  p.setDefaultTimeout(8000);
  async function shot(label) {
    if(process.env.SHOTS) await p.screenshot({path:path.join(process.env.SHOTS,label+'.jpg')});
  }
  const visit=async hash=>{
    await p.goto(url+'?v='+Date.now()+'#'+hash,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.documentElement.dataset.formsReady);
    await p.waitForTimeout(750);
  };
  async function fill(f,n) {
    await f.locator('[name=name]').fill('Тест '+n);
    await f.locator('[name=Phone]').fill('+7999000000'+n);
    await f.locator('.form-consent span').click({position:{x:7,y:7}});
    assert(await f.locator('[name=consent]').isChecked());
  }
  await visit('cases/show');
  const active=p.locator('.art[data-offset="0"]');
  const box=await active.boundingBox();
  const start=box.x+box.width*.6,top=box.y+box.height*.36;
  await p.mouse.move(start,top);
  await p.mouse.down();
  await p.mouse.move(start-110,top,{steps:10});
  await p.mouse.up();
  await p.waitForTimeout(500);
  const count=()=>p.locator('#carousel-count').innerText();
  assert.match(await count(),/^02/);
  await active.click();
  await p.click('#next');
  await p.waitForTimeout(450);
  await p.click('#project-source');
  const f=p.locator('#estimate-dialog form');
  const project=await f.locator('[name=Project]').inputValue();
  assert(project);
  await fill(f,1);
  await p.route('**/api/leads',async r=>{
    const ack=await r.fetch();
    assert(ack.ok());
    await r.abort();
  },{times:1});
  await f.locator('.t-submit').click();
  await f.locator('[data-state=error]').waitFor();
  await shot('error24');
  assert.equal(rows().length,1);
  assert.equal(rows()[0].project,project);
  assert.equal(await f.locator('[name=Phone]').inputValue(),'+79990000001');
  await f.locator('.t-submit').click();
  await f.locator('.js-successbox').waitFor();
  assert.equal(rows().length,1);
  await shot('success24');
  await p.keyboard.press('Escape');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(850);
  assert.match(await count(),/^03/);
  console.log('Project, mouse drag, retry, deduplication, modal return OK',project);
  await visit('clients');
  for(let i=0; i<6; i++) {
    await p.click('.review-next');
    assert.match(await p.locator('.review-counter').innerText(), new RegExp('^0'+((i+1)%6+1)));
  }
  await p.keyboard.press('PageDown');
  await p.waitForFunction(()=>location.hash==='#team');
  await visit('contacts');
  const c=p.locator('.final-project form');
  await fill(c,2);
  await c.locator('[name=email]').fill('demo@example.org');
  await p.setViewportSize({width:844,height:390});
  await p.waitForTimeout(450);
  await p.keyboard.press('PageDown');
  await p.waitForTimeout(500);
  assert.equal(await c.locator('[name=name]').inputValue(),'Тест 2');
  assert.equal(new URL(p.url()).hash,'#contacts');
  await shot('landscape24');
  await p.setViewportSize({width:390,height:844});
  await p.waitForTimeout(500);
  await p.route('**/api/leads',r=>r.abort(),{times:1});
  await c.locator('.t-submit').click();
  await c.locator('[data-state=error]').waitFor();
  assert.equal(rows().length,1);
  await c.locator('.t-submit').click();
  await c.locator('.js-successbox').waitFor();
  assert.equal(rows().length,2);
  assert.equal(rows()[1].email,'demo@example.org');
  await shot('contact24');
  assert.equal((await p.request.get(url+'leads.mjs')).status(),404);
  assert.equal((await p.request.post(url+'api/leads',{data:{}})).status(),422);
  assert.equal(rows().length,2);
  console.log('Contact, rotation, offline, validation OK',errors);
  assert.deepEqual(errors,[]);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  if(browser)await browser.close();
  db?.close();server.kill();
});
