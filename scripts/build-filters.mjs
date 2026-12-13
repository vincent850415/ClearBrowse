// Convert data only. Never pass raw upstream CSS, scriptlets or regexes to Chrome.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { hostOf } from '../extension/rules.mjs';
import assert from 'node:assert/strict';

const source = 'https://easylist.to/easylist/easylist.txt';
const input = readFileSync(process.argv[2]);
const text = input.toString('utf8');
const version = text.match(/^! Version: (\d+)$/m)?.[1];
assert(version && /^! Title: EasyList$/m.test(text), 'Expected a complete EasyList subscription');
const domains = new Set(), thirdParty = new Set(), selectors = new Set(), exceptions = new Set();
for (const line of text.split(/\r?\n/)) {
  const network = /^\|\|([a-z0-9.-]+\.[a-z]{2,})\^(\$third-party)?$/.exec(line);
  if (network && hostOf(network[1])===network[1]) {
    (network[2] ? thirdParty : domains).add(network[1]);
  }
  // Use only generic, plain class and ID selectors with an ad-related name.
  const hide = /^##([.#][a-zA-Z_][\w-]*)$/.exec(line)?.[1];
  if (hide && /(?:[.#_-]ads?(?:$|[_A-Z0-9-])|Ad[s]?$|advert|adsense|adslot|adunit|adbanner|adbox|adwrap|adcontainer|taboola|outbrain)/.test(hide)) {
    selectors.add(hide);
  }
  const except = /#@#([.#][a-zA-Z_][\w-]*)$/.exec(line)?.[1];
  if (except) exceptions.add(except);
}
for (const selector of exceptions) selectors.delete(selector);
for (const domain of domains) thirdParty.delete(domain);
assert(domains.size>10000 && thirdParty.size>10 && selectors.size>1000, 'Incomplete filters');

const rules = [];
for (const group of [domains,thirdParty]) {
  const sorted = [...group].sort();
  // Keep files diffable without creating a separate DNR rule for each host.
  for (let i=0;i<sorted.length;i+=1000) {
    const condition = {requestDomains:sorted.slice(i,i+1000),excludedResourceTypes:['main_frame']};
    if (group===thirdParty) condition.domainType='thirdParty';
    rules.push({id:rules.length+1,action:{type:'block'},condition});
  }
}
const lines = ['/* Generated EasyList subset. See NOTICE.txt for attribution and license. */'];
const sorted = [...selectors].sort();
for (let i=0;i<sorted.length;i+=100) {
  lines.push(sorted.slice(i,i+100).join(',\n')+' { display:none !important }');
}
const notice = [
  'easylist.json and easylist.css are modified extracts of EasyList.',
  'Source: The EasyList authors (https://easylist.to/)', source,
  'Version: '+version,
  'SHA-256: '+createHash('sha256').update(input).digest('hex'),
  'License: Creative Commons Attribution-ShareAlike 3.0 Unported',
  'https://creativecommons.org/licenses/by-sa/3.0/',
  'https://easylist.to/pages/licence.html',
  'ClearBrowse converted plain host rules to subresource blocks and selected generic IDs/classes to CSS.',
  'This subset omits advanced filters, site-specific exceptions and other unsupported syntax.',
  'Domains: '+(domains.size+thirdParty.size)+' (third-party only: '+thirdParty.size+')',
  'Selectors: '+selectors.size, ''
].join('\n');
const dir = new URL('../extension/filters/',import.meta.url);
mkdirSync(dir,{recursive:true});
for (const [file,data] of [
  ['easylist.json',JSON.stringify(rules,null,2)+'\n'],
  ['easylist.css',lines.join('\n')+'\n'],
  ['NOTICE.txt',notice]
]) {
  const path = new URL(file,dir);
  if (process.argv.includes('--check')) assert(readFileSync(path,'utf8')===data,file+' differs');
  else writeFileSync(path,data);
}
console.log(notice);
