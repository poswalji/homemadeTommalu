'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useReviewNotice } from '@/hooks/use-review-notice';
import { ChevronLeft, ChevronRight, MessageSquareText, Pencil, RefreshCw, Reply, Star } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminReply, useAllReviews } from '@/hooks/api/use-reviews';
import type { Review } from '@/services/api/reviews.api';
import { orderReference } from '@/lib/order-reference';
import { handleApiError } from '@/lib/axios';

const tabs = [['all', 'All'], ['pending', 'Pending'], ['replied', 'Replied']] as const;
type Tab = (typeof tabs)[number][0];
const date = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold disabled:opacity-50';
const primary = button + ' bg-orange-700 text-white hover:bg-orange-800';
const secondary = button + ' border border-stone-200 bg-white text-stone-700 hover:bg-stone-50';

function ReviewCard({ review, onSaved }: { review: Review; onSaved: () => void }) {
  const [draft, setDraft] = useState<{text: string; version?: string} | null>(null);
  const mutation = useAdminReply();
  const reply = review.adminReply;
  const id = review._id || review.id;
  const order = review.orderId;
  const orderId = typeof order === 'string' ? order : order?._id || order?.id;
  const name = typeof review.userId === 'object' && review.userId?.name || 'Customer';
  const submit = async () => {
    if (!draft?.text.trim() || mutation.isPending) return;
    try {
      await mutation.mutateAsync({ id, text: draft.text.trim(), previousReplyAt: draft.version });
      setDraft(null);
      toast.success(draft.version ? 'Reply updated' : 'Reply sent to My Reviews');
      onSaved();
    } catch {
      // Keep the draft and show the server message next to the send button.
    }
  };
  return (
    <article className="min-w-0 rounded-2xl border border-stone-200 bg-white p-4 [overflow-wrap:anywhere] sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-bold">{name}</h2>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-stone-600">
            {orderId && <Link className="py-1 font-bold text-orange-800 underline underline-offset-2"
              href={'/admin/orders/' + encodeURIComponent(orderId)}>#{orderReference(order)}</Link>}
            <time dateTime={String(review.createdAt)}>{date.format(new Date(review.createdAt))}</time>
          </div>
        </div>
        <div role="img" aria-label={review.storeRating + ' out of 5 stars'} className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map(n => <Star key={n} size={17} fill="currentColor"
            className={n <= review.storeRating ? 'text-orange-600' : 'text-stone-200'} />)}
        </div>
      </header>
      {review.storeComment
        ? <p dir="auto" className="mt-3 whitespace-pre-wrap text-[15px] leading-6">{review.storeComment}</p>
        : <p className="mt-2 text-sm italic text-stone-500">Rating only</p>}
      {(review.deliveryRating || review.deliveryComment || !!review.itemRatings?.length) && (
        <div className="mt-3 space-y-1 rounded-xl bg-stone-50 p-3 text-sm text-stone-700">
          {(review.deliveryRating || review.deliveryComment) && <p>
            <b>Delivery {review.deliveryRating && review.deliveryRating + '/5'}</b> {review.deliveryComment}
          </p>}
          {review.itemRatings?.map(item => <p key={item.menuItemId}><b>{item.itemName} {item.rating}/5</b> {item.comment}</p>)}
        </div>
      )}
      {review.storeResponse?.response && <p className="mt-3 text-sm"><b>Store response</b> {review.storeResponse.response}</p>}
      {reply && (
        <div className="mt-3 rounded-xl bg-orange-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-orange-900">
            <b>Tommalu replied</b><time dateTime={reply.repliedAt}>{date.format(new Date(reply.repliedAt))}</time>
          </div>
          <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm leading-6">{reply.text}</p>
        </div>
      )}
      {review.status !== 'active' ? (
        <p className="mt-3 text-sm font-medium capitalize text-stone-500">{review.status} · Read only</p>
      ) : draft ? (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-1 text-sm">
            <label htmlFor={'reply-' + id} className="font-bold">Private reply</label>
            <span className="text-xs tabular-nums text-stone-500">{draft.text.length}/500</span>
          </div>
          <textarea id={'reply-' + id} autoFocus dir="auto" rows={3} value={draft.text} maxLength={500}
            placeholder="Write a reply to the customer…" disabled={mutation.isPending}
            onFocus={event => event.currentTarget.parentElement?.scrollIntoView({ block: 'center', behavior: 'instant' })}
            onChange={e => setDraft({ ...draft, text: e.target.value })}
            className="mt-1.5 block w-full resize-y rounded-xl border border-stone-300 p-3 text-base focus:outline-orange-600" />
          <p className="mt-2 text-xs text-stone-600">The customer will see this in My Reviews.</p>
          {mutation.isError && <p role="alert" className="mt-2 text-sm text-red-700">{handleApiError(mutation.error)}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" className={secondary} disabled={mutation.isPending} onClick={() => setDraft(null)}>Cancel</button>
            <button type="button" className={primary + ' flex-1 sm:flex-none'} disabled={!draft.text.trim() || mutation.isPending} onClick={submit}>
              {mutation.isPending ? 'Saving…' : draft.version ? 'Save changes' : 'Send reply'}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={button + ' mt-3 bg-orange-50 text-orange-800 hover:bg-orange-100'}
          onClick={() => { mutation.reset(); setDraft({ text: reply?.text || '', version: reply?.repliedAt }); }}>
          {reply ? <><Pencil size={15} /> Edit reply</> : <><Reply size={17} /> Reply</>}
        </button>
      )}
    </article>
  );
}

export default function AdminReviewsPage() {
  const reviewId = useSearchParams()?.get('reviewId') ?? undefined;
  return <AdminReviews key={reviewId || 'list'} reviewId={reviewId} />;
}

function AdminReviews({ reviewId }: { reviewId?: string }) {
  const [tab, setTab] = useState<Tab>('all');
  const [rating, setRating] = useState(0);
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching, isError, refetch } = useAllReviews({
    reviewId, page, limit: 15, rating: rating || undefined, reply: tab === 'all' ? undefined : tab,
  });
  useReviewNotice(data?.data[0]?._id || data?.data[0]?.id);
  const stats = data?.summary;
  const pages = data?.pagination.totalPages || 0;
  const move = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-24">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Customer reviews</h1>
        <button type="button" aria-label="Refresh reviews" className="grid size-11 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white"
          onClick={() => refetch()} disabled={isFetching}><RefreshCw size={17} className={isFetching ? 'animate-spin' : ''} /></button>
      </header>
      {reviewId ? (
        <Link href="/admin/reviews" className={secondary}><ChevronLeft size={16} /> All reviews</Link>
      ) : <>
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-orange-100 bg-orange-50 px-4 py-3 sm:px-5">
        <div>
          <div className="flex items-center gap-1.5 font-bold text-orange-950">
            <Star size={22} className="fill-orange-600 text-orange-600" />
            <span className="text-2xl">{stats?.average?.toFixed(1) ?? '—'}</span> / 5
          </div>
          <p className="text-xs text-stone-700">{stats?.active ?? '—'} active {stats?.active === 1 ? 'rating' : 'ratings'}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-orange-950">{stats?.pending ?? '—'}</p>
          <p className="text-xs text-stone-700">Awaiting reply</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-stone-200 bg-white p-1" role="group" aria-label="Reply status">
        {tabs.map(([key, label]) => <button key={key} type="button" aria-pressed={key === tab}
          onClick={() => { setTab(key); setPage(1); }}
          className={'min-h-11 rounded-xl text-sm font-bold ' + (tab === key ? 'bg-orange-700 text-white' : 'text-stone-600 hover:bg-stone-50')}>{label}</button>)}
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-stone-700" aria-live="polite">{data ? data.total + (data.total === 1 ? ' review' : ' reviews') : ''}</p>
        <select value={rating} aria-label="Filter by rating" onChange={e => { setRating(Number(e.target.value)); setPage(1); }}
          className="min-h-11 rounded-xl border border-stone-200 bg-white px-3 text-base">
          <option value={0}>All ratings</option>
          {[5,4,3,2,1].map(score => <option key={score} value={score}>{score} {score === 1 ? 'star' : 'stars'}</option>)}
        </select>
      </div>
      </>}
      {isLoading ? <p role="status" className="py-8 text-center text-sm">Loading reviews…</p> :
        isError ? <div role="alert" className="space-y-3 rounded-2xl bg-white p-6 text-center">
          <p>Couldn’t load reviews.</p><button type="button" className={secondary} onClick={() => refetch()}>Try again</button>
        </div> :
        !data?.data.length ? <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-stone-600">
          <MessageSquareText size={26} className="mx-auto mb-3 text-orange-700" />
          {reviewId ? 'This review is no longer available.' : tab === 'pending' && !rating ? 'No reviews awaiting a reply.' : 'No reviews found.'}
        </div> :
        data.data.map(review => <ReviewCard key={review._id || review.id} review={review} onSaved={() => {
          if (tab === 'pending' && data.data.length === 1 && page > 1) move(page - 1);
        }} />)}
      {(pages > 1 || page > 1) && <nav className="flex items-center justify-between gap-2 pb-6" aria-label="Review pages">
        <button type="button" aria-label="Previous page" className={secondary} onClick={() => move(page-1)} disabled={page<=1}><ChevronLeft size={18}/></button>
        <span className="text-sm">{page} / {Math.max(pages,page)}</span>
        <button type="button" aria-label="Next page" className={secondary} onClick={() => move(page+1)} disabled={page>=pages}><ChevronRight size={18}/></button>
      </nav>}
    </div>
  );
}
