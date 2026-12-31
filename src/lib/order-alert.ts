import { toast } from 'sonner';

const recent = new Map<string, number>();
export function orderPath(id: unknown) {
  return typeof id === 'string' && /^[a-z0-9_-]+$/i.test(id) ? '/customer/orders/' + id : '/customer/orders';
}

// Firebase realtime and FCM can deliver the same event in either order.
export function showOrderAlert(id: string, title: string, message: string) {
  const key = id + '|' + title + '|' + message;
  const now = Date.now();
  for (const [k, time] of recent) if (now - time > 120000) recent.delete(k);
  if (recent.has(key)) return;
  recent.set(key, now);
  window.dispatchEvent(new Event('tommalu-notifications'));
  if (document.visibilityState === 'hidden') return;
  toast(title, {
    id: 'order-' + id, description: message, duration: 7000,
    action: {label:'View order', onClick: () => window.location.assign(orderPath(id))},
  });
  try { new Audio('/notification-ring.wav').play().catch(() => {}); } catch {}
}
