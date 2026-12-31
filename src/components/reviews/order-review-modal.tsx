"use client";

import Link from "next/link";
import { useState } from "react";
import { Star } from "lucide-react";
import { useMyReviews } from "@/hooks/api/use-reviews";
import { orderReference } from "@/lib/order-reference";
import type { Order } from "@/services/api/orders.api";
import { MealReviewSheet } from "./meal-review-sheet";

export function OrderReviewAction({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const delivered = order.status?.toLowerCase() === "delivered";
  const orderId = order.id || order._id;
  const { data, isError, refetch } = useMyReviews({ orderId, limit: 1 }, delivered && !!orderId);
  if (!delivered || !orderId) return null;
  if (isError) return <button className="min-h-11 underline" onClick={() => refetch()}>Retry review check</button>;
  if (!data?.eligible) return null;

  if (data.total > 0) {
    const reviewId = data.data[0]?._id || data.data[0]?.id;
    return (
      <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-orange-800"
        href={reviewId ? "/customer/reviews?reviewId=" + reviewId : "/customer/reviews"}>
        <Star size={18} aria-hidden /> View my review
      </Link>
    );
  }

  return (
    <>
      <button type="button" className="my-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-5 font-semibold text-white hover:bg-orange-800 sm:w-auto"
        onClick={() => setOpen(true)}>
        <Star size={19} aria-hidden /> Write a review
      </button>
      {open && <MealReviewSheet key={orderId} orderId={orderId} reference={orderReference(order)}
        onClose={skipped => {
          setOpen(false);
          if (!skipped) void refetch();
        }} />}
    </>
  );
}
