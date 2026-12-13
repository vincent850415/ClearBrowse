// Only protect embedded player documents on this site, including their
// about:blank/srcdoc children. Leave standalone pages and other embedders alone.
(() => {
  const parents=location.ancestorOrigins;
  if (!parents.length || !/^https?:\/\/supjav\.com(:\d+)?$/.test(parents[parents.length-1])) return;
  const sameContext=target=>['','_self','_parent','_top'].includes(target.toLowerCase());
  const targetOf=el=>el.getAttribute('target') ?? document.querySelector('base[target]')?.getAttribute('target') ?? '';
  const open=window.open;
  window.open=function(...args){
    const target=String(args[1]??'');
    if (target && sameContext(target)) return Reflect.apply(open,this,args);
    return null;
  };
  // A real click on a disguised close button is trusted, as is its default
  // action. Cancel only new browsing contexts, not the player's click handler.
  function cancelLink(event) {
    const a=event.composedPath().find(el=>el instanceof Element && el.matches('a[href],area[href]'));
    if (a && !a.hasAttribute('download') && !sameContext(targetOf(a))) event.preventDefault();
  }
  window.addEventListener('click',cancelLink,true);
  window.addEventListener('auxclick',cancelLink,true);
  window.addEventListener('submit',event=>{
    if (event.target instanceof HTMLFormElement &&
        !sameContext(event.submitter?.getAttribute('formtarget') ?? targetOf(event.target))) event.preventDefault();
  },true);
  const submit=HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit=function(...args){
    if (sameContext(targetOf(this))) return Reflect.apply(submit,this,args);
  };
})();
