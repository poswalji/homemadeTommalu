"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { useCreateReview, useUpdateReview } from "@/hooks/api/use-reviews";
import type { Review } from "@/services/api/reviews.api";
import { handleApiError } from "@/lib/axios";

const labels = ["Tap a star to rate", "Poor", "Fair", "Good", "Very good", "Excellent"];

type Props = {
  reference: string;
  onClose: (_skipped: boolean) => void;
} & (
  | { orderId: string; prompt?: boolean; review?: never }
  | { review: Review; orderId?: never; prompt?: never }
);

export function MealReviewSheet({ reference, orderId, review, prompt, onClose }: Props) {
  const [rating, setRating] = useState(review?.storeRating ?? 0);
  const [comment, setComment] = useState(review?.storeComment ?? "");
  const [error, setError] = useState("");
  const create = useCreateReview();
  const update = useUpdateReview();
  const pending = create.isPending || update.isPending;

  const submit = async () => {
    if (!rating || pending) return;
    setError("");
    try {
      // Keep the existing API keys so editing a meal leaves older item and delivery feedback intact.
      const data = { storeRating: rating, storeComment: comment.trim() };
      if (review) {
        await update.mutateAsync({ id: review._id || review.id, data });
      } else {
        await create.mutateAsync({ orderId, storeRating: rating, storeComment: data.storeComment || undefined });
      }
      onClose(false);
      toast.success(review ? "Review updated" : "Thanks for reviewing your meal!");
    } catch (err) {
      const message = handleApiError(err);
      if (!review && /review already exists/i.test(message)) {
        onClose(false);
        toast.info("This order has already been reviewed.");
      } else {
        setError(/within 24 hours/i.test(message) ? "The 24-hour edit window has closed." :
          "Couldn’t save your review. Please try again.");
      }
    }
  };

  return (
    <Dialog.Root open onOpenChange={next => { if (!next && !pending) onClose(true); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-stone-950/50" />
        <Dialog.Content
          data-review-order={orderId}
          className="fixed inset-x-0 bottom-0 z-[10001] mx-auto max-h-[94dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] text-stone-900 shadow-xl outline-none sm:bottom-1/2 sm:translate-y-1/2 sm:rounded-3xl sm:p-7"
          onOpenAutoFocus={event => { event.preventDefault(); document.getElementById("meal-review-heading")?.focus(); }}>
          <Dialog.Close disabled={pending} aria-label="Close review"
            className="absolute top-2 right-2 grid size-11 place-items-center rounded-full text-stone-600 hover:bg-stone-100">
            <X size={20} />
          </Dialog.Close>
          <Dialog.Description className="flex items-center gap-1.5 pr-8 text-sm font-semibold text-emerald-800">
            <CheckCircle2 size={16} /> Delivered · Order #{reference}
          </Dialog.Description>
          <Dialog.Title className="mt-2 text-2xl font-bold tracking-tight">
            <span id="meal-review-heading" tabIndex={-1} className="outline-none">{review ? "Edit your review" : "How was your meal?"}</span>
          </Dialog.Title>
          <fieldset className="my-4 rounded-2xl bg-orange-50 py-3 text-center">
            <legend className="sr-only">Meal rating out of 5</legend>
            <div className="flex justify-center">
              {[1, 2, 3, 4, 5].map(star => (
                <label key={star} className="grid size-12 cursor-pointer place-items-center rounded-xl has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-700">
                  <input className="sr-only" type="radio" name="meal-rating" value={star}
                    aria-label={star + (star === 1 ? " star" : " stars")}
                    checked={rating === star} onChange={() => setRating(star)} disabled={pending} />
                  <Star size={34} strokeWidth={1.6} aria-hidden="true"
                    className={star <= rating ? "fill-orange-500 text-orange-600" : "fill-white text-orange-700/60"} />
                </label>
              ))}
            </div>
            <p className="text-sm font-semibold text-orange-900" aria-live="polite">{labels[rating]}</p>
          </fieldset>
          <label htmlFor="meal-comment" className="text-sm font-semibold">Comment <span className="font-normal text-stone-500">(optional)</span></label>
          <textarea id="meal-comment" rows={2} maxLength={1000} disabled={pending}
            className="mt-1.5 block w-full resize-none rounded-xl border border-stone-300 p-3 text-base focus:border-orange-600 focus:outline-orange-600"
            placeholder="What did you like? What could be better?"
            value={comment} onChange={e => setComment(e.target.value)} />
          <p className="mt-1.5 text-xs leading-4 text-stone-600">Your comment may appear publicly. Leave out personal details.</p>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          <button type="button" onClick={submit} disabled={!rating || pending}
            className="mt-5 h-12 w-full rounded-xl bg-orange-700 font-semibold text-white hover:bg-orange-800 disabled:bg-stone-200 disabled:text-stone-600">
            {pending ? "Saving…" : review ? "Save changes" : "Submit review"}
          </button>
          <Dialog.Close disabled={pending} className="mt-1 min-h-11 w-full text-sm font-semibold text-stone-600">
            {prompt ? "Skip for now" : "Cancel"}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
