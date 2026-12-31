"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Pencil, Star } from "lucide-react";
import { MealReviewSheet } from "@/components/reviews/meal-review-sheet";
import { useMyReviews } from "@/hooks/api/use-reviews";
import { useReviewNotice } from "@/hooks/use-review-notice";
import { orderReference } from "@/lib/order-reference";
import type { Review } from "@/services/api/reviews.api";

export default function CustomerReviewsPage() {
  const reviewId = useSearchParams()?.get("reviewId") || undefined;
  return <CustomerReviews key={reviewId || "list"} reviewId={reviewId} />;
}

function CustomerReviews({ reviewId }: { reviewId?: string }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useMyReviews({ reviewId, page, limit: 20 });
  const reviews = data?.data ?? [];
  const pages = data?.pagination.totalPages ?? 0;
  useReviewNotice(reviews[0]?._id || reviews[0]?.id);

  return (
    <div className="mx-auto max-w-2xl space-y-4 text-stone-900">
      <header className="flex flex-wrap items-center justify-between gap-x-4">
        <h1 className="text-2xl font-bold tracking-tight">{reviewId ? "My review" : "My Reviews"}</h1>
        <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-orange-800"
          href={reviewId ? "/customer/reviews" : "/customer/orders"}>
          {reviewId ? "← All my reviews" : "Review a delivered order"}
        </Link>
      </header>
      {isLoading ? (
        <p role="status">Loading reviews…</p>
      ) : isError ? (
        <div role="alert">Couldn’t load reviews. <button className="min-h-11 underline" onClick={() => refetch()}>Try again</button></div>
      ) : !reviews.length ? (
        <p className="rounded-2xl bg-white p-5 text-sm text-stone-600">
          {reviewId ? "This review is unavailable." : "No reviews yet. You can rate your meal after delivery."}
        </p>
      ) : reviews.map(review => <ReviewCard key={review._id || review.id} review={review} />)}
      {!reviewId && (pages > 1 || page > 1) && (
        <nav aria-label="Reviews" className="flex items-center justify-between text-sm font-semibold">
          <button className="min-h-11 text-orange-800 disabled:text-stone-400" disabled={page === 1 || isLoading}
            onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page}</span>
          <button className="min-h-11 text-orange-800 disabled:text-stone-400" disabled={page >= pages || isLoading}
            onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}

function ReviewCard({ review }: { review: Review }) {
  const [editing, setEditing] = useState(false);
  const [openedAt] = useState(() => Date.now());
  const editable = review.status === "active" && review.editableUntil && new Date(review.editableUntil).getTime() > openedAt;
  const reference = orderReference(review.orderId);
  return (
    <article className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 [overflow-wrap:anywhere] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <div>
          <h2 className="font-semibold">Order #{reference}</h2>
          <p className="text-xs text-stone-600">{new Date(review.createdAt).toLocaleDateString("en-IN", {
            timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric",
          })}</p>
        </div>
        {editable && (
          <button className="flex min-h-11 items-center gap-1.5 px-2 text-sm font-semibold text-orange-800"
            onClick={() => setEditing(true)}>
            <Pencil size={15} aria-hidden /> Edit
          </button>
        )}
      </div>
      <div role="img" aria-label={review.storeRating + " out of 5 stars"} className="flex gap-1">
        {[1, 2, 3, 4, 5].map(star => (
          <Star key={star} size={21} aria-hidden className={star <= review.storeRating ? "fill-orange-500 text-orange-600" : "text-stone-300"} />
        ))}
      </div>
      {review.storeComment && <p dir="auto" className="whitespace-pre-wrap text-sm leading-6">{review.storeComment}</p>}
      {review.adminReply?.text && (
        <section className="rounded-xl bg-orange-50 p-3">
          <h3 className="mb-1 text-sm font-bold text-orange-900">Tommalu replied</h3>
          <p dir="auto" className="whitespace-pre-wrap text-sm leading-6">{review.adminReply.text}</p>
          <p className="mt-2 text-xs text-stone-600">{new Date(review.adminReply.repliedAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
          })}</p>
        </section>
      )}
      {review.storeResponse?.response && (
        <section className="rounded-xl bg-stone-50 p-3 text-sm">
          <h3 className="mb-1 font-semibold">Previous reply</h3>
          <p dir="auto" className="whitespace-pre-wrap">{review.storeResponse.response}</p>
        </section>
      )}
      {editing && <MealReviewSheet review={review} reference={reference} onClose={() => setEditing(false)} />}
    </article>
  );
}
