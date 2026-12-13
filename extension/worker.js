import { defaults, change, registration, scriptId, lockId, lockRegistration, overlayId, overlayRegistration } from './rules.mjs';
import { closeLockedTarget } from './target.mjs';
import { adId, adRegistration, playerId, playerRegistration, syncNetwork } from './ads.mjs';

const read = async () => ({ ...defaults, ...(await chrome.storage.local.get('config')).config });
const checking = new Map();
function checkNewTarget(details) {
  const id=details.tabId;
  const pending=checking.get(id);
  // tabs.onCreated may arrive first without the source frame. Preserve the
  // richer navigation event, but never remove the same target twice.
  if (pending && !details.sourceFrameId) return;
  const job=Promise.resolve(pending)
    .then(closed=>closed || closeLockedTarget(details,read,chrome.tabs,chrome.webNavigation))
    .catch(()=>false)
    .finally(()=>{ if (checking.get(id)===job) checking.delete(id) });
  checking.set(id,job);
}
chrome.webNavigation.onCreatedNavigationTarget.addListener(checkNewTarget);
// A script can open a blank window first and choose the destination later.
// Only act on an explicit source reported by the browser, never the active tab.
chrome.tabs.onCreated.addListener(tab=>{
  if (!Number.isInteger(tab.openerTabId) || tab.pinned) return;
  const url=tab.pendingUrl || tab.url;
  if (url && !/^(?:https?:\/\/|about:blank(?:[?#]|$))/i.test(url)) return;
  checkNewTarget({sourceTabId:tab.openerTabId,tabId:tab.id});
});
async function syncScript(id,script) {
  const ids = [id];
  const registered = await chrome.scripting.getRegisteredContentScripts({ids});
  if (script) {
    if (registered.length) await chrome.scripting.updateContentScripts([script]);
    else await chrome.scripting.registerContentScripts([script]);
  } else if (registered.length) {
    await chrome.scripting.unregisterContentScripts({ids});
  }
}
async function applyPopups(state) {
  const settings = chrome.contentSettings.popups;
  await syncScript(overlayId,overlayRegistration(state));
  await syncScript(lockId,lockRegistration(state));
  await syncScript(scriptId,registration(state));
  // clear() removes only this extension's rules for this setting.
  await settings.clear({scope:'regular'});
  for (const scheme of ['http','https']) {
    await settings.set({primaryPattern:scheme+'://*/*', setting:'block'});
    for (const h of state.hosts) {
      await settings.set({primaryPattern:scheme+'://'+h+'/*', setting:'allow'});
    }
  }
}
async function applyAds(state) {
  await syncNetwork(state,chrome.declarativeNetRequest);
  await syncScript(playerId,playerRegistration(state));
  await syncScript(adId,adRegistration(state));
}
async function apply(state,previous) {
  const tasks=[];
  if (!previous || previous.mode!==state.mode || previous.locks!==state.locks || previous.hosts!==state.hosts)
    tasks.push(applyPopups(state));
  if (!previous || previous.blockAds!==state.blockAds || previous.adExceptions!==state.adExceptions)
    tasks.push(applyAds(state));
  // On startup try both protections. Finish all writes before any rollback.
  const failed=(await Promise.allSettled(tasks)).find(result=>result.status==='rejected');
  if (failed) throw failed.reason;
}

// Serialize writes, including installation and startup, so two popups cannot
// overwrite each other's edits. Reapply the last committed state on failure.
let queue = Promise.resolve();
function enqueue(fn) {
  const job = queue.then(fn);
  queue = job.catch(()=>{});
  return job;
}
async function mark(failed) {
  await chrome.action.setBadgeBackgroundColor({color:'#B23528'});
  await chrome.action.setBadgeText({text:failed ? '!' : ''});
}
let unhealthy = false;
// Registrations can outlive a release. Retire renamed IDs after the new
// scripts are in place, without touching unrelated registrations or settings.
const activeIds = new Set([scriptId,lockId,overlayId,adId,playerId]);
const managedFiles = new Set(['guard.js','overlay.js','placements.css','player.js']);
async function removeObsoleteRegistrations() {
  const registered=await chrome.scripting.getRegisteredContentScripts();
  const ids=registered.filter(s=>!activeIds.has(s.id) &&
    [...(s.js || []),...(s.css || [])].some(file=>managedFiles.has(file))).map(s=>s.id);
  if (ids.length) await chrome.scripting.unregisterContentScripts({ids});
}
async function reconcile() {
  try {
    await apply(await read());
    await removeObsoleteRegistrations();
    unhealthy = false;
  } catch (err) {
    unhealthy = true;
    console.error('ClearBrowse', err.message);
  }
  await mark(unhealthy);
}
const start = () => enqueue(reconcile);
chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);

chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('panel.html')) return;
  enqueue(async ()=>{
    if (msg.op === 'read' && await chrome.action.getBadgeText({}) === '!') unhealthy = true;
    if (msg.op === 'retry') await reconcile();
    const old = await read();
    if (msg.op === 'read' || msg.op === 'retry') return {state:old, unhealthy};
    const next = change(old,msg);
    try {
      await apply(next,unhealthy ? undefined : old);
      await chrome.storage.local.set({config:next});
    } catch (err) {
      await reconcile();
      throw Error('設定未儲存。' + err.message);
    }
    unhealthy = false;
    await mark(false);
    return {state:next, unhealthy};
  }).then(reply, err=>reply({error:err.message, unhealthy}));
  return true;
});
