import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('background push reaches one admin tab without a second system alert',async()=>{
  const origin='https://tommalu.com', events=[];
  const tabs=['/customer','/admin/orders','/admin'].map(path=>({
    url:origin+path,postMessage:data=>events.push({path,data})
  }));
  const self={location:{origin,search:''},addEventListener(){},
    clients:{matchAll:async()=>tabs},registration:{showNotification:()=>assert.fail('duplicate push')}};
  let receive;
  runInNewContext(readFileSync(new URL('../public/firebase-messaging-sw.js',import.meta.url),'utf8'),
    {self,URL,console,importScripts(){},firebase:{initializeApp(){},messaging:()=>({onBackgroundMessage(fn){receive=fn}})}});
  const data={type:'new_order',orderId:'12'.repeat(12),alertSentAt:'1234',url:'/admin/orders'};
  for(const type of ['payment_success','review_created','broadcast'])await receive({notification:{},data:{...data,type}});
  await receive({notification:{},data});
  assert.equal(events.length,1);
  assert.equal(events[0].path,'/admin/orders');
  assert.equal(events[0].data.orderId,data.orderId);
  assert.equal(events[0].data.sentAt,1234);
  tabs.splice(1);
  await receive({notification:{},data});
  assert.equal(events.length,1);
});
