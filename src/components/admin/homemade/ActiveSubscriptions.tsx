'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { subscriptionApi } from '@/services/api/subscription.api';
import { EditSubscriptionPeriodModal } from '@/components/admin/subscription/EditSubscriptionPeriodModal';
import { EditSubscriptionPriceModal } from '@/components/admin/subscription/EditSubscriptionPriceModal';
import { AdminPauseModal } from '@/components/admin/subscription/AdminPauseModal';
import { SubscriptionDetailModal } from '@/components/admin/subscription/SubscriptionDetailModal';
import { EditFullSubscriptionModal } from '@/components/admin/subscription/EditFullSubscriptionModal';
interface Subscription {
  _id: string;
  customerName: string;
  mobileNumber: string;
  deliveryAddress?: {
    street: string;
    landmark?: string;
    city: string;
    pincode: string;
  };
  planName: string;
  planType: string;
  startDate: string;
  endDate: string;
  price: number;
  status: string;
  duration: number;
  quantity?: number;
  rotiPreference?: string;
  adminNotes?: string;
  manualChannel?: string;
  paymentStatus?: string;
  amountReceived?: number;
  paymentMethod?: string;
  deliverySequence?: number;
  pausedDaysUsed?: number;
  pauseRequests?: Array<{ _id: string; date: string; status: string; reason: string }>;
}

import { MapPin, Phone, Search, RefreshCw, MessageCircle, ChevronDown, Sun, Moon } from 'lucide-react';
import { toast } from 'sonner';
import { dayLabel, isoDay, panel, field, secondary, primary, slots } from './subscription-ui';
import { rupees } from '@/components/admin/DiscountBreakdown';

const pending = (s: Subscription) => s.pauseRequests?.filter((r) => r.status === 'pending') || [];
function daysLeft(s: Subscription, today: string) {
  const end = Date.parse(s.endDate);
  if (!Number.isFinite(end)) return null;
  return (Date.parse(s.endDate.slice(0,10)) - Date.parse(today)) / 86400000;
}
const scheduled = (s: Subscription, today: string) => s.status === 'active' && s.startDate?.slice(0,10) > today;
type View = 'details' | 'edit' | 'pause' | 'period' | 'price';
export function ActiveSubscriptions() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState('all');
  const [meal, setMeal] = useState('all');
  const [limit, setLimit] = useState(20);
  const [modal, setModal] = useState<{ id: string; view: View } | null>(null);
  const selected = subscriptions.find((s) => s._id === modal?.id);
  const close = () => setModal(null);
  const open = (s: Subscription, view: View) => setModal({ id: s._id, view });
  const fetchSubscriptions = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await subscriptionApi.getAllActiveSubscriptions();
      const all: Subscription[] = [...result.data];
      const count = Number(result.pagination?.pages ?? result.pagination?.totalPages ?? 1);
      for (let i = 2; i <= count; i++) {
        const page = await subscriptionApi.getAllActiveSubscriptions(undefined, i);
        all.push(...page.data);
      }
      setSubscriptions(all.map((s: Subscription & { id?: string }) => ({ ...s, _id: s._id || s.id || '' })));
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void fetchSubscriptions();
  }, [fetchSubscriptions]);
  const today = isoDay(new Date());
  const summary = useMemo(() => {
    const total = { active: 0, paused: 0, lunch: 0, dinner: 0, requests: 0, revenue: 0 };
    for (const s of subscriptions) {
      total.revenue += Number(s.price) || 0;
      total.requests += pending(s).length;
      if (s.status === 'paused') total.paused++;
      if (s.status !== 'active') continue;

      if (
        scheduled(s,today) ||
        (daysLeft(s, today) ?? 0) < 0
      )
        continue;
      total.active++;
      if (
        s.pauseRequests?.some(
          (p) =>
            p.status === 'approved' && Number.isFinite(Date.parse(p.date)) && p.date.slice(0,10) === today,
        )
      )
        continue;
      const qty = Number(s.quantity) || 1;
      if (['lunch', 'both'].includes(s.planType)) total.lunch += qty;
      if (['dinner', 'both'].includes(s.planType)) total.dinner += qty;
    }
    return total;
  }, [subscriptions, today]);
  const visible = subscriptions.filter((s) => {
    const address = s.deliveryAddress;
    const haystack = [
      s.customerName,
      s.mobileNumber,
      address?.street,
      address?.landmark,
      address?.city,
      s.planName,
      s._id,
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(term.trim().toLowerCase().replace(/^#/, ''))) return false;
    if (meal !== 'all' && s.planType !== meal) return false;
    if (filter === 'requests') return pending(s).length > 0;
    if (filter === 'soon') {
      const days = daysLeft(s, today);
      return ['active', 'paused'].includes(s.status) && days != null && days >= 0 && days <= 7;
    }
    return filter === 'all' || (scheduled(s,today) ? 'scheduled' : s.status) === filter;
  });
  const choose = (value: string) => {
    setFilter(value);
    setLimit(20);
  };
  const clear = () => {
    setTerm('');
    setMeal('all');
    choose('all');
  };
  async function update(work: () => Promise<unknown>, message: string, propagate = false) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      toast.success(message);
      await fetchSubscriptions();
    } catch (e: any) {
      toast.error(e.response?.data?.error?.message || e.response?.data?.message || 'Could not save changes');
      if (e.response?.status===409) await fetchSubscriptions();
      if (propagate) throw e;
    } finally {
      setBusy(false);
    }
  }
  const blocked = busy || loading || error;
  const summaryCards = [
    ['active', 'Active', summary.active],
    ['paused', 'Paused', summary.paused],
    ['requests', 'Day off requests', summary.requests],
  ] as const;
  return (
    <section className="space-y-3">
      <div className="rounded-2xl bg-[#24231f] text-white">
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-1 p-2">
          {summaryCards.map(([key, label, value]) => (
            <button
              key={key}
              aria-pressed={filter === key}
              onClick={() => choose(filter === key ? 'all' : key)}
              className={'rounded-xl p-2 text-left hover:bg-white/10 ' + (filter === key ? 'bg-white/15' : '')}
            >
              <span className="block text-xs font-semibold text-stone-200">{label}</span>
              <strong className={'text-2xl tabular-nums ' + (key === 'requests' ? 'text-orange-300' : '')}>
                {loading ? '…' : error ? '—' : value}
              </strong>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/15 px-4 py-3 text-xs">
          <span className="text-stone-300">Today’s tiffins</span>
          <span className="flex items-center gap-1.5">
            <Sun className="text-amber-300" size={15} />
            Lunch <b>{loading || error ? '—' : summary.lunch}</b>
          </span>
          <span className="flex items-center gap-1.5">
            <Moon className="text-indigo-200" size={15} />
            Dinner <b>{loading || error ? '—' : summary.dinner}</b>
          </span>
          <span className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <span className="text-stone-300">Booked revenue</span>
            <b>{loading || error ? '—' : '₹' + summary.revenue.toLocaleString('en-IN')}</b>
          </span>
        </div>
      </div>
      <div className="grid gap-2 lg:grid-cols-2">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-3.5 text-stone-500" />
          <input
            type="search"
            aria-label="Search subscribers"
            className={field + ' pl-10'}
            value={term}
            onChange={(e) => {
              setTerm(e.target.value);
              setLimit(20);
            }}
            placeholder="Name, phone, address or plan"
          />
        </div>
        <div className="grid grid-cols-[1.25fr_1fr] gap-2">
          <select
            aria-label="Subscriber status"
            className={field + ' text-sm'}
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            {Object.entries({
              all: 'All statuses',
              active: 'Active',
              paused: 'Paused',
              requests: 'Day off requests',
              soon: 'Ends in 7 days',
              expired: 'Expired',
              scheduled: 'Scheduled',
              completed: 'Completed',
              cancelled: 'Cancelled',
            }).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Meal plan"
            className={field + ' text-sm'}
            value={meal}
            onChange={(e) => {
              setMeal(e.target.value);
              setLimit(20);
            }}
          >
            <option value="all">All meals</option>
            <option value="lunch">Lunch</option>
            <option value="dinner">Dinner</option>
            <option value="both">Both</option>
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 role="status" className="font-bold">
          {loading ? 'Refreshing…' : error ? 'Couldn’t load subscribers' : visible.length + ' subscriptions'}
        </h2>
        <div className="flex items-center gap-2">
          {(term || filter !== 'all' || meal !== 'all') && (
            <button className="min-h-11 font-bold text-orange-800" onClick={clear}>
              Clear filters
            </button>
          )}
          <button
            className={secondary}
            disabled={busy || loading}
            aria-label="Refresh subscribers"
            onClick={() => fetchSubscriptions()}
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            {error && 'Retry'}
          </button>
        </div>
      </div>
      {!loading && !error && !visible.length && (
        <div className={panel + ' py-10 text-center'}>No matching subscriptions</div>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {visible.slice(0, limit).map((s) => {
          const days = daysLeft(s, today);
          const phone = String(s.mobileNumber || '')
            .replace(/\D/g, '')
            .slice(-10);
          const address = s.deliveryAddress;
          const editable = ['active', 'paused'].includes(s.status);
          const disabled = blocked || !s._id;
          const paused = s.status === 'paused';
          return (
            <article key={s._id} className={panel}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-extrabold tracking-tight">{s.customerName || 'Subscriber'}</h3>
                <span
                  className={
                    'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold capitalize ' +
                    (s.status === 'active'
                      ? 'bg-green-50 text-green-800'
                      : paused
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-stone-100')
                  }
                >
                  {scheduled(s,today) ? 'scheduled' : s.status}
                </span>
              </div>
              {phone.length === 10 && (
                <div className="-my-2 flex flex-wrap items-center justify-between gap-2 font-semibold">
                  <a href={'tel:+91' + phone} className="inline-flex min-h-11 items-center gap-1 text-orange-800">
                    <Phone size={15} />
                    {phone}
                  </a>
                  <a
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 text-emerald-800"
                    href={
                      'https://wa.me/91' +
                      phone +
                      '?text=' +
                      encodeURIComponent(
                        'Hello ' +
                          s.customerName +
                          ', this is regarding your Tommalu Tiffin Subscription (' +
                          s.planName +
                          ').',
                      )
                    }
                  >
                    <MessageCircle size={15} />
                    WhatsApp
                  </a>
                </div>
              )}
              <p className="flex gap-1.5 text-stone-600">
                <MapPin size={16} className="mt-0.5 shrink-0" />
                {!!s.deliverySequence && 'Stop #' + s.deliverySequence + ' · '}
                {[address?.street, address?.landmark, address?.city].filter(Boolean).join(', ') ||
                  'Address unavailable'}
              </p>
              <div className="space-y-1 rounded-xl bg-[#faf8f4] p-3">
                <div className="flex items-start justify-between gap-2">
                  <strong>{s.planName || 'Tiffin plan'}</strong>
                  <strong className="shrink-0">{s.price == null ? '—' : rupees(s.price)}</strong>
                </div>
                <p className="text-stone-700">
                  {s.manualChannel && <span className="mb-1 block text-xs font-semibold text-orange-900">
                    {s.manualChannel==='whatsapp'?'WhatsApp':s.manualChannel==='call'?'Call':'Offline'} · {s.paymentStatus}
                    {s.paymentMethod && s.paymentMethod!=='pending' ? ' · '+(s.paymentMethod==='whatsapp_upi'?'UPI':s.paymentMethod.replace('_',' ')) : ''}
                    {s.amountReceived!=null && s.price>s.amountReceived ? ' · Due '+rupees(s.price-s.amountReceived) : ''}
                  </span>}
                  {slots(s.planType)} · Qty {s.quantity || 1}
                  {s.rotiPreference && ' · ' + s.rotiPreference}
                </p>
                <div className="flex flex-wrap justify-between gap-1 pt-1 text-xs text-stone-600">
                  <button type="button" disabled={disabled} onClick={()=>open(s,'period')}
                    className="flex min-h-11 w-full flex-wrap items-center justify-between gap-1 rounded-xl border border-orange-200 bg-white px-2 text-sm font-semibold text-stone-800">
                    <span>{dayLabel(s.startDate)} – {dayLabel(s.endDate)}</span>
                    <span className="font-bold text-orange-800">Edit dates</span>
                  </button>
                  {editable && days != null && (
                    <strong className={days <= 7 ? 'text-orange-800' : ''}>
                      {days < 0
                        ? 'Ended'
                        : days === 0
                          ? 'Ends today'
                          : days === 1
                            ? 'Ends tomorrow'
                            : days + ' days left'}
                    </strong>
                  )}
                </div>
              </div>
              {pending(s).map((r) => (
                <div key={r._id} className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <strong>Day off · {dayLabel(r.date)}</strong>
                  {r.reason && <p>{r.reason}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button
                      className={secondary}
                      disabled={disabled || !r._id}
                      onClick={() =>
                        update(() => subscriptionApi.rejectPauseRequest(s._id, r._id), 'Day off rejected')
                      }
                    >
                      Reject
                    </button>
                    <button
                      className={primary + ' grow'}
                      disabled={disabled || !r._id || s.status!=='active' || r.date.slice(0,10)<today || (s.pausedDaysUsed || 0)>=2}
                      onClick={() =>
                        update(() => subscriptionApi.approvePauseRequest(s._id, r._id), 'Day off approved')
                      }
                    >
                      {r.date.slice(0,10)<today ? 'Date passed' : (s.pausedDaysUsed || 0)>=2 ? 'Limit reached' : 'Approve +1 day'}
                    </button>
                  </div>
                </div>
              ))}
              <div className="mt-auto space-y-1">
                <div className="flex gap-2">
                  <button className={secondary + ' flex-1'} onClick={() => open(s, 'details')} disabled={disabled}>
                    Details
                  </button>
                  <button className={secondary + ' flex-1'} onClick={() => open(s, 'edit')} disabled={disabled}>
                    Edit
                  </button>
                  {editable && (
                    <button
                      disabled={disabled}
                      className={paused ? primary + ' flex-1' : secondary + ' flex-1 text-orange-800'}
                      onClick={() =>
                        update(
                          () => subscriptionApi.updateStatus(s._id, paused ? 'active' : 'paused', s.adminNotes),
                          paused ? 'Plan resumed' : 'Plan paused',
                        )
                      }
                    >
                      {paused ? 'Resume' : 'Pause'}
                    </button>
                  )}
                </div>
                <details className="group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-xs font-bold text-stone-600">
                    Manage plan <ChevronDown size={16} className="group-open:rotate-180" />
                  </summary>
                  <div className="flex flex-wrap gap-2">
                    {s.status==='active' && (
                      <button className={secondary + ' grow'} disabled={disabled} onClick={() => open(s, 'pause')}>
                        Add day off
                      </button>
                    )}
                    <button className={secondary + ' grow'} disabled={disabled} onClick={() => open(s, 'price')}>
                      Price
                    </button>
                  </div>
                </details>
              </div>
            </article>
          );
        })}
      </div>
      {visible.length > limit && (
        <button className={secondary + ' w-full'} onClick={() => setLimit(limit + 20)}>
          Show more
        </button>
      )}
      {selected && (
        <>
          {modal?.view === 'details' && (
            <SubscriptionDetailModal
              isOpen
              onClose={close}
              subscription={selected}
              onRefresh={fetchSubscriptions}
              onEdit={(s) => open(s, 'edit')}
              onAddPause={(s) => open(s, 'pause')}
            />
          )}
          {modal?.view === 'edit' && (
            <EditFullSubscriptionModal
              isOpen
              onClose={close}
              subscription={selected}
              onSuccess={fetchSubscriptions}
            />
          )}
          {modal?.view === 'pause' && (
            <AdminPauseModal
              minDate={selected.startDate?.slice(0,10)>today ? selected.startDate.slice(0,10) : today}
              maxDate={selected.endDate?.slice(0,10)}
              unavailable={(selected.pauseRequests || []).filter(r=>r.status!=='rejected').map(r=>r.date.slice(0,10))}
              isOpen
              onClose={close}
              onSave={(date, reason) =>
                update(() => subscriptionApi.adminAddPause(selected._id, date, reason), 'Day off added', true)
              }
            />
          )}
          {modal?.view === 'period' && (
            <EditSubscriptionPeriodModal
              isOpen
              onClose={close}
              key={selected._id}
              customer={selected.customerName}
              leave={selected.pausedDaysUsed||0}
              unavailable={(selected.pauseRequests||[]).filter(r=>r.status!=='rejected').map(r=>r.date.slice(0,10))}
              currentStartDate={selected.startDate}
              currentEndDate={selected.endDate}
              onSave={(start, end) =>
                update(async () => {
                  const result=await subscriptionApi.updatePeriod(selected._id,start,end);
                  if(result.deliveryWarning) toast.warning(result.deliveryWarning);
                }, 'Dates saved', true)
              }
            />
          )}
          {modal?.view === 'price' && (
            <EditSubscriptionPriceModal
              isOpen
              onClose={close}
              currentPrice={selected.price}
              onSave={(price) =>
                update(() => subscriptionApi.updatePrice(selected._id, price), 'Price updated', true)
              }
            />
          )}
        </>
      )}
    </section>
  );
}
