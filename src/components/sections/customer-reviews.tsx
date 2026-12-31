"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, ChevronLeft, ChevronRight, Star } from "lucide-react";

type Review = { rating: number; comment: string };
type Summary = { average: number | null; count: number; reviews: Review[] };

const api = process.env.NEXT_PUBLIC_API_URL || "https://tommalubackendservice.vercel.app/api";

function ReviewCard({ review, active }: { review: Review; active: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const long = review.comment.length > 155;
  return (
    <li className={"w-full min-w-0 shrink-0 snap-start rounded-2xl border border-orange-100 bg-white p-5 sm:p-6 " +
      (active ? "" : "max-h-28 overflow-hidden md:max-h-none md:overflow-visible")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="img" aria-label={review.rating + " out of 5 stars"} className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map(n => (
            <Star key={n} size={17} fill="currentColor" aria-hidden="true"
              className={n <= review.rating ? "text-orange-600" : "text-stone-200"} />
          ))}
        </span>
        <span className="flex items-center gap-1 text-xs font-medium text-emerald-800">
          <BadgeCheck size={16} aria-hidden="true" /> Verified order
        </span>
      </div>
      <blockquote dir="auto" className="mt-4 text-base leading-relaxed text-stone-800 [overflow-wrap:anywhere]">
        {long && !expanded ? review.comment.slice(0, 155).trimEnd() + "…" : review.comment}
      </blockquote>
      {long && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="min-h-11 text-sm font-semibold text-orange-800 underline underline-offset-4">
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </li>
  );
}

export function CustomerReviews() {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLUListElement>(null);
  // The existing create-review mutation invalidates the reviews query family.
  const { data: summary } = useQuery<Summary | null>({
    queryKey: ["reviews", "homepage"],
    retry: false,
    queryFn: async () => {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(api.replace(/\/$/, "") + "/reviews/homepage", {
          signal: controller.signal, credentials: "omit", cache: "no-store",
        });
        if (!response.ok) return null;
        const { success, data } = await response.json();
        return success && data?.count > 0 && Number.isFinite(data.average) && Array.isArray(data.reviews)
          ? data : null;
      } finally {
        window.clearTimeout(timeout);
      }
    },
  });

  if (!summary) return null;
  const { count, average, reviews } = summary;
  const multiple = reviews.length > 1;
  const move = (next: number) => {
    const list = track.current;
    if (!list) return;
    list.scrollTo({
      left: (list.scrollWidth - list.clientWidth) * next / (reviews.length - 1),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };
  const control = "flex size-11 items-center justify-center rounded-full border border-orange-200 bg-white text-orange-900 disabled:opacity-40";

  return (
    <section aria-labelledby="reviews-heading" className="bg-[#fffaf4] px-4 py-8 text-[#301b10] sm:py-12">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <div>
            <h2 id="reviews-heading" className="text-2xl font-bold tracking-tight sm:text-3xl">
              {reviews.length ? "Customer reviews" : "Customer ratings"}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-600">
              <BadgeCheck size={16} className="text-emerald-800" aria-hidden="true" />
              Based on {count.toLocaleString("en-IN")} verified {count === 1 ? "rating" : "ratings"}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <strong className="text-3xl font-bold tracking-tight">{average?.toFixed(1)}<span className="text-base font-medium text-stone-600"> / 5</span></strong>
            <div aria-hidden="true" className="flex gap-1">
              {[0, 1, 2, 3, 4].map(i => (
                <span key={i} className="relative block size-5 text-stone-200">
                  <Star size={20} fill="currentColor" />
                  <span className="absolute inset-y-0 left-0 overflow-hidden text-orange-600"
                    style={{ width: Math.min(1, Math.max(0, (average ?? 0) - i)) * 100 + "%" }}>
                    <Star size={20} className="max-w-none" fill="currentColor" />
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
        {reviews.length > 0 && (
          <ul id="review-cards" ref={track} aria-label="Recent meal reviews"
            onScroll={event => {
              const list = event.currentTarget;
              setIndex(Math.max(0, Math.min(reviews.length - 1, Math.round(list.scrollLeft * (reviews.length - 1) / Math.max(1, list.scrollWidth - list.clientWidth)))));
            }}
            className={"mt-5 flex snap-x snap-mandatory items-start gap-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:items-stretch " +
              (reviews.length === 3 ? "md:grid-cols-3" : multiple ? "md:grid-cols-2" : "md:grid-cols-1")}>
            {reviews.map((review, i) => <ReviewCard key={i + review.comment} review={review} active={i === index} />)}
          </ul>
        )}
        {multiple && (
          <div className="mt-3 flex items-center justify-center gap-4 md:hidden">
            <button type="button" aria-controls="review-cards" aria-label="Previous review" className={control}
              disabled={index === 0} onClick={() => move(index - 1)}><ChevronLeft size={19} /></button>
            <span aria-live="polite" className="text-sm font-semibold tabular-nums">{index + 1} / {reviews.length}</span>
            <button type="button" aria-controls="review-cards" aria-label="Next review" className={control}
              disabled={index === reviews.length - 1} onClick={() => move(index + 1)}><ChevronRight size={19} /></button>
          </div>
        )}
      </div>
    </section>
  );
}
