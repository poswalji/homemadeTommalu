"use client";

import { useAuth } from "@/providers/auth-provider";
import { useState } from "react";
import { ArrowRight, CalendarDays, ChevronDown, Plus, Utensils } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { subscriptionDetails } from "@/lib/subscription-checkout";
import { useSubscriptionPlans, useMySubscriptions, useSubmitPauseRequest } from "@/hooks/api/use-homemade-food";
import type { Subscription } from "@/services/api/homemade-food.api";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

type Plan = Subscription & {
  paymentStatus?: string;
  renewedBy?: string;
  todayDeliveries?: {dateString:string; slot:string; status:string; deliveredAt?:string}[];
  pausedDaysUsed?: number;
  pauseRequests?: { date: string; status: string }[];
};

const button = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50";
const primary = button + " bg-[#c94208] text-white hover:bg-orange-800";
const input = "mt-1.5 min-h-12 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 text-base font-normal";
const dateText = (value: string) => value ? new Date(value.slice(0,10) + 'T12:00:00').toLocaleDateString('en-IN', {day:'numeric',month:'short',year:'numeric'}) : 'To be confirmed';
const slot = (type: string) => type === 'both' ? 'Lunch + Dinner' : type === 'lunch' ? 'Lunch' : 'Dinner';
const deliveryLabels: Record<string,string> = {
  scheduled:'Scheduled', pending:'Pending', assigned:'Rider assigned', accepted:'Rider accepted',
  picked_up:'Picked up', out_for_delivery:'Out for delivery', delivered:'Delivered',
  failed:'Delivery failed', skipped:'Skipped', cancelled:'Cancelled'
};
// Old records may contain repeated approvals. Keep distinct decisions and dates.
function leaveHistory(plan:Plan) {
  const seen = new Set<string>();
  return (plan.pauseRequests || []).filter(entry=>{
    const key=entry.date.slice(0,10)+'/'+entry.status;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
const pending = (plan: Plan) => (plan.pauseRequests || []).filter(p => p.status === 'pending' && p.date.slice(0,10)>=new Date(Date.now()+19800000).toISOString().slice(0,10)).length;
const limitReached = (plan: Plan) => (plan.pausedDaysUsed || 0) + pending(plan) >= 2;

export default function MySubscriptionsPage() {
  const {user} = useAuth();
  const subscriptions = useMySubscriptions(user?._id || user?.id);
  const options = useSubscriptionPlans();
  const submitPause = useSubmitPauseRequest();
  const router = useRouter();
  const [renewal, setRenewal] = useState<Plan | null>(null);
  const [pauseId, setPauseId] = useState('');
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const ist = Date.now() + 19800000;
  const today = new Date(ist).toISOString().slice(0,10);
  const tomorrow = new Date(ist + 86400000).toISOString().slice(0,10);
  const statusOf = (plan: Plan) => {
    if (plan.status !== 'active') return plan.status;
    if (plan.startDate?.slice(0,10) > today) return 'scheduled';
    if (plan.endDate?.slice(0,10) < today) return 'expired';
    return 'active';
  };
  const rank = ['active','scheduled','paused','pending','expired','completed','cancelled','rejected'];
  const plans: Plan[] = [...(subscriptions.data?.data || [])].sort((a,b) =>
    rank.indexOf(statusOf(a)) - rank.indexOf(statusOf(b)) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pause = plans.find(p => p._id === pauseId);
  const minDate = pause && pause.startDate?.slice(0,10) > tomorrow ? pause.startDate.slice(0,10) : tomorrow;
  const maxDate = pause?.endDate?.slice(0,10);
  const duplicate = pause?.pauseRequests?.some(p => p.date.slice(0,10) === date && p.status !== 'rejected');
  const available = (options.data?.data || []).filter(p => p.planType === renewal?.planType && p.isActive !== false);

  async function requestDayOff() {
    if (!pause || !date || duplicate || date < minDate || (maxDate && date > maxDate) || limitReached(pause) || submitPause.isPending) return;
    try {
      await submitPause.mutateAsync({ id: pause._id, date, reason: reason.trim() });
      toast.success("Day off requested");
      setPauseId('');
    } catch (error: any) {
      if (error.response?.status===409) void subscriptions.refetch();
      toast.error(error.response?.data?.error?.message || error.response?.data?.message || 'Could not submit request');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 pt-1 text-[#301b10] sm:pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Tiffin plans</h1>
        <Link href="/#subscription-plans" className={button + " bg-orange-100 text-orange-900"}><Plus size={16} /> Browse plans</Link>
      </div>
      {subscriptions.isLoading ? <p role="status">Loading plans…</p> : subscriptions.isError ? (
        <button className={button + " text-orange-800"} onClick={() => subscriptions.refetch()}>Couldn’t load your plans · Retry</button>
      ) : !plans.length ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-7 text-center">
          <Utensils size={28} className="mx-auto mb-3 text-orange-700" />
          <h2 className="font-bold">No subscriptions yet</h2>
          <p className="mt-1 text-sm text-stone-600">Browse tiffin plans to start regular deliveries.</p>
        </div>
      ) : plans.map(plan => {
        const state = statusOf(plan);
        const current = state === 'active' || state === 'scheduled';
        const renew = !plan.renewedBy && ['active','expired','completed'].includes(state) && plan.startDate?.slice(0,10) <= today;
        const dayOff = plan.pauseRequests?.some(p=>p.status==='approved' && p.date.slice(0,10)===today);
        const successor = plans.find(p=>p._id===plan.renewedBy);
        const canPause = current && plan.endDate?.slice(0,10) >= tomorrow && !limitReached(plan);
        return (
          <article key={plan._id} className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xs">
            <div className={current ? "bg-[#402314] p-4 text-white sm:p-6" : "bg-[#fff2df] p-4 sm:p-6"}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">{slot(plan.planType)} · {plan.duration} days</span>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-stone-800 capitalize">{state}</span>
              </div>
              <div className="mt-3 flex items-start justify-between gap-3">
                <h2 className="min-w-0 text-xl font-bold leading-tight tracking-tight wrap-anywhere">{plan.planName || 'Homemade tiffin'}</h2>
                {plan.price != null && <strong className="text-xl">₹{plan.price.toLocaleString('en-IN')}</strong>}
              </div>
              <p className="mt-2 text-sm">{plan.quantity || 1} tiffin{plan.quantity > 1 ? 's' : ''}
                {plan.paymentStatus === 'refund_required' ? ' · Refund pending'
                  : plan.paymentStatus === 'refunded' ? ' · Refunded'
                  : plan.paymentStatus === 'paid' ? ' · Paid'
                  : ['rejected','cancelled'].includes(state) ? null
                  : plan.paymentStatus === 'failed' ? ' · Payment failed'
                  : plan.paymentStatus === 'pending' ? ' · Payment pending' : null}
              </p>
            </div>
            <div className="space-y-3 p-4 sm:p-6">
              {state === 'pending' ? <p className="text-sm">Awaiting kitchen approval</p> : (
                <div className="flex items-center gap-2 text-sm font-semibold"><CalendarDays size={17} className="shrink-0 text-orange-700" />
                  {dateText(plan.startDate)} – {dateText(plan.endDate)}
                </div>
              )}
              <p className="text-xs text-stone-500">Plan #{plan._id.slice(-8).toUpperCase()}</p>
              {state==='active' && <section aria-label="Today’s deliveries" className="space-y-2 rounded-2xl bg-orange-50 p-3 text-sm">
                <div className="flex items-center justify-between"><strong>Today’s deliveries</strong>
                  <button type="button" className="min-h-10 px-2 font-semibold text-orange-800" disabled={subscriptions.isFetching}
                    onClick={()=>subscriptions.refetch()}>{subscriptions.isFetching ? 'Updating…' : 'Refresh'}</button>
                </div>
                {dayOff ? <p>Approved day off · No delivery today</p> :
                  (plan.planType==='both' ? ['lunch','dinner'] : [plan.planType]).map(meal=>{
                    const stop=plan.todayDeliveries?.find(d=>d.dateString===today && d.slot===meal);
                    return <div key={meal} className="flex flex-wrap items-center justify-between gap-1">
                      <span>{slot(meal)}</span>
                      <strong className={stop?.status==='delivered'?'text-green-800':'text-stone-700'}>
                        {stop ? deliveryLabels[stop.status] || 'Awaiting update' : 'Awaiting update'}
                        {stop?.status==='delivered' && stop.deliveredAt && ' · ' + new Date(stop.deliveredAt).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})}
                      </strong>
                    </div>;
                  })}
              </section>}
              {(current || !!plan.pauseRequests?.length) && (
                <details className="group border-y border-stone-100">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm text-stone-700">
                    Days off · {plan.pausedDaysUsed || 0} used · {Math.max(0,2-(plan.pausedDaysUsed || 0)-pending(plan))} left{pending(plan) > 0 && ' · ' + pending(plan) + ' pending'}
                    <ChevronDown size={16} className="ml-auto shrink-0 group-open:rotate-180" />
                  </summary>
                  {plan.pauseRequests?.length ? leaveHistory(plan).map((p,i) => (
                    <p key={i} className="flex justify-between pb-3 text-sm">{dateText(p.date)}<span className="font-semibold capitalize">{p.status==='pending' && p.date.slice(0,10)<today ? 'Date passed' : p.status}</span></p>
                  )) : <p className="pb-3 text-sm text-stone-600">No days off requested.</p>}
                </details>
              )}
              {plan.renewedBy && <p className="text-sm font-semibold text-green-800">{successor?.status==='active' ? (statusOf(successor)==='scheduled' ? 'Renewed · Starts '+dateText(successor.startDate) : 'Renewed') : successor?.status==='pending' ? 'Renewal awaiting approval' : 'Renewal submitted'}</p>}
              {(renew || canPause) && (
                <div className="flex flex-wrap gap-2">
                  {canPause && <button className={button + " flex-1 border border-stone-200"} onClick={() => {
                    setDate(''); setReason(''); setPauseId(plan._id);
                  }}>Request day off</button>}
                  {renew && <button className={primary + " flex-1"} onClick={() => setRenewal(plan)}>Renew plan <ArrowRight size={16} /></button>}
                </div>
              )}
            </div>
          </article>
        );
      })}
      <Dialog open={!!renewal} onOpenChange={open => {if (!open) setRenewal(null);}}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-2xl sm:max-w-md">
          <DialogTitle>Renew {renewal && slot(renewal.planType)}</DialogTitle>
          <DialogDescription>
            {renewal && renewal.endDate?.slice(0,10) >= today
              ? 'Your next plan starts after ' + dateText(renewal.endDate) + ' or on approval, whichever is later.'
              : 'Your next plan starts on approval.'} Choose a plan to review at checkout.
          </DialogDescription>
          {options.isLoading ? <p>Loading plans…</p> : options.isError ? <button className={button} onClick={() => options.refetch()}>Retry</button>
            : !available.length ? <p>No matching plans available right now.</p> : available.map(p => (
              <button key={p._id} className="cursor-pointer rounded-xl border border-orange-200 bg-orange-50 p-4 text-left wrap-anywhere" onClick={() => {
                if (!renewal) return;
                const currentPlan=plans.find(plan=>plan._id===renewal._id);
                if (!currentPlan || currentPlan.renewedBy || !['active','expired','completed'].includes(statusOf(currentPlan))) {
                  setRenewal(null);
                  toast.error('Plan changed. Check your latest subscription.');
                  return;
                }
                sessionStorage.setItem('checkoutOrderDetails', JSON.stringify(subscriptionDetails(p, currentPlan)));
                router.push('/checkout');
              }}>
                <strong className="block">{p.title} · {p.duration || 30} days</strong>
                <span className="text-sm">₹{p.price * (renewal?.quantity || 1)} total · ₹{(p.price / ((p.duration || 30) * (p.planType === 'both' ? 2 : 1))).toFixed(2)} per meal</span>
              </button>
            ))}
        </DialogContent>
      </Dialog>
      <Dialog open={!!pause} onOpenChange={open => {if (!open) setPauseId('');}}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto rounded-2xl sm:max-w-md">
          <DialogTitle>Request a day off</DialogTitle>
          <DialogDescription>Up to 2 days per plan. Each approved day extends your plan by one day.</DialogDescription>
          <label className="min-w-0 text-sm font-semibold">Date
            <input type="date" className={input} min={minDate} max={maxDate} value={date} onChange={e => setDate(e.target.value)} />
          </label>
          {duplicate && <p role="alert" className="text-sm text-red-700">Already requested for this date.</p>}
          <label className="text-sm font-semibold">Reason (optional)
            <input className={input} value={reason} onChange={e => setReason(e.target.value)} placeholder="Going out of town" />
          </label>
          <button disabled={!pause || limitReached(pause) || !date || duplicate || date < minDate || (!!maxDate && date > maxDate) || submitPause.isPending}
            onClick={requestDayOff} className={primary}>{submitPause.isPending ? 'Submitting…' : 'Submit request'}</button>
          <button className={button} onClick={() => setPauseId('')}>Cancel</button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
