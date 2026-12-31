"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { CheckCircle2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/providers/auth-provider";
import { useCreateReview } from "@/hooks/api/use-reviews";
import { reviewsApi, type ReviewPrompt } from "@/services/api/reviews.api";
import { orderReference } from "@/lib/order-reference";
import { handleApiError } from "@/lib/axios";

const labels = ["Tap a star to rate", "Poor", "Fair", "Good", "Very good", "Excellent"];

export function DeliveryReviewPrompt() {
  const path = usePathname() ?? "";
  const { user, isLoading } = useAuth();
  const account = user?._id || user?.id;
  // Never interrupt checkout, sign-in, account forms or payment redirects.
  const allowed = path === "/" || path === "/homemade" || path === "/customer" ||
    path === "/customer/orders" || path.startsWith("/customer/orders/") || path.startsWith("/orders/");
  if (!allowed || isLoading || user?.role !== "customer" || !account) return null;
  return <CustomerPrompt key={account} account={account} />;
}

function CustomerPrompt({ account }: { account: string }) {
  const client = useQueryClient();
  const key = ["reviews", "prompt", account] as const;
  const { data } = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => reviewsApi.getPrompt(signal),
    refetchOnWindowFocus: "always",
    refetchInterval: 60_000,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const [closed, setClosed] = useState("");
  if (!data?.orderId || closed === data.orderId) return null;

  const close = (skip: boolean) => {
    setClosed(data.orderId);
    client.setQueryData(key, null);
    try { localStorage.setItem("meal-review:" + account, data.orderId); } catch { /* private browsing */ }
    if (skip) void reviewsApi.dismissPrompt(data.orderId).catch(() => {
      // The local flag suppresses the prompt even if the connection dropped.
    });
  };
  return <ReviewSheet key={data.orderId} order={data} account={account} close={close} />;
}

function ReviewSheet({ order, account, close }: {
  order: ReviewPrompt; account: string; close: (_skip: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const create = useCreateReview();

  useEffect(() => {
    let timer: number;
    const showWhenFree = () => {
      try { if (localStorage.getItem("meal-review:" + account) === order.orderId) return; } catch {}
      if (document.hidden || document.querySelector('[data-token-reward], [role="dialog"], [role="alertdialog"], dialog[open]') ||
          document.activeElement?.matches('input, textarea, [contenteditable="true"]')) {
        timer = window.setTimeout(showWhenFree, 1000);
        return;
      }
      setOpen(true);
    };
    timer = window.setTimeout(showWhenFree, 600);
    return () => window.clearTimeout(timer);
  }, [order.orderId, account]);

  const submit = async () => {
    if (!rating || create.isPending) return;
    setError("");
    try {
      await create.mutateAsync({
        orderId: order.orderId, storeRating: rating, storeComment: comment.trim() || undefined,
      });
      close(false);
      toast.success("Thanks for reviewing your meal!");
    } catch (err) {
      if (/review already exists/i.test(handleApiError(err))) {
        close(false);
        toast.info("This order has already been reviewed.");
      } else {
        setError("Couldn’t save your review. Please try again.");
      }
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={next => { if (!next && !create.isPending) close(true); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[10000] bg-stone-950/50" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-[10001] mx-auto max-h-[94dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-3xl bg-white px-5 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] text-stone-900 shadow-xl outline-none sm:bottom-1/2 sm:translate-y-1/2 sm:rounded-3xl sm:p-7"
          onOpenAutoFocus={event => { event.preventDefault(); document.getElementById("meal-review-heading")?.focus(); }}>
          <Dialog.Close disabled={create.isPending} aria-label="Close review"
            className="absolute top-2 right-2 grid size-11 place-items-center rounded-full text-stone-600 hover:bg-stone-100">
            <X size={20} />
          </Dialog.Close>
          <Dialog.Description className="flex items-center gap-1.5 pr-8 text-sm font-semibold text-emerald-800">
            <CheckCircle2 size={16} /> Delivered · Order #{orderReference({id: order.orderId, orderNumber: order.orderNumber})}
          </Dialog.Description>
          <Dialog.Title className="mt-2 text-2xl font-bold tracking-tight">
            <span id="meal-review-heading" tabIndex={-1} className="outline-none">How was your meal?</span>
          </Dialog.Title>
          <fieldset className="my-4 rounded-2xl bg-orange-50 py-3 text-center">
            <legend className="sr-only">Meal rating out of 5</legend>
            <div className="flex justify-center">
              {[1, 2, 3, 4, 5].map(star => (
                <label key={star} className="grid size-12 cursor-pointer place-items-center rounded-xl has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-orange-700">
                  <input className="sr-only" type="radio" name="meal-rating" value={star}
                    aria-label={star + (star === 1 ? " star" : " stars")}
                    checked={rating === star} onChange={() => setRating(star)} disabled={create.isPending} />
                  <Star size={34} strokeWidth={1.6} aria-hidden="true"
                    className={star <= rating ? "fill-orange-500 text-orange-600" : "fill-white text-orange-700/60"} />
                </label>
              ))}
            </div>
            <p className="text-sm font-semibold text-orange-900" aria-live="polite">{labels[rating]}</p>
          </fieldset>
          <label htmlFor="meal-comment" className="text-sm font-semibold">Comment <span className="font-normal text-stone-500">(optional)</span></label>
          <textarea id="meal-comment" rows={2} maxLength={1000} disabled={create.isPending}
            className="mt-1.5 block w-full resize-none rounded-xl border border-stone-300 p-3 text-base focus:border-orange-600 focus:outline-orange-600"
            placeholder="What did you like? What could be better?"
            value={comment} onChange={e => setComment(e.target.value)} />
          <p className="mt-1.5 text-xs leading-4 text-stone-600">Your comment may appear publicly. Leave out personal details.</p>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          <button type="button" onClick={submit} disabled={!rating || create.isPending}
            className="mt-5 h-12 w-full rounded-xl bg-orange-700 font-semibold text-white hover:bg-orange-800 disabled:bg-stone-200 disabled:text-stone-600">
            {create.isPending ? "Submitting…" : "Submit review"}
          </button>
          <Dialog.Close disabled={create.isPending} className="mt-1 min-h-11 w-full text-sm font-semibold text-stone-600">
            Skip for now
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
