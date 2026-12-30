import { useState } from 'react';
import { Check, X, Clock, MapPin, Phone, RefreshCw } from 'lucide-react';
import { useAdminSubscriptions, useUpdateSubscriptionStatus } from '@/hooks/api/use-homemade-food';
import { toast } from 'sonner';
import { dayLabel, panel, secondary, primary, slots } from './subscription-ui';
import { rupees } from '@/components/admin/DiscountBreakdown';

export function SubscriberRequests() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching, isError, refetch } = useAdminSubscriptions({
    status: 'pending',
    page,
    limit: 50,
  });
  const update = useUpdateSubscriptionStatus();
  const rows = data?.data || [];
  const pages = data?.pagination?.pages || 1;
  const [processing, setProcessing] = useState('');
  async function decide(id: string, accept: boolean) {
    if (!id || processing) return;
    if (!accept && !window.confirm('Reject this request? Online refunds must be processed separately.')) return;
    setProcessing(id);
    try {
      await update.mutateAsync({ id, data: { status: accept ? 'active' : 'cancelled' } });
      toast.success(accept ? 'Request accepted' : 'Request rejected');
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else await refetch();
    } catch {
      toast.error('Could not update the request. Please retry.');
    } finally {
      setProcessing('');
    }
  }
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold text-base">
          Pending requests{' '}
          {!(isLoading || isError) && (
            <span className="ml-1 rounded-lg bg-orange-100 px-2 py-1 text-sm text-orange-900">
              {data?.pagination?.total ?? rows.length}
            </span>
          )}
        </h2>
        <button
          aria-label="Refresh requests"
          className={secondary}
          disabled={isFetching || !!processing}
          onClick={() => refetch()}
        >
          <RefreshCw size={16} className={isFetching ? 'animate-spin' : ''} />
        </button>
      </div>
      {isLoading ? (
        <p role="status">Loading requests…</p>
      ) : isError ? (
        <p role="alert" className={panel}>
          Couldn’t load requests.
          <button className={secondary} onClick={() => refetch()}>
            Retry
          </button>
        </p>
      ) : !rows.length ? (
        <div className={panel + ' items-center py-12 text-center'}>
          <Clock className="text-orange-700" />
          <h3 className="text-base font-bold">No pending requests</h3>
          <p className="text-stone-600">New plans and renewals will appear here.</p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((r: any) => {
            const id = r._id || r.id;
            const amount = r.price ?? r.finalAmount;
            const address = r.deliveryAddress;
            return (
              <article key={id} className={panel}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                  <span
                    className={
                      r.renewedFrom
                        ? 'rounded-lg bg-indigo-50 px-2 py-1 text-indigo-800'
                        : 'rounded-lg bg-orange-50 px-2 py-1 text-orange-900'
                    }
                  >
                    {r.renewedFrom ? 'Renewal' : 'New plan'}
                  </span>
                  <span className="text-stone-600">{dayLabel(r.createdAt, true)}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-lg font-extrabold tracking-tight">{r.customerName || 'Subscriber'}</h3>
                    {r.mobileNumber && (
                      <a
                        className="inline-flex min-h-10 items-center gap-1.5 font-bold text-orange-800"
                        href={'tel:' + r.mobileNumber}
                      >
                        <Phone size={14} />
                        {r.mobileNumber}
                      </a>
                    )}
                  </div>
                  <div className="max-w-[48%] shrink-0 text-right">
                    <strong className="text-xl">{amount != null ? rupees(amount) : '—'}</strong>
                    <p
                      className={
                        'text-xs font-bold capitalize ' +
                        (['paid', 'received'].includes(r.paymentStatus) ? 'text-emerald-800' : 'text-amber-800')
                      }
                    >
                      {(r.paymentStatus || 'Payment unknown').replace(/_/g, ' ')}
                    </p>
                  </div>
                </div>
                <p className="-mt-2 flex items-start gap-1.5 text-stone-600">
                  <MapPin size={16} className="mt-0.5 shrink-0" />
                  {[address?.street, address?.landmark, address?.area || address?.city]
                    .filter(Boolean)
                    .join(', ') || 'Address unavailable'}
                </p>
                <div className="space-y-1 rounded-xl bg-[#faf8f4] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <strong>{r.planName || r.foodName || 'Tiffin plan'}</strong>
                    <span className="text-xs text-stone-600">#{id?.slice(-8).toUpperCase()}</span>
                  </div>
                  <p className="text-stone-700">
                    {slots(r.planType)} · {r.duration || '—'} days · Qty {r.quantity || 1}
                  </p>
                  {r.startDate && <p className="text-xs">Starts {dayLabel(r.startDate)}</p>}
                </div>
                <p className="text-xs font-semibold capitalize text-stone-600">
                  {r.paymentMethod?.replace(/_/g, ' ') || 'Payment method unavailable'}
                  {r.tokensUsed > 0 && ' · ' + r.tokensUsed + ' tokens redeemed'}
                </p>
                {r.razorpayPaymentId && (
                  <details className="text-xs">
                    <summary className="cursor-pointer font-semibold">Payment ID</summary>
                    <p className="mt-1 select-all">{r.razorpayPaymentId}</p>
                  </details>
                )}
                <div className="mt-auto grid grid-cols-[1fr_1.5fr] gap-2">
                  <button
                    className={secondary + ' text-red-800'}
                    disabled={!id || !!processing}
                    onClick={() => decide(id, false)}
                  >
                    <X size={16} />
                    Reject
                  </button>
                  <button className={primary} disabled={!id || !!processing} onClick={() => decide(id, true)}>
                    <Check size={16} />
                    {processing === id ? 'Updating…' : 'Accept'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {(pages > 1 || page > 1) && (
        <nav aria-label="Request pages" className="flex items-center justify-between gap-2">
          <button disabled={page === 1 || !!processing} onClick={() => setPage(page - 1)} className={secondary}>
            Previous
          </button>
          <span>
            {page} / {Math.max(page, pages)}
          </span>
          <button disabled={page >= pages || !!processing} onClick={() => setPage(page + 1)} className={secondary}>
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
