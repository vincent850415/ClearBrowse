// Runs in each matching document before page scripts. No extension APIs,
// cross-world messages, tracking or URL logging.
(() => {
  const open = window.open;
  // A scripted click can target a detached link. It never reaches window's
  // capture listener. Leave real user clicks and same-tab links intact.
  const opensTab = el => {
    const name = el.getAttribute('target') ?? el.ownerDocument.querySelector('base[target]')?.getAttribute('target') ?? '';
    return !['','_self','_top','_parent'].includes(name.toLowerCase());
  };
  const isLink = el => (el instanceof HTMLAnchorElement || el instanceof HTMLAreaElement)
    && el.hasAttribute('href') && !el.hasAttribute('download');
  const click = HTMLElement.prototype.click;
  HTMLElement.prototype.click = function (...args) {
    if (!this.isConnected && isLink(this) && opensTab(this)) return;
    return Reflect.apply(click,this,args);
  };
  window.addEventListener('click',event=>{
    if (event.isTrusted) return;
    const link=event.composedPath().find(isLink);
    if (link && opensTab(link)) event.preventDefault();
  },true);
  window.open = function (...args) {
    const target = String(args[1] ?? '').toLowerCase();
    if (['_self','_top','_parent'].includes(target)) {
      return Reflect.apply(open, this, args);
    }
    return null;
  };
})();
