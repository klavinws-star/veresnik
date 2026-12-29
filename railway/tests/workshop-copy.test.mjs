import {test} from 'node:test';
import assert from 'node:assert/strict';
import fields from '../public/site-fields.js';
import {publish, checkTexts} from '../server/core.mjs';
import seed from '../server/seed.json' with {type:'json'};

test('unique, bounded text fields with plain string values',()=>{
 const keys=fields.flatMap(g=>g.fields.map(f=>f.key));
 assert.equal(new Set(keys).size,keys.length);
 assert.ok(keys.length>200);
 for(const bad of [{unknown:'bad'},null,[],{'hero.title':42},{'hero.title':''},{'hero.title':'a'.repeat(120)}]){
   assert.throws(()=>checkTexts(bad));
 }
});
test('copy and catalog share revision checks and support older clients',async()=>{
 let current=seed;const history=[];
 const store={getWithMetadata:async()=>({data:current,etag:current.revision}),
  async setJSON(k,v,options){
    if(k==='current'){assert.equal(current.revision,options.onlyIfMatch);current=v;}else history.push(v);
    return {modified:true};
  }};
 const texts={'hero.title':'Новая витрина','faq.q2':'Как заказать?'};
 await publish(store,seed,seed.products,seed.revision,texts);
 assert.deepEqual(current.texts,texts);
 assert.equal((await publish(store,seed,seed.products,seed.revision,{})).conflict,true);
 await publish(store,seed,current.products,current.revision);
 assert.deepEqual(current.texts,texts);
 await publish(store,seed,current.products,current.revision,{});
 assert.deepEqual(current.texts,{});
 assert.deepEqual(history.at(-1).texts,texts);
});
