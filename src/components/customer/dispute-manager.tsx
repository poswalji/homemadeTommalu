'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthMe, useMyDisputes, useCreateDispute } from '@/hooks/api';
import { ordersApi } from '@/services/api/orders.api';
import { orderReference } from '@/lib/order-reference';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { MessageCircleQuestion, Plus } from 'lucide-react';
import { toast } from 'sonner';
const types = {
  order_issue: 'Missing or wrong items',
  quality_issue: 'Food quality',
  delivery_issue: 'Delivery',
  payment_issue: 'Payment or refund',
  other: 'Other',
};
const field =
  'block w-full min-w-0 mt-1.5 rounded-xl border border-stone-300 p-3 text-base font-normal';
const btn = 'min-h-11 rounded-xl px-3 text-sm font-bold disabled:opacity-50';
const action = btn + ' bg-orange-700 text-white hover:bg-orange-800';
const date = (v: string | Date) =>
  new Date(v).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
export function DisputeManager() {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const { data: auth } = useAuthMe();
  const account = auth?.user?._id || auth?.user?.id;
  const list = useMyDisputes({ page, limit: 10 });
  const orders = useQuery({
    queryKey: ['dispute-orders', account],
    queryFn: () => ordersApi.getMyOrders(),
    enabled: !!account && open,
  });
  const create = useCreateDispute();
  const tickets = list.data?.data || [];
  const pages = list.data?.pagination?.totalPages || 1;
  return (
    <section className="space-y-4 text-[#301b10]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">My disputes</h2>
        <button
          className={action + ' flex items-center gap-1'}
          onClick={() => {
            setError('');
            setOpen(true);
          }}
        >
          <Plus size={17} />
          Report issue
        </button>
      </div>
      <p className="text-sm text-stone-600">
        Track order issues, replies and refunds here.
      </p>
      {list.isLoading ? (
        <p role="status">Loading issues…</p>
      ) : list.isError ? (
        <button className={btn} onClick={() => list.refetch()}>
          Couldn’t load issues · Retry
        </button>
      ) : !tickets.length ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-4 py-8 text-center">
          <MessageCircleQuestion
            className="mx-auto text-orange-700"
            size={32}
          />
          <h3 className="mt-3 font-bold">No issues reported</h3>
          <p className="mt-1 text-sm text-stone-600">
            Something wrong with a meal? Choose Report issue and select your
            order.
          </p>
        </div>
      ) : (
        tickets.map((d) => {
          const done = ['closed', 'resolved', 'rejected'].includes(d.status);
          return (
            <article
              key={d._id || d.id}
              className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 wrap-anywhere"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-stone-600">
                <span>
                  #{orderReference(d.orderId)} · {date(d.createdAt)}
                </span>
                <span
                  className={
                    'rounded-full px-3 py-1 capitalize ' +
                    (d.status === 'rejected'
                      ? 'bg-red-50 text-red-800'
                      : done
                        ? 'bg-emerald-50 text-emerald-900'
                        : 'bg-orange-50 text-orange-900')
                  }
                >
                  {d.status.replaceAll('_', ' ')}
                </span>
              </div>
              <div>
                {d.title !== types[d.type] && <p className="text-xs text-stone-500">{types[d.type]}</p>}
                <h3 className="font-bold">{d.title}</h3>
              </div>
              {d.refund?.state && (
                <p className="rounded-xl bg-stone-100 p-3 text-sm font-bold capitalize">
                  Refund · ₹{d.refund.amount} · {d.refund.state}
                </p>
              )}
              {d.resolution?.action && (
                <div className="rounded-xl bg-orange-50 p-3 text-sm">
                  <b>Tommalu response</b>
                  <p>
                    {d.resolution.notes ||
                      d.resolution.action.replaceAll('_', ' ')}
                  </p>
                  {!d.refund && !!d.resolution.amount && (
                    <p>₹{d.resolution.amount}</p>
                  )}
                </div>
              )}
              <details>
                <summary className="cursor-pointer py-2 text-sm font-bold text-orange-800">
                  Your report
                </summary>
                <p className="whitespace-pre-wrap text-sm">{d.description}</p>
              </details>
            </article>
          );
        })
      )}
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <button
            className={btn}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          {page} / {pages}
          <button
            className={btn}
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!create.isPending) setOpen(v);
        }}
      >
        <DialogContent className="w-[calc(100%-1rem)] max-w-md grid-cols-1 rounded-2xl p-4">
          <DialogTitle className="font-bold">Report an issue</DialogTitle>
          <DialogDescription>
            Choose your order and tell us what went wrong.
          </DialogDescription>
          {orders.isLoading ? (
            <p>Loading orders…</p>
          ) : orders.isError ? (
            <button className={btn} onClick={() => orders.refetch()}>
              Retry loading orders
            </button>
          ) : !orders.data?.data.length ? (
            <p>No orders found for this account.</p>
          ) : (
            <form
              className="grid min-w-0 gap-3 text-sm font-semibold"
              onSubmit={async (e) => {
                e.preventDefault();
                if (create.isPending) return;
                const values = new FormData(e.currentTarget);
                const type = String(values.get('type')) as keyof typeof types;
                const description = String(values.get('description')).trim();
                if (!description) return setError('Describe the problem.');
                setError('');
                try {
                  await create.mutateAsync({
                    type,
                    title: types[type],
                    orderId: String(values.get('order')),
                    description,
                  });
                  setPage(1);
                  setOpen(false);
                  toast.success('Issue submitted');
                } catch (err) {
                  const res = (
                    err as {
                      response?: {
                        data?: {
                          error?: { message?: string };
                          message?: string;
                        };
                      };
                    }
                  ).response?.data;
                  setError(
                    res?.error?.message ||
                      res?.message ||
                      'Could not submit. Please retry.',
                  );
                }
              }}
            >
              <label className="min-w-0">
                Order
                <select required name="order" defaultValue="" className={field}>
                  <option disabled value="">
                    Select an order
                  </option>
                  {orders.data.data.map((o) => (
                    <option key={o._id || o.id} value={o._id || o.id}>
                      #{orderReference(o)} · {date(o.createdAt)} · ₹
                      {o.finalPrice}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Issue type
                <select name="type" className={field}>
                  {Object.entries(types).map(([key, v]) => (
                    <option key={key} value={key}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                What happened?
                <textarea
                  name="description"
                  required
                  maxLength={2000}
                  rows={4}
                  className={field}
                  placeholder="For example, one thali was missing."
                />
              </label>
              {error && (
                <p role="alert" className="text-red-700">
                  {error}
                </p>
              )}
              <button className={action} disabled={create.isPending}>
                {create.isPending ? 'Sending…' : 'Submit issue'}
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
