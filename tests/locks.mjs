import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {change,registration,lockRegistration} from '../extension/rules.mjs';
import {closeLockedTarget} from '../extension/target.mjs';

const old = {mode:'guard',hosts:['pay.example']};
const locked=change(old,{op:'lock',value:'news.example'});
assert.deepEqual(locked.locks,['news.example']);
assert.deepEqual(locked.hosts,old.hosts);
assert.deepEqual(registration(locked).excludeMatches,['*://pay.example/*','*://news.example/*']);
assert.deepEqual(lockRegistration(locked).matches,['*://news.example/*']);
const basic=change(locked,{op:'mode',value:'basic'});
assert.equal(registration(basic),null);
assert.deepEqual(lockRegistration(basic).js,['guard.js','links.js']);
const unlocked=change(locked,{op:'unlock',value:'news.example'});
assert.equal(lockRegistration(unlocked),null);
const allow=change(locked,{op:'add',value:'news.example'});
assert.deepEqual(allow.locks,[]);
assert.deepEqual(allow.hosts,['news.example','pay.example']);
assert.deepEqual(change(allow,{op:'lock',value:'news.example'}),locked);

const target={sourceTabId:4,sourceFrameId:0,tabId:12};
async function reported(event=target,state=locked,url='https://news.example/watch',props={}) {
  const removed=[];
  const tabs={
    async get(id) {
      if(id===4)return {id,url,incognito:false};
      assert.equal(id,12);
      return {id,pinned:false,incognito:false,...props};
    },
    async remove(id){ removed.push(id) }
  };
  await closeLockedTarget(event,async()=>state,tabs);
  return removed;
}
assert.deepEqual(await reported(),[12]);
assert.deepEqual(await reported({...target,sourceFrameId:20}),[12]);
assert.deepEqual(await reported(target,unlocked),[]);
assert.deepEqual(await reported(target,old),[]);
assert.deepEqual(await reported(target,allow),[]);
assert.deepEqual(await reported(target,{...locked,hosts:['news.example']}),[]);
for(const url of ['https://pay.example','https://sub.news.example','https://news.example.test','chrome://extensions','about:blank'])
  assert.deepEqual(await reported(target,locked,url),[]);
for(const ev of [{tabId:4},{sourceTabId:-1},{tabId:null}])
  assert.deepEqual(await reported({...target,...ev}),[]);
for(const props of [{pinned:true},{incognito:true},{id:3}])
  assert.deepEqual(await reported(target,locked,undefined,props),[]);

// Synthetic document with one real click listener and a detached anchor.
let clicks=0,listener;
class HTMLElement { click(){clicks++} }
class HTMLAnchorElement extends HTMLElement {
  constructor(target){super();this.target=target}
  hasAttribute(k){return k==='href'}
  getAttribute(k){return k==='target'?this.target:null}
}
const window={open:()=>42,addEventListener(type,fn){if(type==='click')listener=fn}};
vm.runInNewContext(readFileSync(new URL('../extension/guard.js',import.meta.url),'utf8'),
 {window,HTMLElement,HTMLAnchorElement,HTMLAreaElement:class extends HTMLElement{}});
const link=new HTMLAnchorElement('_blank');
link.click();
assert.equal(clicks,0);
new HTMLAnchorElement('_self').click();
new HTMLElement().click();
assert.equal(clicks,2);
for(const isTrusted of [false,true]){
 let canceled=false;
 listener({isTrusted,composedPath:()=>[link],preventDefault(){canceled=true}});
 assert.equal(canceled,!isTrusted);
}
assert.equal(window.open('about:blank'),null);
assert.equal(window.open('about:blank','_self'),42);
console.log('Lock rules, simulated navigation events and click tests passed.');
