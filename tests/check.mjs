import assert from 'node:assert/strict';
import {defaults, hostOf, change, registration} from '../extension/rules.mjs';
for (const [input,expected] of [
  ['https://Shop.Example.COM:8080/pay?a=1','shop.example.com'],
  [' EXAMPLE.com ','example.com'], ['localhost:5000','localhost'],
  ['127.0.0.1:8080','127.0.0.1'], ['https://例子.測試','xn--fsqu00a.xn--g6w251d'],
  ['https://trusted.org@evil.test/',''], ['chrome://settings/',''],
  ['*.com',''], ['file:///test',''],['',''],['http:///test',''],
  ['example..org',''],['https://*/*',''],['javascript:alert(1)',''],
  ['https://example.com%2eevil.test/',''],['127.1','']
]) assert.equal(hostOf(input),expected,input);
const a=change(defaults,{op:'add',value:'Example.com'});
assert.deepEqual(defaults.hosts,[]);
assert.deepEqual(a.hosts,['example.com']);
assert.deepEqual(registration(a).excludeMatches,['*://example.com/*']);
assert.throws(()=>change(a,{op:'add',value:'EXAMPLE.com'}));
assert.throws(()=>change(a,{op:'mode',value:'invalid'}));
assert.equal(registration(change(a,{op:'mode',value:'basic'})),null);
assert.deepEqual(registration(change(a,{op:'mode',value:'strict'})).js,['guard.js','links.js']);
assert.deepEqual(change(a,{op:'remove',value:'example.com'}),defaults);
console.log('ClearBrowse domain and mode tests passed.');
