"use client";
import { orderReference } from "@/lib/order-reference";

import { ordersKeys } from "@/config/query.config";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronRight, Coins, Gift, MessageSquareText, ShoppingBag, Truck } from "lucide-react";
import { useAuth } from "@/providers/auth-provider";
import { useMealDisplay } from "@/context/homemade-context";
import { ordersApi, type Order } from "@/services/api/orders.api";
import { homemadeFoodPublicApi, type Subscription } from "@/services/api/homemade-food.api";

const inProgress: Record<string, string> = {
  new: "Order received", pending: "Pending confirmation", confirmed: "Order confirmed",
  accepted: "Order accepted", preparing: "Preparing your meal", ready: "Ready for delivery",
  assigned: "Rider assigned", pickedup: "Out for delivery", paymentreceived: "Payment received",
  outfordelivery: "Out for delivery",
};

function orderStage(order: Order) {
  return inProgress[order.status?.toLowerCase().replace(/[\s_-]/g, "")];
}

function dateLabel(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata",
  });
}

function planStatus(plan: Subscription, today: string) {
  if (plan.status !== "active") return plan.status;
  if (plan.startDate?.slice(0, 10) > today) return "scheduled";
  if (plan.endDate?.slice(0, 10) < today) return "expired";
  return "active";
}

const panel = "rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5";
const row = "flex min-h-12 items-center gap-3";
const icon = "grid size-11 shrink-0 place-items-center rounded-xl";
const action = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold";

function OrderLink({ order }: { order: Order }) {
  const stage = orderStage(order);
  const Icon = stage ? Truck : ShoppingBag;
  const id = order.id || order._id;
  const meal = order.metadata?.mealType;
  return (
    <Link href={id ? '/customer/orders/' + encodeURIComponent(id) : '/customer/orders'}
      className={row + " rounded-xl hover:text-orange-800"}>
      <span className={icon + (stage ? " bg-green-100 text-green-800" : " bg-orange-50 text-orange-800")}><Icon size={21} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight">{stage || order.status}</span>
        <span className="mt-1 block text-sm text-stone-600 wrap-anywhere">
          {[meal || (id && '#' + orderReference(order)), dateLabel(order.createdAt).replace(/ \d{4}$/, "")].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="flex items-center gap-1 text-sm font-bold">
        {stage ? "Track" : order.finalPrice != null ? '₹' + order.finalPrice : 'Details'}<ChevronRight size={16} />
      </span>
    </Link>
  );
}

export default function CustomerDashboard() {
  const { user, isLoading } = useAuth();
  const { selectedSlot, open, delivery, priceLabel, loading } = useMealDisplay();
  const account = user?._id || user?.id;
  const orders = useQuery({
    queryKey: [...ordersKeys.my(), account],
    staleTime: 2000,
    enabled: !!account && !isLoading,
    queryFn: () => ordersApi.getMyOrders(),
    refetchInterval: query => query.state.data?.data?.some(orderStage) ? 15000 : false,
  });
  const plans = useQuery({
    queryKey: ["homemade-food","subscriptions","my",account],
    staleTime: 10000,
    refetchInterval: 30000,
    enabled: !!account && !isLoading,
    queryFn: () => homemadeFoodPublicApi.getMySubscriptions(),
  });

  if (isLoading) return <p role="status" className="py-6 text-center">Loading dashboard…</p>;
  if (!account) return (
    <div className={panel + " mx-auto max-w-md text-center"}>
      <h1 className="mb-4 text-xl font-bold">Sign in to see your orders and plans</h1>
      <Link href="/login?returnUrl=%2Fcustomer" className={action + " bg-orange-700 text-white"}>Sign in</Link>
    </div>
  );

  const firstName = user?.name?.trim().split(/\s+/)[0];
  const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
  const history = [...(orders.data?.data ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const active = history.filter(orderStage);
  const priority = ["active", "scheduled", "paused", "pending", "expired", "completed", "cancelled", "rejected"];
  const subscriptions = [...(plans.data?.data ?? [])].sort((a, b) =>
    priority.indexOf(planStatus(a, today)) - priority.indexOf(planStatus(b, today)) ||
    Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const plan = subscriptions[0];
  const status = plan && planStatus(plan, today);
  const ended = status === "expired" || status === "completed";
  const meals = plan?.planType === "both" ? "Lunch + Dinner" : plan?.planType === "dinner" ? "Dinner" : "Lunch";
  const orderPanel = (
    <section className={panel}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold tracking-tight">{active.length ? "Active orders" : "My orders"}</h2>
        <Link href="/customer/orders" className="inline-flex min-h-11 items-center text-sm font-bold text-orange-800">
          View all <ChevronRight size={16} />
        </Link>
      </div>
      {orders.isLoading ? <p role="status">Checking orders…</p> : orders.isError ? (
        <button onClick={() => orders.refetch()} className="min-h-11 text-sm font-semibold text-orange-800">Couldn’t load orders · Retry</button>
      ) : history.length ? (
        <div className="divide-y divide-stone-100 [&>a]:py-2">
          {(active.length ? active.slice(0, 2) : history.slice(0, 1)).map(order => <OrderLink key={order.id || order._id} order={order} />)}
        </div>
      ) : <p className="text-sm text-stone-600">Your first order will appear here.</p>}
    </section>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-4 pt-1 text-[#301b10] sm:space-y-5 sm:pt-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-bold tracking-tight wrap-anywhere sm:text-3xl">
          {firstName ? 'Hi, ' + firstName + '!' : 'Welcome back!'}
        </h1>
        {user?.tokens != null && (
          <Link href="/customer/profile" className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 text-sm font-bold text-amber-950">
            <Coins size={17} className="text-amber-700" />{user.tokens.toLocaleString('en-IN')} tokens
          </Link>
        )}
      </div>
      {active.length > 0 && orderPanel}
      <section className="relative isolate overflow-hidden rounded-3xl bg-[#402314] p-5 text-white sm:px-8 sm:py-7">
        <div className="relative z-10 w-[65%]">
          <p className="text-xs font-bold tracking-widest text-[#ffcf8c] uppercase">Today’s menu</p>
          <h2 className="mt-2 text-xl min-[375px]:text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            {open ? selectedSlot + ' from ' + priceLabel : 'Homemade thalis'}
          </h2>
          <p className="mt-1 text-sm text-orange-100">
            {loading ? 'Checking availability…' : open ? 'Delivery ' + delivery : 'Check meal availability'}
          </p>
          <Link href="/homemade" className={action + " mt-4 bg-[#ffab42] text-[#301b10] hover:bg-orange-200"}>
            {open ? 'Order ' + selectedSlot : 'View menu'} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="absolute top-1/2 -right-5 aspect-square w-[40%] max-w-60 -translate-y-1/2 overflow-hidden rounded-full border-4 border-[#ffab42] sm:right-[5%]">
          <Image src="/thali-regular.jpg" alt="" fill sizes="(max-width: 640px) 40vw, 240px" className="scale-110 object-cover" />
        </div>
      </section>
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-5">
        <section className={panel}>
          <div className="mb-3 flex items-center gap-3">
            <span className={icon + " bg-orange-100 text-orange-800"}><CalendarDays size={21} /></span>
            <h2 className="flex-1 text-lg font-bold tracking-tight">Tiffin plan</h2>
            {plan && !plans.isError && <span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${status === 'active' ? 'bg-green-100 text-green-800' : 'bg-stone-100 text-stone-700'}`}>{status}</span>}
          </div>
          {plans.isLoading ? <p role="status">Checking plans…</p> : plans.isError ? (
            <button className="min-h-11 text-sm font-semibold text-orange-800" onClick={() => plans.refetch()}>Couldn’t load plans · Retry</button>
          ) : plan ? (
            <>
              <p className="font-semibold wrap-anywhere">{plan.planName || meals + ' plan'}</p>
              <p className="mt-1 text-sm text-stone-600">{meals} · {plan.duration} days</p>
              {status === 'pending' ? <p className="mt-1 text-sm text-stone-600">Awaiting kitchen approval</p> : (
                <p className="mt-1 text-sm text-stone-600">{[dateLabel(plan.startDate?.slice(0,10)), dateLabel(plan.endDate?.slice(0,10))].filter(Boolean).join(' – ')}</p>
              )}
              <Link className={action + " mt-4 w-full bg-orange-50 text-orange-900 hover:bg-orange-100"} href="/customer/subscriptions">
                {subscriptions.length > 1 ? "View all plans" : ended ? "View renewal options" : "Manage plan"} <ArrowRight size={16} />
              </Link>
            </>
          ) : (
            <>
              <p className="text-sm leading-relaxed text-stone-600">Choose a tiffin plan for regular deliveries.</p>
              <Link href="/#subscription-plans" className={action + " mt-3 w-full bg-orange-50 text-orange-900 hover:bg-orange-100"}>
                Explore plans <ArrowRight size={16} />
              </Link>
            </>
          )}
        </section>
        <div className="min-w-0 space-y-4">
          {!active.length && orderPanel}
          <Link href="/customer/reviews" className={panel + " " + row + " hover:border-orange-300"}>
            <span className={icon + " bg-orange-50 text-orange-800"}><MessageSquareText size={21} /></span>
            <span className="flex-1">
              <span className="block font-bold">My reviews</span>
              <span className="text-sm text-stone-600">See your ratings and replies from Tommalu</span>
            </span>
            <ChevronRight size={18} />
          </Link>
          <Link href="/customer/refer-and-earn" className={panel + " " + row + " hover:border-orange-300"}>
            <span className={icon + " bg-green-50 text-green-800"}><Gift size={21} /></span>
            <span className="flex-1">
              <span className="block font-bold">Refer &amp; earn</span>
              <span className="text-sm text-stone-600">Share your referral code</span>
            </span>
            <ChevronRight size={18} />
          </Link>
        </div>
      </div>
    </div>
  );
}
