// Extra strict mode. Keep explicit browser gestures and same-tab navigation.
(() => {
  const newContext = (el, override) => {
    const target = override ?? el.getAttribute('target') ??
      document.querySelector('base[target]')?.getAttribute('target') ?? '';
    return !['','_self','_parent','_top'].includes(target.toLowerCase());
  };
  window.addEventListener('click', e => {
    if (e.isTrusted && (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;
    const link = e.composedPath().find(x=>x instanceof Element && x.matches('a[href],area[href]'));
    if (link && !link.hasAttribute('download') && newContext(link)) e.preventDefault();
  }, true);
  window.addEventListener('submit', e => {
    if (e.target instanceof HTMLFormElement && newContext(e.target, e.submitter?.getAttribute('formtarget'))) {
      e.preventDefault();
    }
  }, true);
  const nativeSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function (...args) {
    if (!newContext(this)) return Reflect.apply(nativeSubmit,this,args);
  };
})();
