import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {adRegistration,exceptionRules} from '../extension/ads.mjs';
import {defaults,change,hostOf} from '../extension/rules.mjs';

const read=path=>readFileSync(new URL('../extension/'+path,import.meta.url),'utf8');
const manifest=JSON.parse(read('manifest.json'));
assert(manifest.permissions.includes('declarativeNetRequestWithHostAccess'));
const sets=manifest.declarative_net_request.rule_resources;
assert.deepEqual(sets.map(s=>s.id),['ads','placements']);
const domains=new Set();
for(const set of sets){
  assert(set.enabled);
  const rules=JSON.parse(read(set.path)), ids=new Set();
  assert(rules.length);
  for(const {id,action,condition:c} of rules){
    assert(Number.isInteger(id)&&id>0&&!ids.has(id));ids.add(id);
    assert.equal(action.type,'block');
    assert(c.resourceTypes ? !c.resourceTypes.includes('main_frame') : c.excludedResourceTypes.includes('main_frame'));
    for(const h of c.requestDomains||[]){
      assert.equal(hostOf(h),h);
      if(set.id==='ads'){assert(!domains.has(h));domains.add(h)}
    }
    if(c.regexFilter){
      const re=new RegExp(c.regexFilter,'i');
      for(const path of ['/downloads/normal.js','/address.png','/app.js?ref=/ads/script.js']) {
        assert(!re.test('https://news.example'+path));
      }
    }
  }
}
assert(domains.has('adnxs.com')&&domains.has('pagead2.googlesyndication.com'));
assert(read('filters/NOTICE.txt').includes('Domains: '+domains.size+' '));
const reg=adRegistration(defaults);
assert.equal(reg.runAt,'document_start');
assert(reg.allFrames);
for(const file of reg.css)assert(!/@import|url\s*\(/i.test(read(file)));
const edit=(state,op,value)=>change(state,{op,value});
for(const op of ['allowAds','blockAds'])assert.throws(()=>edit(defaults,op,'*.example.org'));
assert.throws(()=>edit(defaults,'ads','false'));
const exempt=edit(defaults,'allowAds','https://NEWS.example:8080/watch');
const locked=edit(exempt,'lock','news.example');
assert.deepEqual(locked.adExceptions,['news.example']);
assert.deepEqual(locked.locks,['news.example']);
assert.deepEqual(adRegistration(locked).excludeMatches,['*://news.example/*']);
assert.deepEqual(exceptionRules(locked.adExceptions).map(r=>r.condition.urlFilter),
  ['|http://news.example^','|https://news.example^']);
assert.equal(adRegistration(edit(locked,'ads',false)),null);
assert.deepEqual(edit(exempt,'blockAds','news.example'),defaults);
console.log('Ad filter, exception and settings tests passed.');
