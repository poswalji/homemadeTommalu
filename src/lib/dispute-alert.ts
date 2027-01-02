import { toast } from 'sonner';

const valid = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
const seen = new Set<string>();
export function disputePath(type: string, id: unknown, notice?: string) {
  if (!valid(id)) return '';
  const role =
    type === 'dispute_created'
      ? 'admin'
      : ['dispute_replied', 'dispute_resolved'].includes(type)
        ? 'customer'
        : '';
  return role
    ? '/' +
        role +
        '/disputes/' +
        id +
        (valid(notice) ? '?notice=' + notice : '')
    : '';
}
export function showDisputeAlert(
  data: Record<string, string>,
  title: string,
  message: string,
) {
  const id = data.notificationId || data.id;
  const path = disputePath(data.type, data.disputeId || data.relatedId, id);
  if (!path) return false;
  const key = 'dispute-alert:' + (id || path);
  if (seen.has(key)) return true;
  seen.add(key);
  window.dispatchEvent(new Event('tommalu-notifications'));
  window.dispatchEvent(new Event('tommalu-disputes'));
  try {
    if (sessionStorage.getItem(key)) return true;
    sessionStorage.setItem(key, '1');
  } catch {}
  if (document.visibilityState === 'visible')
    toast(title, {
      id: key,
      description: message,
      duration: 8000,
      action: {
        label: 'View dispute',
        onClick: () => window.location.assign(path),
      },
    });
  return true;
}
