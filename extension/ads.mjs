// Keep ad exceptions separate from permission to open new tabs.
export const adId = 'clearbrowse-ads';
export const playerId = 'clearbrowse-player';
const playerHosts=['supremejav.com','evsishere.xyz'];
export function protectsPlayer({blockAds,adExceptions=[]}) {
  return blockAds && !adExceptions.includes('supjav.com');
}
export function isPlayerHost(host) {
  return playerHosts.some(domain=>host===domain || host.endsWith('.'+domain));
}
export function playerRegistration({blockAds,adExceptions}) {
  if (!protectsPlayer({blockAds,adExceptions})) return null;
  return {
    id:playerId, matches:playerHosts.map(h=>'*://*.'+h+'/*'),
    js:['player.js'], world:'MAIN', runAt:'document_start',
    allFrames:true, matchOriginAsFallback:true, persistAcrossSessions:true
  };
}
export function adRegistration({blockAds,adExceptions}) {
  if (!blockAds) return null;
  return {
    id:adId, matches:['http://*/*','https://*/*'],
    excludeMatches:adExceptions.map(h=>'*://'+h+'/*'),
    css:['filters/easylist.css','placements.css'],
    runAt:'document_start', allFrames:true, matchOriginAsFallback:true, persistAcrossSessions:true
  };
}

// Domain lists include subdomains. Anchor to the full scheme and host instead.
// The separator accepts a port or slash, but never a dot or a hostname suffix.
export function exceptionRules(hosts) {
  return hosts.flatMap((host,i)=>['http','https'].map((scheme,j)=>({
    id:2*i+j+1, priority:2, action:{type:'allowAllRequests'},
    condition:{urlFilter:'|'+scheme+'://'+host+'^',resourceTypes:['main_frame']}
  })));
}

export async function syncNetwork({blockAds,adExceptions},dnr) {
  const ids = ['ads','placements'];
  const enabled = await dnr.getEnabledRulesets();
  // ClearBrowse reserves its dynamic rules exclusively for site exceptions.
  const old = await dnr.getDynamicRules();
  const next = exceptionRules(blockAds ? adExceptions : []);
  const filters = rules=>rules.map(r=>r.condition.urlFilter).sort();
  if (JSON.stringify(filters(old))!==JSON.stringify(filters(next))) {
    await dnr.updateDynamicRules({removeRuleIds:old.map(r=>r.id),addRules:next});
  }
  const changed = ids.filter(id=>enabled.includes(id)!==blockAds);
  if (changed.length) await dnr.updateEnabledRulesets(
    blockAds ? {enableRulesetIds:changed} : {disableRulesetIds:changed}
  );
}
