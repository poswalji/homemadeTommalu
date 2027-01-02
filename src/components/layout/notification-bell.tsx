'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, BellRing, CheckCheck, ChevronRight, CookingPot, MessageSquareText, PackageCheck, ShoppingBag, Truck, X, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/providers/auth-provider';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { notificationsApi, type Notification as Notice } from '@/services/api/notifications.api';
import { disputePath } from '@/lib/dispute-alert';
import { reviewPath } from '@/lib/review-alert';
import { orderPath } from '@/lib/order-alert';

function destination(n: Notice, admin: boolean) {
  if (n.type.startsWith('dispute_')) return disputePath(n.type,n.metadata?.disputeId || n.relatedId,n.id);
  if (n.type === 'review_created' || n.type === 'review_replied') {
    return reviewPath(n.type, n.metadata?.reviewId || n.relatedId, n.id);
  }
  if (n.type.startsWith('order_') || n.relatedModel === 'Order') {
    return admin ? '/admin/orders' : orderPath(n.metadata?.orderId || n.relatedId);
  }
  const url = n.metadata?.url;
  return typeof url === 'string' && /^\/(?![\/\\])/.test(url) ? url : '';
}

export function NotificationBell() {
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const account = user?._id || user?.id;
  const { permission, requestPermission, isRegistering, supported } = usePushNotifications();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(20);
  const [failed, setFailed] = useState(false);
  const client = useQueryClient();
  const key = ['notifications', account];
  const inbox = useQuery({
    queryKey: [...key, limit], enabled: !!account,
    queryFn: async () => (await notificationsApi.getNotifications({limit})).data,
    refetchInterval: open ? 15000 : 60000,
    refetchOnWindowFocus: true, retry: 1,
  });
  const unread = inbox.data?.unreadCount || 0;
  const entries = inbox.data?.notifications || [];

  useEffect(() => {
    if (!account) return;
    const refresh = () => { void client.invalidateQueries({queryKey:['notifications', account]}); };
    window.addEventListener('tommalu-notifications', refresh);
    window.addEventListener('focus', refresh);
    const refreshTickets = () => { void client.invalidateQueries({queryKey:['disputes']}); };
    window.addEventListener('tommalu-disputes',refreshTickets);
    const syncFailed = () => setFailed(true);
    window.addEventListener('tommalu-push-failed', syncFailed);
    return () => {
      window.removeEventListener('tommalu-notifications', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('tommalu-disputes',refreshTickets);
      window.removeEventListener('tommalu-push-failed', syncFailed);
    };
  }, [account, client]);

  const close = () => dialog.current?.close();
  async function update(action: 'read' | 'all' | 'clear', id?: string) {
    if (action === 'clear' && !window.confirm('Clear all notifications? Your orders and reviews will stay available.')) return;
    setBusy(true);
    try {
      if (action === 'clear') await notificationsApi.deleteAll();
      else if (action === 'all') await notificationsApi.markAllAsRead();
      else if (id) await notificationsApi.markAsRead(id);
      await client.invalidateQueries({queryKey:key});
    } catch {
      toast.error('Could not update notifications. Please try again.');
    } finally { setBusy(false); }
  }

  const button = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-50';
  return (
    <>
      <button type="button" aria-label="View Notifications" aria-haspopup="dialog" aria-expanded={open}
        onClick={() => { dialog.current?.showModal(); setOpen(true); if (account) void inbox.refetch(); }}
        className="relative grid size-11 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white text-stone-800 hover:bg-orange-50">
        <Bell size={20} />
        {unread > 0 && <span aria-live="polite" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-orange-700 px-1 text-center text-xs font-bold leading-5 text-white ring-2 ring-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
      <dialog ref={dialog} aria-labelledby="inbox-heading" onClose={() => setOpen(false)}
        onClick={e => { if (e.target === e.currentTarget) close(); }}
        className="fixed inset-0 m-0 ml-auto h-[100dvh] max-h-none w-full max-w-md overflow-y-auto overscroll-contain border-0 bg-white p-0 text-left text-stone-900 shadow-xl backdrop:bg-stone-950/40">
        <div className="min-h-full pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="sticky top-0 z-10 border-b border-stone-100 bg-white px-4 pt-3">
            <div className="flex items-center justify-between pb-2">
              <h2 id="inbox-heading" className="text-xl font-bold">Notifications</h2>
              <button type="button" aria-label="Close notifications" onClick={close} className="grid size-11 place-items-center rounded-full bg-stone-100"><X size={20}/></button>
            </div>
            {account && entries.length > 0 && <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-stone-600">{unread ? unread + ' unread' : 'All caught up'}</span>
              <button type="button" disabled={busy || !unread} onClick={() => update('all')} className={button+' text-orange-800'}><CheckCheck size={16}/> Mark all read</button>
            </div>}
          </div>
          {!account ? <div className="p-5">
            <h3 className="font-bold">Follow your order</h3>
            <p className="my-3 text-sm text-stone-600">Sign in to see confirmations and delivery updates.</p>
            <Link href="/login?returnUrl=%2Fcustomer%2Forders" onClick={close} className={button+' bg-orange-700 text-white'}>Sign in</Link>
          </div> : <>
            {(permission !== 'granted' || failed) && <div className="m-3 rounded-2xl bg-orange-50 p-4 text-sm">
              <p className="flex items-center gap-2 font-bold text-orange-900"><BellRing size={17}/> Phone alerts</p>
              <p className="mt-1 text-stone-700">{!supported || permission === null
                ? 'Updates stay here. On iPhone, add Tommalu to your Home Screen and open it from there.'
                : permission === 'denied' ? 'Allow notifications in your browser or phone settings, then reopen Tommalu.'
                : failed ? 'Could not connect this device. Try again.' : admin ? 'Get new orders and customer review alerts on this device.' : 'Get order updates and replies to your reviews on this device.'}</p>
              {supported && permission !== null && permission !== 'denied' && <button type="button" disabled={isRegistering}
                onClick={async () => {
                  const token = await requestPermission();
                  setFailed(!token);
                  if (token) toast.success('Alerts enabled');
                }} className={button+' mt-2 bg-orange-700 text-white'}>{isRegistering ? 'Connecting…' : failed ? 'Retry' : 'Enable alerts'}</button>}
            </div>}
            {inbox.isError && <button className={button+' m-3 text-red-700'} onClick={() => inbox.refetch()}>Could not load alerts · Retry</button>}
            {inbox.isLoading ? <p role="status" className="p-5">Loading updates…</p> : !entries.length && !inbox.isError ?
              <div className="px-6 py-10 text-center">
                <ShoppingBag className="mx-auto mb-3 text-orange-700"/>
                <h3 className="font-bold">No updates yet</h3>
                <p className="mt-2 text-sm text-stone-600">{admin ? 'New orders and customer reviews will appear here.' : 'Order updates and replies to your reviews will appear here.'}</p>
                <Link href={admin ? '/admin/orders' : '/customer/orders'} onClick={close} className={button+' mt-3 bg-orange-50 text-orange-900'}>{admin ? 'Orders' : 'My Orders'}</Link>
              </div> : entries.map(n => {
                const href = destination(n, user?.role === 'admin');
                const order = n.type.startsWith('order_') || n.relatedModel === 'Order';
                const stage = String(n.metadata?.status || n.title).toLowerCase();
                const review = n.type === 'review_created' || n.type === 'review_replied';
                const dispute = n.type.startsWith('dispute_');
                const Icon = review || dispute ? MessageSquareText : /delivered|confirmed/.test(stage) ? PackageCheck : /delivery|picked/.test(stage) ? Truck : /prepar/.test(stage) ? CookingPot : order ? ShoppingBag : Bell;
                const date = new Date(n.createdAt);
                const contents = <>
                  <span className={'grid size-10 shrink-0 place-items-center rounded-2xl '+(n.read ? 'bg-stone-100 text-stone-600' : 'bg-orange-100 text-orange-800')}><Icon size={20}/></span>
                  <span className="min-w-0 flex-1 break-words">
                    <span className="block text-sm font-bold">{n.title}</span>
                    <span className="mt-1 block text-sm leading-5 text-stone-700">{n.message}</span>
                    <span className="mt-2 flex flex-wrap items-center justify-between gap-1 text-xs text-stone-500">
                      {Number.isFinite(+date) && <time dateTime={date.toISOString()}>{formatDistanceToNow(date,{addSuffix:true})}</time>}
                      {href && <span className="inline-flex items-center font-bold text-orange-800">{dispute ? 'View dispute' : review ? 'View review' : order ? 'View order' : 'View'}<ChevronRight size={14}/></span>}
                    </span>
                  </span>
                  {!n.read && <span aria-label="Unread" className="mt-1.5 size-2 shrink-0 rounded-full bg-orange-600"/>}
                </>;
                const style = 'flex w-full gap-3 border-b border-stone-100 px-4 py-4 text-left hover:bg-stone-50 '+(n.read ? 'bg-white' : 'bg-orange-50/60');
                const mark = () => { if (!n.read) void update('read', n.id); };
                return href ? <Link prefetch={false} className={style} key={n.id} href={href} onClick={() => {if (!review && !dispute) mark(); close();}}>{contents}</Link>
                  : <button type="button" className={style} key={n.id} onClick={mark}>{contents}</button>;
              })}
            {entries.length > 0 && <div className="flex flex-wrap justify-between p-3">
              {entries.length < (inbox.data?.total || 0) && <button className={button+' text-orange-800'} onClick={() => setLimit(limit+20)}>Show more</button>}
              <button disabled={busy} type="button" onClick={() => update('clear')} className={button+' ml-auto text-stone-500'}><Trash2 size={15}/> Clear all</button>
            </div>}
          </>}
        </div>
      </dialog>
    </>
  );
}
