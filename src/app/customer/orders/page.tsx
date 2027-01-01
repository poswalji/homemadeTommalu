'use client';
import { CheckoutChannel } from "@/components/checkout-channel";
import { deliveryProgress } from "@/lib/delivery-progress";
import { orderReference } from "@/lib/order-reference";

import { useAuth } from '@/providers/auth-provider';
import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, FileText, Package, Search, ShoppingBag, Truck } from 'lucide-react';
import { useMyOrders, useCancelOrder } from '@/hooks/api';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { OrderInvoiceModal } from '@/components/orders/OrderInvoiceModal';
import type { Order } from '@/services/api/orders.api';
import { toast } from 'sonner';

const statusKey = (status: string) => (status || '').toLowerCase().replace(/[\s_-]+/g, '');
const active = (order: Order) => deliveryProgress(order.status).active;
const action = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-50';

export default function CustomerOrdersPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('All');
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [cancellationReason, setCancellationReason] = useState('');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useMyOrders({ account: user?._id || user?.id });
  const cancelOrder = useCancelOrder();

  const orders = [...(data?.data || [])].sort((a, b) =>
    Number(active(b)) - Number(active(a)) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const query = searchTerm.trim().replace(/^(?:order\s*)?#\s*/i, '').toLowerCase();
  const results = orders.filter(order => {
    if (filter === 'Active' && !active(order)) return false;
    if (filter === 'Past' && active(order)) return false;
    return [orderReference(order), order.id, order._id, order.storeName, order.status, order.metadata?.mealType,
      deliveryProgress(order.status).label,
      ...(order.items || []).map(item => item.itemName || item.name)].join(' ').toLowerCase().includes(query);
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4 pt-1 text-[#301b10] sm:pt-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My orders</h1>
        <Link href="/homemade" className={action + ' bg-orange-100 text-orange-900 hover:bg-orange-200'}><ShoppingBag size={16} />New order</Link>
      </div>
      <CheckoutChannel />
      <div className="relative">
        <Search size={18} className="absolute top-3.5 left-3.5 text-stone-500" />
        <input type="search" aria-label="Search orders" placeholder="Search by dish, status or order ID"
          value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
          className="h-12 w-full rounded-xl border border-stone-200 bg-white pr-3 pl-10 text-base outline-orange-600 placeholder:text-sm" />
      </div>
      <div role="group" aria-label="Order history" className="flex gap-1 rounded-2xl border border-stone-200 bg-white p-1">
        {['All','Active','Past'].map(tab => (
          <button key={tab} aria-pressed={filter === tab} onClick={() => setFilter(tab)}
            className={action + ' flex-1 aria-pressed:bg-[#402314] aria-pressed:text-white'}>{tab}</button>
        ))}
      </div>
      {isLoading ? <p role="status">Loading orders…</p> : error ? (
        <button onClick={() => refetch()} className={action + ' text-orange-800'}>Couldn’t load orders · Retry</button>
      ) : !results.length ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center">
          <Package size={30} className="mx-auto mb-3 text-orange-700" />
          <h2 className="font-bold">{!orders.length ? 'No orders yet' : query ? 'No matching orders' : 'No ' + filter.toLowerCase() + ' orders'}</h2>
          {orders.length > 0 && <button className={action + ' text-orange-800'} onClick={() => {setFilter('All'); setSearchTerm('');}}>Show all orders</button>}
        </div>
      ) : results.map(order => {
        const id = order.id || order._id || '';
        const key = statusKey(order.status);
        const live = active(order);
        const delivered = key === 'delivered';
        const Icon = live ? Truck : ShoppingBag;
        const first = order.items?.[0];
        const address = order.deliveryAddress;
        const slot = order.metadata?.mealType;
        const details = order.metadata?.orderedItems;
        return (
          <article key={id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span className={`rounded-full px-2.5 py-1 ${live ? 'bg-orange-100 text-orange-900' : delivered ? 'bg-green-100 text-green-900' : 'bg-stone-100 text-stone-700'}`}>
                {deliveryProgress(order.status).label}
              </span>
              <time className="text-stone-600">{new Date(order.createdAt).toLocaleDateString('en-IN', {day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'})}</time>
            </div>
            <div className="my-4 flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff3df] text-orange-800"><Icon size={20} /></span>
              <div className="min-w-0 flex-1 wrap-anywhere">
                <h2 className="font-bold leading-tight">{first?.itemName || first?.name || order.storeName || 'Meal order'}</h2>
                <p className="mt-1 text-sm text-stone-600">{[slot, first && 'Qty ' + (first.quantity || 1), order.items?.length > 1 && '+' + (order.items.length - 1) + ' more'].filter(Boolean).join(' · ')}</p>
              </div>
              <strong>₹{order.finalPrice}</strong>
            </div>
            <details className="group border-t border-stone-100 text-sm text-stone-600">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between">
                Order #{orderReference(order)}<ChevronDown size={16} className="group-open:rotate-180" />
              </summary>
              <div className="space-y-2 pb-3 wrap-anywhere">
                <p>{order.storeName} · {new Date(order.createdAt).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})}</p>
                {slot === 'Lunch' && <p>Lunch delivery · 11:30 AM–2 PM</p>}
                {slot === 'Dinner' && <p>Dinner delivery · 7:30–10 PM</p>}
                {order.items?.map((item,i) => {
                  const amount = item.itemPrice ?? item.price;
                  return <p key={i}>{item.itemName || item.name} × {item.quantity || 1}{amount != null && ' · ₹' + amount * (item.quantity || 1)}</p>;
                })}
                {details && <p>{Array.isArray(details) ? details.join(' · ') : String(details)}</p>}
                {address && <p>{[address.street,address.city,address.pincode].filter(Boolean).join(', ')}</p>}
              </div>
            </details>
            {(order.rejectionReason || order.cancellationReason) && <p className="mb-2 text-sm text-red-800 wrap-anywhere">Reason · {order.rejectionReason || order.cancellationReason}</p>}
            <div className="flex flex-wrap gap-2">
              <Link href={'/customer/orders/' + encodeURIComponent(id)} className={action + (live ? ' flex-1 bg-[#c94208] text-white' : ' flex-1 bg-orange-50 text-orange-900')}>
                {live ? 'Track order' : delivered ? 'Details & review' : 'View details'}
              </Link>
              {delivered && <button onClick={() => setInvoiceOrder(order)} className={action + ' border border-stone-200'}><FileText size={16} />Receipt</button>}
              {key === 'pending' && <button onClick={() => { setSelectedOrder(id); setCancellationReason(''); }} className={action + ' border border-red-100 text-red-700'}>Cancel</button>}
            </div>
          </article>
        );
      })}
      <Dialog open={!!selectedOrder} onOpenChange={open => { if (!open) setSelectedOrder(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl">
          <DialogTitle>Cancel order?</DialogTitle>
          <DialogDescription>Cancel order #{selectedOrder && orderReference(orders.find(row => (row.id || row._id) === selectedOrder) || { id: selectedOrder })}?</DialogDescription>
          <textarea aria-label="Reason for cancellation" placeholder="Reason (optional)" className="w-full rounded-xl border p-3"
            value={cancellationReason} onChange={e => setCancellationReason(e.target.value)} />
          <button className={action + ' bg-stone-100'} disabled={cancelOrder.isPending} onClick={() => setSelectedOrder(null)}>Keep order</button>
          <button className={action + ' bg-red-700 text-white'} disabled={cancelOrder.isPending} onClick={async () => {
            if (!selectedOrder) return;
            try {
              await cancelOrder.mutateAsync({id:selectedOrder, cancellationReason:cancellationReason || undefined});
              setSelectedOrder(null);
              toast.success('Order cancelled successfully');
            } catch (err: any) { toast.error(err?.response?.data?.message || 'Failed to cancel order'); }
          }}>{cancelOrder.isPending ? 'Cancelling…' : 'Cancel order'}</button>
        </DialogContent>
      </Dialog>
      <OrderInvoiceModal isOpen={!!invoiceOrder} onClose={() => setInvoiceOrder(null)} order={invoiceOrder} />
    </div>
  );
}
