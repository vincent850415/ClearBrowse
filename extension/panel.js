import {hostOf} from './rules.mjs';

const $=selector=>document.querySelector(selector);
const version='v'+chrome.runtime.getManifest().version;
const modeNames={basic:'標準',guard:'加強',strict:'嚴格'};
const lists={
  hosts:{add:'add', remove:'remove', empty:'尚未放行任何網站的彈窗', hint:'只加入信任的網域。放行彈窗會解除該站的新分頁鎖定。'},
  adExceptions:{add:'allowAds', remove:'blockAds', empty:'尚未放行任何網站的廣告', hint:'放行廣告後，網站的彈窗和新分頁設定維持不變。'},
  locks:{add:'lock', remove:'unlock', empty:'尚未鎖定任何網站', hint:'鎖定會取消彈窗放行，並關閉該站開出的所有新分頁，包含登入與付款。'}
};
let current,host='',state,busy=false,view='home',category='hosts';
let pending=false,unhealthy=false,layerCount=null,previousFocus;

const modeButtons=document.querySelectorAll('[data-mode]');
const listButtons=document.querySelectorAll('[data-list]');
const categoryName=()=>$('.filters [aria-pressed=true]').firstChild.textContent;
const domainInput=$('input');
const siteEnabled=()=>!state.hosts.includes(host) && (state.mode!=='basic' || state.locks.includes(host));

function notify(text='',{error=false,retry=false,reload=false}={}) {
  $('.notice').hidden=!text;
  $('.notice').classList.toggle('error',error);
  $('#notice').textContent=text;
  $('#reload').hidden=!reload || !host;
  $('#retry').hidden=!retry;
}
function setSwitch(id,on,description,disabled=false) {
  const button=$(id);
  button.setAttribute('aria-checked',String(on));
  button.setAttribute('aria-disabled',String(disabled));
  button.disabled=disabled;
  button.querySelector('small').textContent=description;
}
function drawSite() {
  const allowed=state.hosts.includes(host);
  const locked=state.locks.includes(host);
  const adsOn=state.blockAds && !state.adExceptions.includes(host);
  const missing=siteEnabled() && layerCount===null && !pending;
  const [label,tone]=unhealthy?['設定異常','issue']:
    pending?['待重新載入','pending']:
    missing?['遮罩防護未就緒','issue']:
    allowed && !adsOn?['本站已放行','off']:
    allowed || !adsOn?['部分防護','partial']:
    locked?['已鎖定新分頁','on']:['防護中','on'];
  $('.hero').dataset.tone=tone;
  $('#status').textContent=label;
  $('#host').textContent=host;
  $('#host').classList.toggle('long',host.length>17);
  $('#host').classList.toggle('wide',host.length>42);
  if (pending) {
    const popups=locked?'新分頁已鎖定':allowed?'放行彈窗':modeNames[state.mode]+'模式';
    $('#layers').textContent=popups+' · '+(adsOn?'攔截廣告':'放行廣告');
  } else {
    $('#layers').textContent=!siteEnabled()?'遮罩攔截未開啟':
      missing?'請檢查網站存取權':'本頁已攔截 '+layerCount+' 個遮罩';
  }
  setSwitch('#siteAds',adsOn,!state.blockAds?'請先在全域設定開啟廣告攔截':
    adsOn?'阻擋廣告請求並隱藏版位':'已放行本站廣告',!state.blockAds);
  setSwitch('#toggle',!allowed,locked?'解除新分頁鎖定後即可調整':
    allowed?'已允許本站開啟彈窗':state.mode==='basic'?'使用瀏覽器內建的彈窗攔截':
    state.mode==='strict'?'同時攔截另開分頁的連結與表單':'阻擋程式彈窗與全頁遮罩',locked);
  setSwitch('#lock',locked,allowed?'請先開啟本站彈窗攔截':
    locked?'已鎖定，包含登入與付款分頁':'也會關閉正常的登入與付款分頁',allowed);
  $('#summary').textContent=(state.blockAds?'廣告攔截開啟':'廣告攔截關閉')+' · '+modeNames[state.mode]+'模式';
}

function drawGlobal() {
  $('#unsupported').hidden=!!host;
  $('#version').textContent='ClearBrowse 淨覽 '+version;
  setSwitch('#ads',state.blockAds,state.blockAds?'套用至所有未放行廣告的網站':'所有網站已關閉，放行清單仍會保留');
  for (const button of modeButtons) button.setAttribute('aria-pressed',String(button.dataset.mode===state.mode));
}
function drawList() {
  for (const button of listButtons) {
    button.setAttribute('aria-pressed',String(button.dataset.list===category));
    button.querySelector('span').textContent=state[button.dataset.list].length;
  }
  const list=lists[category];
  $('#listHint').textContent=list.hint;
  $('form button').setAttribute('aria-label','新增至'+categoryName()+'清單');
  $('#empty').hidden=state[category].length>0;
  $('#empty b').textContent=list.empty;
  $('ul').setAttribute('aria-label',categoryName()+'清單');
  $('ul').replaceChildren(...state[category].map(domain=>{
    const li=document.createElement('li');
    const button=document.createElement('button');
    button.textContent=category==='locks'?'解鎖':'移除';
    button.setAttribute('aria-label',button.textContent+' '+domain);
    button.onclick=()=>request(list.remove,domain);
    li.append(domain,button);
    return li;
  }));
}
function draw() {
  $('#loading').hidden=true;
  for (const name of ['home','global','lists']) $('#'+name).hidden=view!==name;
  const back=view!==(host?'home':'global');
  $('#manage use').setAttribute('href','symbols.svg#'+(back?'back':'list'));
  $('#manage span').textContent=back?'返回':'網站清單';
  $('#manage').disabled=false;
  if (view==='home') drawSite();
  if (view==='global') drawGlobal();
  if (view==='lists') drawList();
}
function navigate(to) {
  if (busy || !state) return;
  const returning=to===(host?'home':'global');
  if (!returning) previousFocus=document.activeElement;
  view=to;
  draw();
  feedback();
  window.scrollTo(0,0);
  if (returning) previousFocus?.focus({preventScroll:true});
  else {
    const title=$('#'+view+' h1');
    title.tabIndex=-1;
    title.focus({preventScroll:true});
  }
}

async function readPage() {
  if (!host) return;
  if (siteEnabled()) {
    try {
      const result=await chrome.tabs.sendMessage(current.id,{op:'layers'},{frameId:0});
      layerCount='v'+result?.version===version && Number.isInteger(result.blocked)?result.blocked:null;
    } catch { layerCount=null }
  }
  const actual=await chrome.contentSettings.popups.get({primaryUrl:current.url});
  unhealthy ||= (actual.setting==='allow')!==state.hosts.includes(host);
}
function feedback(saved=false) {
  if (unhealthy) return notify('規則未生效，請檢查權限或其他擴充功能。',{error:true,retry:true});
  if (pending) return notify('已儲存，重新載入此頁後生效。',{reload:true});
  if (view==='home' && siteEnabled() && layerCount===null)
    return notify('未偵測到遮罩防護，請重整網頁。',{error:true,reload:true});
  notify(saved?'已儲存，請重整相關網頁。':'');
}

async function request(op,value) {
  if (busy) return;
  busy=true;
  domainInput.readOnly=true;
  $('main').setAttribute('aria-busy','true');
  try {
    if (!current) {
      [current]=await chrome.tabs.query({active:true,currentWindow:true});
      host=/^https?:\/\//i.test(current?.url)?hostOf(current.url):'';
      if (!host) view='global';
    }
    const result=await chrome.runtime.sendMessage({op,value});
    if (result.error) {
      unhealthy ||= result.unhealthy;
      if (unhealthy && state) draw();
      return notify(result.error,{error:true,retry:unhealthy});
    }
    state=result.state;
    unhealthy=result.unhealthy;
    if (op==='read' || op==='retry') {
      await readPage();
      if (op==='retry' && host && !unhealthy) pending=true;
    } else {
      if (view==='lists' && op===lists[category].add) domainInput.value='';
      if (host && (op==='mode' || op==='ads' || hostOf(value)===host)) pending=true;
    }
    draw();
    feedback(op!=='read');
  } catch {
    unhealthy=true;
    if (state) draw();
    else $('#loading').hidden=true;
    notify('無法讀取設定，請重試或重新載入擴充功能。',{error:true,retry:true});
  } finally {
    busy=false;
    domainInput.readOnly=false;
    $('main').setAttribute('aria-busy','false');
  }
}

$('#manage').onclick=()=>navigate(view===(host?'home':'global')?'lists':(host?'home':'global'));
$('#settings').onclick=()=>navigate('global');
$('#toggle').onclick=()=>request(state.hosts.includes(host)?'remove':'add',host);
$('#ads').onclick=()=>request('ads',!state.blockAds);
$('#siteAds').onclick=()=>request(state.adExceptions.includes(host)?'blockAds':'allowAds',host);
$('#lock').onclick=()=>request(state.locks.includes(host)?'unlock':'lock',host);
for (const button of modeButtons) button.onclick=()=>{
  if (button.dataset.mode!==state.mode) request('mode',button.dataset.mode);
};
for (const button of listButtons) button.onclick=()=>{
  if (busy || category===button.dataset.list) return;
  category=button.dataset.list;
  domainInput.value='';
  drawList();
  $('ul').scrollTop=0;
  feedback();
};
$('form').onsubmit=event=>{
  event.preventDefault();
  if (busy) return;
  const domain=hostOf(domainInput.value);
  if (!domain || state[category].includes(domain)) {
    domainInput.select();
    return notify(domain?'這個網域已在清單中。':'請輸入完整網域或 HTTP(S) 網址，不含萬用字元。',{error:true});
  }
  request(lists[category].add,domainInput.value);
};
$('#retry').onclick=()=>request('retry');
$('#reload').onclick=async()=>{
  if (busy) return;
  try {
    const tab=await chrome.tabs.get(current.id);
    if (tab.url!==current.url) throw Error();
    await chrome.tabs.reload(current.id);
    window.close();
  } catch {notify('目前分頁已變更，請手動重新載入。',{error:true})}
};
await request('read');
