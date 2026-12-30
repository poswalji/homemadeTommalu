import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deliveryProgress} from '../src/lib/delivery-progress.ts';
import {subscriptionDetails} from '../src/lib/subscription-checkout.ts';
import {isoDay,dateInput,dayLabel} from '../src/components/admin/homemade/subscription-ui.ts';

test('IST current day and stored inclusive service dates are distinct',()=>{
  const end='2026-12-31T23:59:59.999Z';
  assert.equal(isoDay(new Date(end)),'2027-01-01');
  assert.equal(dateInput(end),'2026-12-31');
  assert.match(dayLabel(end),/31 Dec/);
});
test('renewal keeps quantity, contact, plan and amount',()=>{
  const value=subscriptionDetails({_id:'new',price:980,duration:7,title:'Week',planType:'both'},
    {_id:'prior',quantity:2,mobileNumber:'+91 00000 00000',customerName:'Test',deliveryAddress:{street:'A',landmark:'B'}});
  assert.equal(value.renewedFrom,'prior');
  assert.equal(value.totalPrice,1960);
  assert.equal(value.renewalContact.phone,'0000000000');
  assert.equal(value.renewalContact.address,'A, B');
});
test('delivery timeline never shows failed or refunded orders as newly placed',()=>{
  for (const raw of ['Cancelled','Rejected','failed','refund_initiated','refund_completed','payment_failed']) {
    const progress=deliveryProgress(raw);
    assert.equal(progress.active,false);
    assert.equal(progress.steps.length,1);
    assert.notEqual(progress.steps[0].name,'Order placed');
  }
  for (const raw of ['assigned','accepted','picked_up','OutForDelivery','out_for_delivery'])
    assert.ok(deliveryProgress(raw).active);
  assert.equal(deliveryProgress('picked_up').steps[2].isCurrent,true);
  assert.ok(deliveryProgress('Delivered').steps.every(s=>s.isCompleted));
});
