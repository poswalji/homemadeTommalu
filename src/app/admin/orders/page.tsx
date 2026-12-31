'use client';

import { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Moon,
  Package,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Sun,
  Utensils,
} from 'lucide-react';
import { useAdminHomemadeFoodOrders, useUpdateHomemadeFoodOrderStatus } from '@/hooks/api';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { AddManualOrderModal } from '@/components/admin/orders/AddManualOrderModal';
import { OrderInvoiceModal } from '@/components/orders/OrderInvoiceModal';
import { DiscountBreakdown, rupees } from '@/components/admin/DiscountBreakdown';
import { orderReference } from '@/lib/order-reference';
import Link from 'next/link';
import { toast } from 'sonner';

import { getStage, stages } from './order-stages';
const reset = { status: 'all', area: 'all', mealType: 'all', search: '', page: 1, limit: 50 };
const button =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold transition-colors focus-visible:outline-orange-700 disabled:cursor-default disabled:opacity-50';
const primary = button + ' bg-orange-700 text-white hover:bg-orange-800';
const secondary = button + ' border border-stone-200 bg-white text-stone-800 hover:bg-stone-50';
const field =
  'min-h-11 w-full min-w-0 rounded-xl border border-stone-200 bg-white px-3 text-stone-800 focus:outline-orange-700';
const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: '2-digit',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
});
const meals = [
  { id: 'all', label: 'All meals', icon: Utensils },
  { id: 'lunch', label: 'Lunch', icon: Sun },
  { id: 'dinner', label: 'Dinner', icon: Moon },
];
const methods: Record<string, string> = {
  cash_on_delivery: 'COD',
  whatsapp_upi: 'UPI',
  upi: 'UPI',
  online: 'Online',
  cod: 'COD',
};

export default function AdminOrdersPage() {
  const [filters, setFilters] = useState(reset);
  const [search, setSearch] = useState('');
  const [manual, setManual] = useState(false);
  const [invoice, setInvoice] = useState<any>(null);
  const [editing, setEditing] = useState<any>(null);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const query = search.trim().replace(/^(?:order\s*)?#\s*/i, '');
  useEffect(() => {
    if (query === filters.search) return;
    const timer = setTimeout(() => setFilters((old) => ({ ...old, search: query, page: 1 })), 300);
    return () => clearTimeout(timer);
  }, [query, filters.search]);
  const { data, isLoading, isFetching, isError, refetch } = useAdminHomemadeFoodOrders({
    status: filters.status === 'all' ? undefined : filters.status,
    mealType: filters.mealType === 'all' ? undefined : filters.mealType,
    area: filters.area === 'all' ? undefined : filters.area,
    search: filters.search || undefined,
    page: filters.page,
    limit: filters.limit,
  });
  const change = useUpdateHomemadeFoodOrderStatus();
  const orders = data?.data || [];
  const pages = data?.pagination?.pages;
  const filtered = !!search || filters.status !== 'all' || filters.area !== 'all' || filters.mealType !== 'all';
  const waiting = query !== filters.search;
  const clear = () => {
    setSearch('');
    setFilters(reset);
  };
  const choose = (key: 'status' | 'mealType' | 'area', value: string) =>
    setFilters((p) => ({ ...p, [key]: value, page: 1 }));
  const go = (page: number) => {
    setFilters((p) => ({ ...p, page }));
    heading.current?.scrollIntoView({ block: 'start' });
    heading.current?.focus({ preventScroll: true });
  };
  const edit = (order: any) => {
    setEditing(order);
    setStatus((getStage(order.originalStatus) || getStage(order.status))?.value || '');
    setNotes(order.adminNotes || '');
  };
  const save = (order: any, value: string, manualEdit = false) => {
    const id = order.id || order._id;
    if (!id || !value || change.isPending) return;
    change.mutate(
      {
        id,
        data: {
          status: value as any,
          ...(manualEdit ? { adminNotes: notes } : order.adminNotes ? { adminNotes: order.adminNotes } : {}),
        },
      },
      {
        onSuccess: () => {
          toast.success('Order #' + orderReference(order) + ' updated');
          if (manualEdit) setEditing(null);
          if (
            orders.length === 1 &&
            filters.page > 1 &&
            filters.status !== 'all' &&
            getStage(value)?.key !== filters.status
          )
            go(filters.page - 1);
          else refetch();
        },
        onError: () => toast.error('Could not update the order. Please try again.'),
      },
    );
  };
  const pagination =
    pages != null && (pages > 1 || filters.page > 1) ? (
      <nav aria-label="Order pages" className="flex items-center justify-between gap-2">
        <button
          className={secondary}
          disabled={filters.page === 1 || waiting}
          onClick={() => go(filters.page - 1)}
        >
          <ChevronLeft size={16} />
          Prev
        </button>
        <span className="text-xs font-semibold tabular-nums">
          {filters.page} / {Math.max(pages, filters.page)}
        </span>
        <button
          className={secondary}
          disabled={filters.page >= pages || waiting}
          onClick={() => go(filters.page + 1)}
        >
          Next
          <ChevronRight size={16} />
        </button>
      </nav>
    ) : null;
  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-16 text-sm [overflow-wrap:anywhere]">
      <header className="flex items-center justify-between gap-2">
        <h1 ref={heading} tabIndex={-1} className="scroll-mt-20 text-2xl font-black tracking-tight outline-none">
          Orders
        </h1>
        <div className="flex gap-2">
          <button
            aria-label="Refresh orders"
            className={secondary}
            disabled={isFetching}
            onClick={() => refetch()}
          >
            <RefreshCw size={17} className={isFetching ? 'animate-spin' : ''} />
          </button>
          <button onClick={() => setManual(true)} className={primary} title="Add WhatsApp or call order">
            <Plus size={17} />
            Add Order
          </button>
        </div>
      </header>
      <section aria-label="Order filters" className="grid gap-2 xl:grid-cols-[1.1fr_1fr_1fr]">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-3.5 text-stone-500" />
          <input
            type="search"
            aria-label="Search orders"
            value={search}
            placeholder="Name, phone, ID or coupon"
            onChange={(e) => setSearch(e.target.value)}
            className={field + ' pl-10 text-base xl:min-h-[52px]'}
          />
        </div>
        <div role="group" aria-label="Meal" className="grid grid-cols-3 rounded-xl bg-stone-200/80 p-1">
          {meals.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filters.mealType === id}
              onClick={() => choose('mealType', id)}
              className={
                'flex min-h-11 cursor-pointer items-center justify-center gap-1 rounded-lg text-xs font-bold sm:text-sm ' +
                (filters.mealType === id
                  ? 'bg-white text-orange-800 shadow-sm'
                  : 'text-stone-600 hover:text-stone-900')
              }
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label="Order status"
            className={field}
            value={filters.status}
            onChange={(e) => choose('status', e.target.value)}
          >
            <option value="all">All statuses</option>
            {stages.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Delivery area"
            className={field}
            value={filters.area}
            onChange={(e) => choose('area', e.target.value)}
          >
            <option value="all">All areas</option>
            <option value="nims">NIMS</option>
            <option value="achrol">Achrol</option>
            <option value="chomu">Chomu</option>
            <option value="other">Other</option>
          </select>
        </div>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm font-bold text-stone-700">
          {waiting
            ? 'Searching…'
            : isLoading
              ? 'Loading orders…'
              : isError
                ? 'Couldn’t refresh orders'
                : (data?.pagination?.total ?? orders.length) +
                  ' ' +
                  ((data?.pagination?.total ?? orders.length) === 1 ? 'order' : 'orders')}
        </p>
        {filtered && (
          <button className="min-h-11 cursor-pointer font-bold text-orange-800" onClick={clear}>
            Clear filters
          </button>
        )}
        {pagination}
      </div>
      {isError && (
        <div role="alert" className="rounded-xl bg-red-50 px-4 text-red-900">
          Order data may be out of date.{' '}
          <button onClick={() => refetch()} className={button + ' underline'}>
            Retry
          </button>
        </div>
      )}
      {isLoading || waiting ? (
        <div className="grid gap-3 xl:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl border border-stone-200 bg-white" />
          ))}
        </div>
      ) : !orders.length && !isError ? (
        <section className="rounded-2xl border border-stone-200 bg-white px-4 py-12 text-center">
          <Package size={32} className="mx-auto mb-3 text-orange-700" />
          <h2 className="text-lg font-bold">{filtered ? 'No matching orders' : 'No orders here yet'}</h2>
          {filtered && <p className="mt-1 text-stone-600">Try another name, meal or delivery area.</p>}
        </section>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {orders.map((order: any) => {
            const id = order.id || order._id;
            const name = order.customer?.name || order.customerName || order.name || 'Customer';
            const phone = order.customer?.phone || order.mobileNumber || order.phone;
            const addr = order.deliveryAddress;
            const area = addr?.area || order.area;
            const address = [typeof addr === 'string' ? addr : addr?.street, addr?.landmark, area]
              .filter((v, i, a) => v && a.indexOf(v) === i)
              .join(', ');
            const date = new Date(order.createdAt);
            const current = getStage(order.status);
            const method = order.paymentMethod?.toLowerCase();
            const payment = order.paymentStatus?.toLowerCase();
            const total = order.total ?? order.finalAmount ?? order.totalAmount;
            const meal = order.mealType || order.slot;
            const items = order.items?.length
              ? order.items
              : [{ name: order.foodName || 'Meal', quantity: order.quantity || order.plates || 1 }];
            return (
              <article
                key={id}
                className="flex min-w-0 flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                  <span className="font-bold text-stone-700">#{orderReference(order)}</span>
                  {['call','whatsapp'].includes((order as any).orderChannel) && (
                    <span className="rounded-full bg-orange-50 px-2 py-1 font-semibold text-orange-900">
                      {(order as any).orderChannel === 'call' ? 'Call' : 'WhatsApp'}
                    </span>
                  )}
                  {Number.isFinite(date.getTime()) && (
                    <time dateTime={date.toISOString()} className="text-stone-500">
                      {dateFormat.format(date)}
                    </time>
                  )}
                  <span
                    className={
                      'rounded-full px-2.5 py-1 font-bold ' + (current?.color || 'bg-stone-100 text-stone-800')
                    }
                  >
                    {current?.label || order.status || 'Unknown'}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-extrabold leading-tight tracking-tight">{name}</h2>
                    {phone && (
                      <a
                        className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-orange-800"
                        href={'tel:' + phone}
                      >
                        <Phone size={14} />
                        {phone}
                      </a>
                    )}
                  </div>
                  <div className="max-w-[48%] shrink-0 text-right">
                    <strong className="text-xl leading-tight tabular-nums">
                      {total == null ? '—' : rupees(total)}
                    </strong>
                    <p className="mt-1 text-xs font-semibold capitalize text-stone-600">
                      {methods[method] || method?.replace(/_/g, ' ') || 'Payment'} ·{' '}
                      <span
                        className={
                          ['received', 'paid'].includes(payment)
                            ? 'text-green-800'
                            : payment === 'failed'
                              ? 'text-red-700'
                              : 'text-amber-800'
                        }
                      >
                        {payment || 'Unknown'}
                      </span>
                    </p>
                  </div>
                </div>
                <p className="-mt-2 flex items-start gap-1.5 text-stone-600">
                  <MapPin className="mt-0.5 shrink-0" size={15} />
                  {address || 'Address unavailable'}
                </p>
                <div className="flex flex-wrap items-start gap-x-3 gap-y-1 rounded-xl bg-[#faf8f4] px-3 py-2.5">
                  {meal && (
                    <span className="flex items-center gap-1 font-bold capitalize text-stone-700">
                      {meal.toLowerCase() === 'lunch' ? (
                        <Sun size={15} className="text-orange-700" />
                      ) : meal.toLowerCase() === 'dinner' ? (
                        <Moon size={15} className="text-indigo-700" />
                      ) : null}
                      {meal}
                    </span>
                  )}
                  <ul className="min-w-0 flex-1 basis-36 space-y-1 font-medium">
                    {items.map((item: any, i: number) => (
                      <li key={i}>
                        {typeof item === 'string' ? (
                          item
                        ) : (
                          <>
                            <strong>{item.quantity ?? 1} × </strong>
                            {item.name || item.itemName || 'Meal'}
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                {order.specialInstructions && (
                  <p className="text-amber-900">
                    <strong>Note · </strong>
                    {order.specialInstructions}
                  </p>
                )}
                <DiscountBreakdown order={order} compact />
                <div className="mt-auto space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <Link className={secondary} href={'/admin/orders/' + id}>
                      Details
                    </Link>
                    <button className={secondary} onClick={() => setInvoice(order)}>
                      <ReceiptText size={15} />
                      Bill
                    </button>
                    <button
                      disabled={!id || change.isPending || isError}
                      className={secondary}
                      onClick={() => edit(order)}
                    >
                      Status
                    </button>
                  </div>
                  {current?.next && (
                    <button
                      disabled={!id || change.isPending || isError}
                      onClick={() => save(order, current.next!)}
                      className={primary + ' w-full'}
                    >
                      {change.isPending && change.variables?.id === id ? 'Updating…' : current.action}
                      <ArrowRight size={16} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {orders.length > 3 && pagination}
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open && !change.isPending) setEditing(null);
        }}
      >
        <DialogContent className="w-[calc(100%-1.5rem)] rounded-2xl p-4 sm:p-6">
          <DialogTitle className="pr-7 [overflow-wrap:anywhere]">
            Order #{editing && orderReference(editing)}
          </DialogTitle>
          <DialogDescription>Update the order status or add an internal note.</DialogDescription>
          <label className="space-y-1 text-sm font-semibold">
            Status
            <select
              className={field + ' block text-base'}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="" disabled>
                Choose status
              </option>
              {stages.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-semibold">
            Admin notes
            <textarea
              className={field + ' block py-2 text-base font-normal'}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reason for cancellation or delay"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button className={secondary} disabled={change.isPending} onClick={() => setEditing(null)}>
              Back
            </button>
            <button
              className={primary}
              disabled={!status || change.isPending}
              onClick={() => save(editing, status, true)}
            >
              {change.isPending ? 'Saving…' : status === 'Cancelled' ? 'Save cancellation' : 'Save changes'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <AddManualOrderModal isOpen={manual} onClose={() => setManual(false)} onSuccess={() => { clear(); void refetch(); }} />
      <OrderInvoiceModal isOpen={!!invoice} onClose={() => setInvoice(null)} order={invoice} />
    </div>
  );
}
