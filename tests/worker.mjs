import assert from 'node:assert/strict';
import {setImmediate as tick} from 'node:timers/promises';
const event=()=>({addListener(fn){this.fire=fn}});
const removed=[], scripts=new Map();
const noop=async()=>{};
const panel='chrome-extension://test/panel.html';
let config={hosts:['pay.example'],mode:'guard'};
let enabled=['ads','placements'], dynamic=[], failSave=false;
const open=new Map([[1,{id:1,url:'https://news.example/watch'}],[2,{id:2,url:'https://pay.example/'}]]);
globalThis.chrome={
 storage:{local:{get:async()=>({config}),set:async data=>{
   if(failSave)throw Error('storage full');
   config=data.config;
 }}},
 declarativeNetRequest:{
   getEnabledRulesets:async()=>enabled,
   getDynamicRules:async()=>dynamic,
   updateDynamicRules:async({removeRuleIds,addRules})=>{
     assert.deepEqual(removeRuleIds,dynamic.map(r=>r.id));
     dynamic=addRules;
   },
   updateEnabledRulesets:async({enableRulesetIds=[],disableRulesetIds=[]})=>{
     enabled=enabled.filter(id=>!disableRulesetIds.includes(id)).concat(enableRulesetIds);
   }
 },
 runtime:{onInstalled:event(),onStartup:event(),onMessage:event(),id:'test',getURL:()=>panel},
 tabs:{onCreated:event(),get:async id=>{if(!open.has(id))throw Error('gone');return open.get(id)},
       remove:async id=>{removed.push(id);open.delete(id)}},
 webNavigation:{onCreatedNavigationTarget:event()},
 scripting:{
   getRegisteredContentScripts:async({ids}={})=>ids ? ids.map(x=>scripts.get(x)).filter(Boolean) : [...scripts.values()],
   registerContentScripts:async([s])=>{assert(!scripts.has(s.id));scripts.set(s.id,s)},
   updateContentScripts:async([s])=>{assert(scripts.has(s.id));scripts.set(s.id,s)},
   unregisterContentScripts:async({ids})=>ids.forEach(x=>scripts.delete(x))
 },
 contentSettings:{popups:{clear:noop,set:noop}},
 action:{setBadgeText:noop,setBadgeBackgroundColor:noop,getBadgeText:async()=>''}
};
await import('../extension/worker.js');
const send=(op,value)=>new Promise(resolve=>{
  assert.equal(chrome.runtime.onMessage.fire({op,value},{id:'test',url:panel},resolve),true);
});
for(const s of [
  {id:'legacy',js:['guard.js']},{id:'legacy-lock',js:['guard.js','links.js']},
  {id:'legacy-layers',js:['overlay.js']},{id:'legacy-player',js:['player.js']},
  {id:'legacy-ads',css:['filters/easylist.css','placements.css']},{id:'other',js:['other.js']}
]) scripts.set(s.id,s);
await chrome.runtime.onInstalled.fire();
assert.deepEqual([...scripts.keys()].sort(),['clearbrowse','clearbrowse-ads','clearbrowse-layers','clearbrowse-player','other']);
assert.deepEqual(config,{hosts:['pay.example'],mode:'guard'});
await chrome.runtime.onStartup.fire();
assert.equal(scripts.size,5);
assert.deepEqual((await send('read')).state.locks,[]);
assert.equal((await send('read')).state.blockAds,true);
assert(scripts.has('clearbrowse-ads'));
assert.equal((await send('lock','news.example')).unhealthy,false);
assert.deepEqual(scripts.get('clearbrowse-lock').matches,['*://news.example/*']);
function create(id,openerTabId,url){
  const t={id,openerTabId,url};open.set(id,t);chrome.tabs.onCreated.fire(t);
}
create(3,1,'about:blank');
create(4,1,undefined);
create(5,2,'about:blank');
create(6,undefined,'chrome://newtab/');
create(7,undefined,'https://other.example/');
create(8,1,'https://other.example/');
chrome.webNavigation.onCreatedNavigationTarget.fire({sourceTabId:1,sourceFrameId:9,tabId:7});
chrome.webNavigation.onCreatedNavigationTarget.fire({sourceTabId:1,sourceFrameId:0,tabId:8});
await tick();
if(open.has(3))open.get(3).url='https://other.example/';
assert.deepEqual(removed.sort(),[3,4,7,8]);
assert(open.has(1)&&open.has(2)&&open.has(5)&&open.has(6));
assert.equal((await send('unlock','news.example')).unhealthy,false);
assert.equal(scripts.has('clearbrowse-lock'),false);
create(9,1,'about:blank');
await tick();
assert(open.has(9));
assert.deepEqual(config.hosts,['pay.example']);
await send('allowAds','news.example');
assert.equal(dynamic.length,2);
assert.deepEqual(scripts.get('clearbrowse-ads').excludeMatches,['*://news.example/*']);
assert.deepEqual(config.hosts,['pay.example']);
failSave=true;
assert.match((await send('ads',false)).error,/storage full/);
assert.equal(dynamic.length,2);
assert.deepEqual(enabled,['ads','placements']);
assert(scripts.has('clearbrowse-ads'));
failSave=false;
await send('ads',false);
assert(!scripts.has('clearbrowse-ads'));
assert.deepEqual(enabled,[]);
assert.deepEqual(dynamic,[]);
enabled=['ads','placements']; // Static defaults return when the extension updates.
await chrome.runtime.onInstalled.fire();
assert.deepEqual(enabled,[]);
await send('mode','basic');
await send('ads',true);
assert.deepEqual(enabled,['ads','placements']);
assert.equal(dynamic.length,2);
assert(scripts.has('clearbrowse-ads')&&!scripts.has('clearbrowse'));
await send('blockAds','news.example');
assert.deepEqual(dynamic,[]);
assert.deepEqual(scripts.get('clearbrowse-ads').excludeMatches,[]);
assert(scripts.has('clearbrowse-player'));
open.set(10,{id:10,url:'https://supjav.com/watch'});
chrome.webNavigation.getFrame=async ({tabId,frameId})=>{
  assert.equal(tabId,10);
  return new Map([
    [1,{url:'https://lk1.supremejav.com/supjav.php',parentFrameId:0}],
    [2,{url:'https://evsishere.xyz/embed',parentFrameId:1}],
    [3,{url:'about:srcdoc',parentFrameId:2}],
    [4,{url:'https://evsishere.xyz.example.org/login',parentFrameId:0}]
  ]).get(frameId);
};
function fromFrame(tabId,sourceFrameId){
  create(tabId,10,'about:blank');
  chrome.webNavigation.onCreatedNavigationTarget.fire({sourceTabId:10,sourceFrameId,tabId});
}
for(const frame of [0,1,2,3,4,5])fromFrame(11+frame,frame);
await tick();
assert.deepEqual(removed.slice(4).sort(),[12,13,14]);
assert(open.has(10)&&open.has(11)&&open.has(15)&&open.has(16));
await send('allowAds','supjav.com');
assert(!scripts.has('clearbrowse-player'));
fromFrame(17,2);
await tick();
assert(open.has(17));
await send('blockAds','supjav.com');
await send('ads',false);
assert(!scripts.has('clearbrowse-player'));
fromFrame(18,3);
await tick();
assert(open.has(18));
console.log('Simulated worker update, blank popup, iframe, deduplication, unlock and allowlist passed.');
