// Isolated world. CSS handles the common shapes immediately. This secondary
// check handles reordered styles, different opacity values and random IDs.
(() => {
  const signature = [
    'div[style*="--rdata:"][style*="fixed"][style*="2147483647"][style*="opacity: 0.01"]:has(> a[href][target="_blank" i])',
    'html > iframe[id^="container-"][class^="container-"]:not([src]):not([srcdoc])[style*="fixed"][style*="2147483647"][style*="width: 100%"][style*="height: 100%"]'
  ].join(',');
  const attr='data-clearbrowse-click-layer';
  const candidates='iframe:not([srcdoc]),a[target="_blank" i][href]';
  const seen=new WeakSet();
  let blocked=0;
  const fillsScreen=el=>{
    const r=el.getBoundingClientRect();
    return innerWidth>0 && innerHeight>0 && r.left<=innerWidth*.1 && r.top<=innerHeight*.1 &&
      r.right>=innerWidth*.9 && r.bottom>=innerHeight*.9;
  };
  function layerFor(el) {
    const frame=el.localName==='iframe';
    const box=frame?el:el.parentElement;
    if(!box) return;
    if(box.matches(signature)) return box;
    if(frame){
      if (el.hasAttribute('srcdoc') || !['','about:blank'].includes(el.getAttribute('src')||'')) return;
      if (!/^container-[a-f0-9]{16,}$/i.test(el.id) || !el.classList.contains(el.id)) return;
    } else {
      if (el.textContent.trim() || el.childElementCount || el.hasAttribute('download') ||
          box.childElementCount!==1 || box===document.body || box===document.documentElement) return;
      if (!/^https?:$/.test(el.protocol) || el.hostname===location.hostname) return;
    }
    const style=getComputedStyle(box);
    if (style.position!=='fixed' || !(Number(style.zIndex)>=1000000)) return;
    if (!frame && (Number(style.opacity)>.05 || !fillsScreen(el))) return;
    if (fillsScreen(box)) return box;
  }
  function stop(box) {
    if(!seen.has(box)){seen.add(box);blocked++}
    if(box.getAttribute(attr)!=='blocked')box.setAttribute(attr,'blocked');
    if(box.style.getPropertyValue('display')!=='none' || box.style.getPropertyPriority('display')!=='important')
      box.style.setProperty('display','none','important');
  }
  function test(el) {
    if (!el.isConnected || !el.matches(candidates)) return;
    const box=layerFor(el);
    if (box) stop(box);
  }
  function scan(node) {
    if(node.nodeType!==1 || !node.isConnected)return;
    test(node);
    node.querySelectorAll(candidates).forEach(test);
  }
  const observer=new MutationObserver(records=>{
    const additions=new Set();
    for (const r of records) {
      if (r.type==='childList') {
        for(const n of r.addedNodes)if(n.nodeType===1)additions.add(n);
      } else {
        const el=r.target;
        if(seen.has(el)){stop(el);continue}
        if(el.localName==='iframe' || el.localName==='a')test(el);
        else if(el.childElementCount===1 && el.firstElementChild?.localName==='a')test(el.firstElementChild);
      }
    }
    for(const n of additions)if(!additions.has(n.parentElement))scan(n);
  });
  observer.observe(document,{subtree:true,childList:true,attributes:true,
    attributeFilter:['target','href','src','srcdoc','style','class','id']});
  if(document.documentElement)scan(document.documentElement);
  // No URL or page text is returned. Only the toolbar can query this counter.
  chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
    if(msg?.op==='layers' && sender.id===chrome.runtime.id && sender.url===chrome.runtime.getURL('panel.html'))
      reply({version:chrome.runtime.getManifest().version,blocked});
  });
})();
