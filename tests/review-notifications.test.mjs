import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const sw = readFileSync(new URL('../public/firebase-messaging-sw.js',import.meta.url),'utf8');
const reviewId = '12'.repeat(12);
const notificationId = '34'.repeat(12);
const origin = 'https://tommalu.com';
function simulate(data, tabs=[]) {
  const listeners = [], visits = [];
  const self = {
    location: { origin, search:'' },
    addEventListener(name,fn) { if(name==='notificationclick') listeners.push(fn); },
    clients: {matchAll:async()=>tabs, openWindow:async url=>visits.push(url)}
  };
  runInNewContext(sw, {self, URL, console, importScripts(){},firebase:{
    initializeApp(){},messaging(){return {onBackgroundMessage(){}}}
  }});
  let job, stopped=false;
  listeners[0]({
    notification:{data,close(){}},waitUntil(work){job=work;},
    stopImmediatePropagation(){stopped=true;}
  });
  return Promise.resolve(job).then(()=>({stopped,visits}));
}
test('notification clicks route Firebase and fallback data to the exact review',async()=>{
  for (const [type,role] of [['review_created','admin'],['review_replied','customer']]) {
    const data={type,reviewId,notificationId,url:'https://invalid.example'};
    const url=origin+'/'+role+'/reviews?reviewId='+reviewId+'&notice='+notificationId;
    for (const payload of [data,{FCM_MSG:{data}}]) {
      assert.deepEqual(await simulate(payload),{stopped:true,visits:[url]});
      let focused=false;
      const result=await simulate(payload,[{url,focus:async()=>{focused=true;}}]);
      assert.ok(focused);
      assert.equal(result.visits.length,0);
    }
  }
});
test('orders keep their own click handler and invalid IDs stay within the account',async()=>{
  assert.equal((await simulate({type:'order_created'})).stopped,false);
  assert.deepEqual((await simulate({type:'review_replied',reviewId:'../other'})).visits,[origin+'/customer/reviews']);
});
test('dispute alerts open a specific ticket for the correct role',async()=>{
  for(const type of ['dispute_created','dispute_replied','dispute_resolved']){
    const page=origin+(type==='dispute_created'?'/admin':'/customer')+'/disputes';
    const data={type,disputeId:reviewId,notificationId,url:'https://invalid.example'};
    for(const payload of [data,{FCM_MSG:{data}}])
      assert.deepEqual((await simulate(payload)).visits,[page+'/'+reviewId+'?notice='+notificationId]);
    assert.deepEqual((await simulate({...data,disputeId:'../other'})).visits,[page]);
  }
});
