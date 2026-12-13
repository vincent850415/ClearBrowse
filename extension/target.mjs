import {hostOf} from './rules.mjs';
import {isPlayerHost,protectsPlayer} from './ads.mjs';

// Verify the exact source, following only blank/srcdoc documents up to their
// owner. An unrelated iframe, missing frame or top-level link is insufficient.
async function playerSource(navigation,tabId,frameId) {
  for (let depth=0;depth<4 && frameId>0;depth++) {
    const frame=await navigation.getFrame({tabId,frameId});
    if (!frame) return false;
    if (/^https?:\/\//i.test(frame.url)) return isPlayerHost(hostOf(frame.url));
    if (!/^about:(blank|srcdoc)(?:[?#]|$)/.test(frame.url)) return false;
    frameId=frame.parentFrameId;
  }
  return false;
}

// Use only the browser's source -> newly-created target relationship.
// Never enumerate tabs, infer a source from focus, or close the source.
export async function closeLockedTarget({sourceTabId,sourceFrameId,tabId},read,tabs,navigation) {
  const valid=id=>Number.isInteger(id) && id>=0;
  if (!valid(sourceTabId) || !valid(tabId) || sourceTabId===tabId) return false;
  const config=await read();
  const {hosts,locks=[]}=config;
  const checkPlayer=navigation && valid(sourceFrameId) && sourceFrameId>0 && protectsPlayer(config);
  if (!locks.length && !checkPlayer) return false;
  const source=await tabs.get(sourceTabId);
  if (!/^https?:\/\//i.test(source.url)) return false;
  const hostname=hostOf(source.url);
  if (!hostname || hosts.includes(hostname)) return false;
  if (!locks.includes(hostname)) {
    if (!checkPlayer || hostname!=='supjav.com' || !await playerSource(navigation,sourceTabId,sourceFrameId)) return false;
  }
  const created=await tabs.get(tabId);
  if (created.id!==tabId || created.pinned || created.incognito!==source.incognito) return false;
  await tabs.remove(tabId);
  return true;
}
