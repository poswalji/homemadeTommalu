import { toast } from 'sonner';

export const isReviewId = (value: unknown): value is string =>
  typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value);

export function reviewPath(type: string, reviewId: unknown, notice: unknown) {
  const page = type === 'review_created' ? '/admin/reviews' : type === 'review_replied' ? '/customer/reviews' : '';
  if (!page || !isReviewId(reviewId)) return '';
  return page + '?reviewId=' + reviewId + (isReviewId(notice) ? '&notice=' + notice : '');
}

// Realtime and foreground push can arrive in either order. The inbox id is
// unique to the recipient and persists across page reloads for this tab.
const shown = new Set<string>();
export function showReviewAlert(data: Record<string, string>, title: string, message: string) {
  const notice = data.notificationId || data.id;
  const path = reviewPath(data.type, data.reviewId || data.relatedId, notice);
  if (!path) return false;
  const key = 'review-alert:' + (notice || path);
  if (shown.has(key)) return true;
  shown.add(key);
  window.dispatchEvent(new Event('tommalu-notifications'));
  try {
    if (sessionStorage.getItem(key)) return true;
    sessionStorage.setItem(key, '1');
  } catch { /* A private tab may disallow storage. */ }
  if (document.visibilityState === 'visible' && window.location.pathname + window.location.search !== path) {
    toast(title, {
      id: key, description: message, duration: 8000,
      action: { label: 'View review', onClick: () => window.location.assign(path) },
    });
  }
  return true;
}
