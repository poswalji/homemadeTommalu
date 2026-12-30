// node --test tests/order-reference.test.mjs (Node 24)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderReference } from '../src/lib/order-reference.ts';

test('customer, admin and tracking IDs match receipt and status emails', () => {
  const id = '0123456789abcdef12a4f90b';
  for (const order of [id, {id}, {_id:id}, {orderNumber:'A4F90B', id}]) {
    assert.equal(orderReference(order), 'A4F90B');
  }
  assert.equal(orderReference({id:'0123456789abcdef12b4f90b'}), 'B4F90B');
});
test('explicit references and absent IDs', () => {
  assert.equal(orderReference({orderNumber:'HMF-2001',id:'123456789'}), 'HMF-2001');
  assert.equal(orderReference({orderNumber:1234}), '1234');
  assert.equal(orderReference(null),'N/A');
  assert.equal(orderReference({}),'N/A');
});
