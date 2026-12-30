import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mealLine, mealGroup} from '../src/lib/meal-lines.ts';
import {loadRazorpayScript} from '../src/utils/razorpay.ts';

test('separate lunch and dinner without double billing extras or changing the cart',()=>{
  const cart=[{id:'thali-regular-dinner-r1',quantity:1,price:109},
    {id:'thali-regular-dinner',quantity:1,price:99},
    {id:'sunday-lunch',quantity:2,price:99}];
  assert.throws(()=>mealGroup(cart));
  const dinner=mealGroup(cart,'Dinner');
  assert.equal(dinner.total,208);
  assert.equal(dinner.count,2);
  assert.equal(dinner.lines[0].extraRotiCount,1);
  assert.equal(mealGroup(cart,'Lunch').total,198);
  assert.equal(cart.length,3);
  assert.equal(mealLine({...cart[0],quantity:3}).extraRotiCount,3);
  for(const quantity of [0,-1,1.2,NaN]) assert.throws(()=>mealLine({...cart[0],quantity}));
  assert.throws(()=>mealLine({id:'old',quantity:1}));
});
test('retry loading after a network error or a missing SDK and share concurrent attempts',async t=>{
  assert.equal(await loadRazorpayScript(),false);
  const scripts=[];
  global.window={};
  global.document={getElementById:()=>null,createElement:()=>({remove(){this.removed=true}}),
    body:{appendChild:s=>scripts.push(s)}};
  t.after(()=>{delete global.window;delete global.document});
  const first=loadRazorpayScript();
  assert.equal(first,loadRazorpayScript());
  scripts[0].onerror();
  assert.equal(await first,false);
  assert.equal(scripts[0].removed,true);
  const second=loadRazorpayScript();
  scripts[1].onload();
  assert.equal(await second,false);
  const third=loadRazorpayScript();
  window.Razorpay=class {};
  scripts[2].onload();
  assert.equal(await third,true);
  assert.equal(await loadRazorpayScript(),true);
  assert.equal(scripts.length,3);
});
