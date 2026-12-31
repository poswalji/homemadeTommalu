import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toPaise, partialAmount, money } from '../src/lib/refund-amount.ts';

test('partial refund uses paise and shows the exact net price', () => {
  const total = toPaise(119);
  for (const input of ['25.5','25.50']) {
    const amount = partialAmount(input, total);
    assert.equal(amount, 2550);
    assert.equal(money(amount), '₹25.50');
    assert.equal(money(total - amount), '₹93.50');
  }
  assert.equal(partialAmount('0.29', total), 29);
  assert.equal(partialAmount('118.99', total), 11899);
  assert.equal(money(100), '₹1');
});

test('partial refund cannot silently round, exceed or become the entire payment', () => {
  for (const value of ['', ' ', '0', '0.00', '70.333', '-1', '1e2', '119', '119.00', '120', '5.', '25,50']) {
    assert.equal(partialAmount(value, 11900), 0);
  }
  assert.equal(partialAmount('3', toPaise(undefined)), 0);
});
