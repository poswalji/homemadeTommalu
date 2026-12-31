"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MealReviewSheet } from "./meal-review-sheet";
import { useAuth } from "@/providers/auth-provider";
import { reviewsApi, type ReviewPrompt } from "@/services/api/reviews.api";
import { orderReference } from "@/lib/order-reference";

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

  useEffect(() => {
    let timer: number;
    const showWhenFree = () => {
      try { if (localStorage.getItem("meal-review:" + account) === order.orderId) return; } catch {}
      if (document.querySelector('[data-review-order="' + order.orderId + '"]')) return;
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

  if (!open) return null;
  return <MealReviewSheet prompt orderId={order.orderId} onClose={close}
    reference={orderReference({ id: order.orderId, orderNumber: order.orderNumber })} />;
}
