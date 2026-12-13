export const defaults = { mode: 'guard', hosts: [], locks: [], blockAds:true, adExceptions:[] };
export function hostOf(input) {
  const raw = String(input ?? '').trim();
  if (!raw || /[\s\\]/.test(raw)) return '';
  const full = /^https?:\/\//i.test(raw);
  const part = raw.replace(/^https?:\/\//i,'').split(/[/?#]/)[0];
  if (!part || /[@*%]/.test(part) || (!full && raw.includes('://'))) return '';
  try {
    const u = new URL(full ? raw : 'https://' + raw);
    const h = u.hostname;
    if (!h || h.length > 253 || h.split('.').some(
      x => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)
    )) return '';
    // Do not turn a bare number or abbreviated IPv4 into a different host.
    if (/^\d+(\.\d+){3}$/.test(h) && part.split(':')[0] !== h) return '';
    return h;
  } catch { return ''; }
}

export function change(state, msg) {
  const { hosts, locks=[], adExceptions=[] } = state;
  const base = { ...defaults, ...state };
  switch (msg.op) {
    case 'ads':
      if (typeof msg.value !== 'boolean') throw Error('無效的廣告設定。');
      return { ...base, blockAds:msg.value };
    case 'allowAds':
    case 'blockAds': {
      const h = hostOf(msg.value);
      if (!h) throw Error('無效的網站。');
      return { ...base, adExceptions:msg.op==='allowAds'
        ? [...new Set([...adExceptions,h])].sort() : adExceptions.filter(x=>x!==h) };
    }
    case 'mode':
      if (!['guard','strict','basic'].includes(msg.value)) throw Error('無效的攔截模式。');
      return { ...base, mode:msg.value };
    case 'lock':
    case 'unlock':
    case 'add':
    case 'remove': {
      const h = hostOf(msg.value);
      if (!h) throw Error('請輸入完整網域或 HTTP(S) 網址，不含萬用字元。');
      if (msg.op === 'lock') return { ...base, hosts:hosts.filter(x=>x!==h), locks:[...new Set([...locks,h])].sort() };
      if (msg.op === 'unlock') return { ...base, locks:locks.filter(x=>x!==h) };
      if (msg.op === 'remove') return { ...base, hosts:hosts.filter(x=>x!==h) };
      if (hosts.includes(h)) throw Error('這個網域已在白名單中。');
      return { ...base, hosts:[...hosts,h].sort(), locks:locks.filter(x=>x!==h) };
    }
    default: throw Error('無效的操作。');
  }
}

export const scriptId = 'clearbrowse';
export const overlayId = 'clearbrowse-layers';
export function overlayRegistration({mode,hosts,locks=[]}) {
  if (mode==='basic' && !locks.length) return null;
  return {
    id:overlayId,
    matches:mode==='basic'?locks.map(h=>'*://'+h+'/*'):['http://*/*','https://*/*'],
    excludeMatches:hosts.map(h=>'*://'+h+'/*'),
    js:['overlay.js'],css:['overlay.css'],world:'ISOLATED',
    runAt:'document_start',allFrames:false,persistAcrossSessions:true
  };
}
export function registration({mode, hosts, locks=[]}) {
  if (mode === 'basic') return null;
  return {
    id:scriptId, matches:['http://*/*','https://*/*'],
    excludeMatches:[...hosts,...locks].map(h=>'*://' + h + '/*'),
    js:mode === 'strict' ? ['guard.js','links.js'] : ['guard.js'],
    runAt:'document_start', world:'MAIN', allFrames:true,
    matchOriginAsFallback:true, persistAcrossSessions:true
  };
}

export const lockId = 'clearbrowse-lock';
export function lockRegistration({locks=[]}) {
  if (!locks.length) return null;
  return {
    ...registration({mode:'strict',hosts:[]}), id:lockId,
    matches:locks.map(h=>'*://' + h + '/*')
  };
}
