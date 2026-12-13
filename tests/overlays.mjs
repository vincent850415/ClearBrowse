import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {overlayRegistration} from '../extension/rules.mjs';

const reg=overlayRegistration({mode:'guard',hosts:['allow.example']});
assert.deepEqual(reg.excludeMatches,['*://allow.example/*']);
assert.equal(reg.runAt,'document_start');
assert.equal(reg.world,'ISOLATED');
assert.equal(overlayRegistration({mode:'basic',hosts:[]}),null);
assert.deepEqual(overlayRegistration({mode:'basic',hosts:[],locks:['locked.example']}).matches,['*://locked.example/*']);
const js=readFileSync(new URL('../extension/overlay.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../extension/overlay.css',import.meta.url),'utf8');
assert(js.includes('data-clearbrowse-click-layer'));
assert(css.includes('[data-clearbrowse-click-layer="blocked"]'));
const styles=js.match(/const signature = \[([\s\S]*?)\]\.join/)[1];
for (const [,selector] of styles.matchAll(/'([^']+)'/g))assert(css.includes(selector));
let onChange,respond;
const manifest=JSON.parse(readFileSync(new URL('../extension/manifest.json',import.meta.url),'utf8'));
const runtime={id:'test',getURL:path=>'test://'+path,getManifest:()=>manifest,
  onMessage:{addListener(fn){respond=fn}}};
const context={chrome:{runtime},innerWidth:1864,innerHeight:893,location:{hostname:'source.example'},
  document:{documentElement:null},getComputedStyle:el=>el.computed,
  MutationObserver:class {constructor(fn){onChange=fn} observe(){}}
};
vm.runInNewContext(js,context);
function node(tag,{width=1864,height=949,alpha=1,hit=false,src=null,domain='ad.example'}={}){
  const attrs=new Map(),styles=new Map();
  if(src)attrs.set('src',src);
  const el={localName:tag,nodeType:1,isConnected:true,childElementCount:0,hostname:domain,protocol:'https:',textContent:'',
    id:'container-0123456789abcdefabcd',classList:{contains:x=>x===el.id},
    hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k)??null,setAttribute:(k,v)=>attrs.set(k,v),
    matches:s=>s.includes('--rdata')?hit:tag==='iframe'||tag==='a',querySelectorAll:()=>[],
    computed:{position:'fixed',zIndex:'2147483647',opacity:String(alpha)},
    getBoundingClientRect:()=>({left:0,top:0,right:width,bottom:height}),
    style:{getPropertyValue:k=>styles.get(k),getPropertyPriority:()=> 'important',setProperty:(k,v)=>styles.set(k,v)}
  };return el;
}
function add(...nodes){onChange([{type:'childList',addedNodes:nodes}])}
function anchor(parent,opts){
  const a=node('a',opts);a.parentElement=parent;
  parent.childElementCount=1;parent.firstElementChild=a;return a;
}
const hidden=el=>el.style.getPropertyValue('display')==='none';
const clickBox=node('div',{alpha:.01,hit:true});
const frame=node('iframe',{width:1849,height:893,hit:true});
add(anchor(clickBox),frame);
assert(hidden(clickBox)&&hidden(frame));
const counter=()=>{let n;respond({op:'layers'},{id:'test',url:'test://panel.html'},r=>n=r.blocked);return n};
assert.equal(counter(),2);
frame.style.setProperty('display','block');
onChange([{type:'attributes',target:frame}]);
assert(hidden(frame));assert.equal(counter(),2);
const late=node('div',{alpha:.02});add(anchor(late));assert(hidden(late));
const alt=node('iframe',{src:'about:blank'});add(alt);assert(hidden(alt));
for (const item of [node('iframe',{src:'https://login.example/'}),node('iframe',{width:300,height:250})]){
  add(item);assert(!hidden(item));
}
const normal=node('div'), small=node('div',{alpha:.01,width:150}), own=node('div',{alpha:.01});
add(anchor(normal),anchor(small),anchor(own,{domain:'source.example'}));
assert(!hidden(normal)&&!hidden(small)&&!hidden(own));
assert.equal(counter(),4);
console.log('Simulated overlays, reinsertion, ordinary links, legitimate iframe and allowlist passed.');
