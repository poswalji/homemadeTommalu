import { test } from 'node:test';
import assert from 'node:assert/strict';
import { templates, destinations, notificationPath } from '../src/lib/notification-composer.ts';

const origin = 'https://tommalu.com';
test('presets fit the composer and open a known page', () => {
  for (const draft of Object.values(templates)) {
    assert.ok(draft.title.length <= 80 && draft.message.length <= 200);
    assert.ok(destinations.some(([path]) => path === draft.destination));
    assert.equal(notificationPath(draft.destination, origin), draft.destination);
  }
  assert.equal(templates.Offer.message, '');
  assert.equal(templates.Custom.title, '');
});
test('links work as local paths in both the bell and push', () => {
  assert.equal(notificationPath(' https://tommalu.com/?meal=lunch#subscription-plans ', origin), '/?meal=lunch#subscription-plans');
  assert.equal(notificationPath('/customer/orders', origin), '/customer/orders');
  for (const value of ['', 'bad', 'https://example.org/', '//example.org', '/a/..//example.org', '/\\example.org', 'javascript:void(0)']) {
    assert.equal(notificationPath(value, origin), null);
  }
});
