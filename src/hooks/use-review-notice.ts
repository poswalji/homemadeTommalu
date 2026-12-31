import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/services/api/notifications.api';
import { isReviewId } from '@/lib/review-alert';

// Push clicks can bypass the inbox. Only mark read after the scoped API
// confirms the signed-in user can actually see the requested review.
export function useReviewNotice(loadedId?: string) {
  const params = useSearchParams();
  const notice = params?.get('notice');
  const reviewId = params?.get('reviewId');
  const client = useQueryClient();
  useEffect(() => {
    if (!isReviewId(notice) || !loadedId || reviewId !== loadedId) return;
    void notificationsApi.markAsRead(notice)
      .then(() => client.invalidateQueries({queryKey: ['notifications']}))
      .catch(() => { /* A cleared notification does not prevent reading the review. */ });
  }, [client, loadedId, notice, reviewId]);
}
