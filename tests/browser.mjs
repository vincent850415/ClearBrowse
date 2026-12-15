// Optional integration test. Requires Playwright and its Chromium installation.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {cpSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const source=fileURLToPath(new URL('../extension',import.meta.url));
const html=readFileSync(new URL('ad-demo.html',import.meta.url),'utf8');
const hits=[];
const server=createServer((req,res)=>{
  hits.push(req.url);
  res.setHeader('Cache-Control','no-store');
  if(req.url.endsWith('.js')){
    res.setHeader('Content-Type','application/javascript');
    return res.end('window.scriptLoaded=true;');
  }
  res.setHeader('Content-Type','text/html;charset=utf-8');
  if(req.url==='/watch')return res.end('<div id="dz_video"><div id="player-wrap"><div class="play-ad">X</div>'+
    '<button>Play</button></div></div><iframe id="video" width="720" height="410" src="'+origin('lk1.supremejav.com')+'/supjav.php"></iframe>');
  if(req.url==='/supjav.php')return res.end('<iframe width="690" height="385" src="'+origin('evsishere.xyz')+'/embed"></iframe>');
  if(req.url==='/embed'){
    res.setHeader('Content-Security-Policy',"img-src 'none'");
    return res.end(readFileSync(new URL('player-demo.html',import.meta.url)));
  }
  if(req.url==='/popup')return res.end('local popup');
  if(req.url==='/catalog')return res.end(`<!doctype html>
    <style>.items > article.item.krx-landscape-item {display:block !important}</style>
    <section class="items">
      <article class="item krx-landscape-item dp-ad-item" data-dp-ad="1"><a href="/?movies=1">廣告</a></article>
      <article class="item krx-landscape-item"><a href="/?movies=1">一般連結</a></article>
      <article class="item dp-ad-item" data-dp-ad="0">一般卡片</article>
    </section>
    <div class="krx-banners" data-banner-id="1"><template data-krx-device="mobile"></template>橫幅</div>
    <div class="krx-banners" data-banner-id="2">公告</div>
    <ul><li class="menu-item"><a href="https://go.mayzaent.com/smartpop/demo">推廣</a></li>
        <li class="menu-item"><a href="/genre/korea/">分類</a></li></ul>
    <a class="wp-bottom-menu-item" href="https://go.mayzaent.com/smartpop/demo">推廣</a>
    <a class="wp-bottom-menu-item" href="https://go.mayzaent.com/help">說明</a>`);
  if(req.url==='/frame')return res.end('<div class="ad-slot">test</div><p>frame</p>');
  if(req.url==='/layers')return res.end(readFileSync(new URL('layer-demo.html',import.meta.url)));
  res.end(html+'<script src="/app.js"></script><script src="http://cdn.adnxs.com:'+server.address().port+
    '/vendor.js"></script><iframe src="/frame"></iframe>');
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin=host=>'http://'+host+':'+server.address().port;
let context;
const extension=mkdtempSync(join(tmpdir(),'clearbrowse-test-'));
try {
  cpSync(source,extension,{recursive:true,filter:path=>basename(path)!=='_metadata'});
  context=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,args:[
    '--disable-extensions-except='+extension,'--load-extension='+extension,'--no-proxy-server',
    '--disable-background-timer-throttling','--disable-renderer-backgrounding',
    '--host-resolver-rules=MAP *.test 127.0.0.1, MAP cdn.adnxs.com 127.0.0.1, MAP supjav.com 127.0.0.1, MAP lk1.supremejav.com 127.0.0.1, MAP evsishere.xyz 127.0.0.1, MAP * ~NOTFOUND'
  ]});
  const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker',{timeout:10000});
  const page=context.pages()[0];
  context.setDefaultTimeout(6000);
  const manifest=await worker.evaluate(()=>chrome.runtime.getManifest());
  assert.equal(manifest.name,'ClearBrowse 淨覽');
  assert.equal(manifest.action.default_title,manifest.name);
  await worker.evaluate(async()=>{
    for(let i=0;i<100;i++){
      if((await chrome.scripting.getRegisteredContentScripts()).some(s=>s.id==='clearbrowse'))return;
      await new Promise(r=>setTimeout(r,50));
    }
    throw Error('Content scripts did not register');
  });
  const matches=(url,type,initiator='https://news.test')=>worker.evaluate(async request=>
    (await chrome.declarativeNetRequest.testMatchOutcome(request)).matchedRules.length>0,
    {url,type,initiator});
  assert(await matches('https://pagead2.googlesyndication.com/client','xmlhttprequest'));
  assert(await matches('https://static.adnxs.com/resource','sub_frame'));
  assert(!await matches('https://static.adnxs.com/resource','main_frame'));
  assert(!await matches('https://adnxs.com.example.org/','script'));
  assert(!await matches('https://static.dable.io/demo','script','https://dable.io'));
  assert(await matches('https://static.dable.io/demo','script'));
  assert(await matches('https://ultrasrvio.com/l/vendor.core.js','script','https://supjav.com'));
  assert(!await matches('https://ultrasrvio.com/l/vendor.core.js','script'));
  assert(!await matches('https://evsishere.xyz/embed','main_frame','https://supjav.com'));
  assert(!await matches('https://lk1.supremejav.com/supjav.php','sub_frame'));
  assert(!await matches('https://lk1.supremejav.com/supjav.php','sub_frame','https://supjav.com'));
  const catalog='https://krx18.com';
  const rotating='https://0123456789.abcde12345.com/0123456789abcdef0123456789abcdef.js';
  for(const url of [rotating,'https://oc.trifledloto.com/demo/161496']){
    assert(await matches(url,'script',catalog));
    assert(!await matches(url,'script'));
    assert(!await matches(url,'main_frame',catalog));
    assert(!await matches(url,'xmlhttprequest',catalog));
  }
  assert(!await matches(rotating.replace('0123456789.', 'static.'),'script',catalog));
  assert(!await matches(rotating.replace(/\/\w+\.js$/, '/app.js'),'script',catalog));
  assert(!await matches(catalog+'/?movies=1','main_frame',catalog));
  async function checkCatalog(blocked){
    await page.goto(origin('news.test')+'/catalog');
    const ads=page.locator('[data-dp-ad="1"]');
    await ads.evaluate(card=>card.after(card.cloneNode(true)));
    assert.equal(await ads.count(),2);
    assert.equal(await page.locator('[data-dp-ad="1"]:visible').count(),blocked?0:2);
    for(const selector of ['[data-banner-id="1"]','li:first-child','a.wp-bottom-menu-item:first-of-type']){
      assert.equal(await page.locator(selector).isVisible(),!blocked,selector);
    }
    for(const text of ['一般卡片','公告','分類','說明'])assert(await page.getByText(text).isVisible());
    await page.getByText('一般連結').click();
    assert.equal(page.url(),origin('news.test')+'/?movies=1');
  }
  await checkCatalog(true);
  async function check(blocked,host='news.test'){
    hits.length=0;
    await page.goto(origin(host));
    await page.waitForSelector('[data-ad-slot]',{state:'attached'});
    for(const selector of ['.ad-slot','#div-gpt-ad-demo','.ad-leaderboard','[data-ad-slot]']) {
      assert.equal(await page.locator(selector).isVisible(),!blocked,host+' '+selector);
    }
    assert.equal(await page.frameLocator('iframe').locator('div').isVisible(),!blocked);
    assert(await page.locator('#reader').isVisible());
    await page.locator('button').click();
    assert.equal(await page.locator('button').innerText(),'按鈕正常');
    assert(hits.includes('/app.js'));
    for(const url of ['/ads/demo.js','/vendor.js'])assert.equal(hits.includes(url),!blocked,url);
  }
  await check(true);
  // Load the actual panel in a background tab so its active tab is the test page.
  const opened=context.waitForEvent('page');
  await worker.evaluate(()=>chrome.tabs.create({url:chrome.runtime.getURL('panel.html'),active:false}));
  const panel=await opened;
  await panel.locator('#siteAds[aria-checked=true]:enabled').waitFor();
  assert.equal(await panel.title(),manifest.name);
  assert.equal(await panel.locator('header strong').textContent(),manifest.name);
  const sizes=await panel.evaluate(async()=>{
    const {action,icons}=chrome.runtime.getManifest();
    const logo=document.querySelector('header img');
    await logo.decode();
    if (logo.width!==32 || logo.height!==32) throw Error('Unexpected panel icon size');
    const sizes=new Set();
    for (const [size,file] of [...Object.entries(icons),...Object.entries(action.default_icon)]) {
      const img=new Image();
      img.src=chrome.runtime.getURL(file);
      await img.decode();
      if (img.naturalWidth!==Number(size) || img.naturalHeight!==Number(size)) throw Error(file+' has incorrect dimensions');
      sizes.add(Number(size));
    }
    return [...sizes].sort((a,b)=>a-b);
  });
  assert.deepEqual(sizes,[16,20,24,32,40,48,64,128]);
  async function fitsPopup(){
    const size=await panel.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight]);
    assert(size[0]<=380 && size[1]<=600,'Unexpected popup size '+size.join('x'));
  }
  await fitsPopup();
  assert.match(await panel.locator('#layers').innerText(),/0 個遮罩/);
  assert.equal(await panel.locator('#host').innerText(),'news.test');
  assert.equal(await panel.locator('#status').innerText(),'防護中');
  const click=async selector=>{
    await panel.locator(selector).click();
    await panel.locator('main[aria-busy=false]').waitFor();
  };
  async function edit(selector){
    await click(selector);
    assert.match(await panel.locator('#notice').innerText(),/已儲存/);
  }
  await edit('#siteAds');
  assert(await panel.locator('#reload').isVisible());
  assert.equal(await panel.locator('#siteAds').getAttribute('aria-checked'),'false');
  await fitsPopup();
  await checkCatalog(false);
  await check(false);
  assert(await page.evaluate(()=>window.open('about:blank')===null));
  await check(true,'sub.news.test');
  await check(true,'news.test.evil.test');
  await check(false);
  await edit('#siteAds');
  await check(true);
  await click('#settings');
  assert((await panel.locator('#version').innerText()).includes('v'+manifest.version));
  await edit('#ads');
  await fitsPopup();
  await click('#manage');
  assert(await panel.locator('#siteAds').isDisabled());
  await check(false);
  await click('#settings');
  await edit('#ads');
  await edit('[data-mode=basic]');
  await check(true);
  // Basic mode excludes guard.js. A genuine target=_blank click must still
  // fail in the protected frame, including its popup-enabled srcdoc child.
  const player=page.frameLocator('#video').frameLocator('iframe');
  const popups=[];
  const record=popup=>popups.push(popup);
  context.on('page',record);
  hits.length=0;
  const embedResponse=page.waitForResponse(origin('evsishere.xyz')+'/embed');
  await page.goto(origin('supjav.com')+'/watch');
  const csp=(await embedResponse).headers()['content-security-policy'];
  assert.match(csp,/img-src 'none'/);
  assert.doesNotMatch(csp,/sandbox/);
  assert(!await page.locator('.play-ad').isVisible());
  assert(await page.locator('#player-wrap button').isVisible());
  for(const kind of ['confirm','close']){
    await player.locator('#'+kind).waitFor({state:'attached'});
    assert(!await player.locator('#'+kind).isVisible());
    assert(!await player.locator('#shield').isVisible());
    await player.locator('#control').click();
  }
  assert.equal(await player.locator('#control').innerText(),'2');
  assert(await player.locator('#normal').isVisible());
  await player.locator('#newtab').click();
  await player.frameLocator('#normal').locator('a').click();
  await player.locator('#open').click();
  assert.equal(await player.locator('#open').innerText(),'blocked');
  await player.locator('#form').click();
  await player.locator('#same').click();
  assert.equal(await player.locator('#same').evaluate(a=>a.ownerDocument.location.hash),'#settings');
  await page.goto(origin('news.test')+'/watch');
  assert.equal(popups.length,0);
  assert(!hits.includes('/popup'));
  // The same player embedded by an unrelated site retains its normal links.
  const openedTab=context.waitForEvent('page');
  await player.locator('#newtab').click();
  await (await openedTab).close();
  context.off('page',record);
  await page.goto(origin('news.test'));
  await edit('[data-mode=guard]');
  await click('#manage');
  await edit('#toggle');
  assert(await panel.locator('#lock').isDisabled());
  await check(true);
  await edit('#toggle');
  await edit('#lock');
  assert(await panel.locator('#toggle').isDisabled());
  await click('#manage');
  await click('[data-list=locks]');
  assert.equal(await panel.locator('li').count(),1);
  await edit('li button');
  await click('[data-list=adExceptions]');
  await panel.locator('input').fill('https://Shop.Example.com/demo');
  await edit('form button');
  assert.match(await panel.locator('li').innerText(),/shop.example.com/);
  await panel.locator('input').fill('shop.example.com');
  await click('form button');
  assert.match(await panel.locator('#notice').innerText(),/已在清單/);
  await edit('li button');
  await click('[data-list=hosts]');
  await panel.locator('input').fill('*.test');
  await click('form button');
  assert.match(await panel.locator('#notice').innerText(),/完整網域/);
  await click('#manage');
  assert(await panel.locator('#reload').isVisible());
  await click('#manage');
  await panel.locator('input').fill('pay.test');
  await edit('form button');
  await edit('li button');
  assert(await panel.locator('#empty').isVisible());
  await click('#manage');
  assert(await panel.locator('#toggle').isEnabled());
  assert(await panel.locator('#lock').isEnabled());
  await page.goto(origin('news.test')+'/layers');
  await page.getByText(/已隱藏 2 \/ 2/).waitFor();
  await page.locator('button').click();
  assert.equal(await page.locator('button').innerText(),'正常按鈕可用');
  await click('#reload');
  assert.match(await panel.locator('#notice').innerText(),/分頁已變更/);
  await panel.reload();
  await panel.locator('#host').waitFor();
  assert.match(await panel.locator('#layers').innerText(),/2 個遮罩/);
  const longHost='a-long-subdomain-for-the-toolbar.example-store.test';
  await page.goto(origin(longHost));
  await panel.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await panel.reload();
  await panel.locator('#host').waitFor();
  assert.equal(await panel.locator('#host').innerText(),longHost);
  await fitsPopup();
  await panel.locator('#settings').press('Enter');
  assert(await panel.locator('#global h1').evaluate(el=>document.activeElement===el));
  await panel.locator('#manage').press('Enter');
  assert(await panel.locator('#settings').evaluate(el=>document.activeElement===el));
  await page.goto('about:blank');
  await panel.reload();
  await panel.locator('#unsupported').waitFor();
  assert(!await panel.locator('#home').isVisible());
  await click('#manage');
  await click('#manage');
  assert(await panel.locator('#global').isVisible());
  await edit('#ads');
  assert(!await panel.locator('#reload').isVisible());
  await fitsPopup();
  console.log('Chromium '+context.browser().version()+': panel navigation, lists, ad blocking, nested player, exceptions, overlays passed.');
} finally {
  server.close();
  await context?.close();
  rmSync(extension,{recursive:true,force:true,maxRetries:3});
}
