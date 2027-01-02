'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bike, ChefHat, Moon, Plus, RefreshCw, Sun, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useHomemadeFoodDashboard } from '@/hooks/api';
import { subscriptionApi } from '@/services/api/subscription.api';
import { rupees } from '@/components/admin/DiscountBreakdown';
import { orderReference } from '@/lib/order-reference';

const NewOrder = dynamic(() => import('@/components/admin/orders/AddManualOrderModal').then(m=>m.AddManualOrderModal),{
  loading:()=> <p role="status">Opening order form…</p>
});
const NewSubscriber = dynamic(() => import('@/components/admin/subscription/AddManualSubscriptionModal').then(m=>m.AddManualSubscriptionModal),{
  loading:()=> <p role="status">Opening subscriber form…</p>
});

type Stop = {
  id: string;
  name?: string;
  createdAt: string;
  plates?: number;
  mealType?: string;
  amount?: number;
  status: string;
};
const stages:Record<string,string> = {
  pending:'New', new:'New', assigned:'Assigned', confirmed:'Accepted', accepted:'Accepted',
  preparing:'Cooking', ready:'Ready', outfordelivery:'On the way', pickedup:'On the way'
};
const stage=(o:Stop)=>stages[String(o.status).toLowerCase().replace(/[ _-]/g,'')];
const dateOptions={timeZone:'Asia/Kolkata',day:'numeric',month:'short'} as const;
const action='flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-bold sm:flex-row sm:text-sm';
const panel='rounded-2xl border border-stone-200 bg-white';
const row='flex items-center gap-3 p-4 hover:bg-stone-50';

export default function AdminDashboard(){
  const [form,setForm]=useState<'order'|'subscriber'|null>(null);
  const summary=useHomemadeFoodDashboard();
  const requests=useQuery({
    queryKey:['admin-sub-requests'],
    queryFn:()=>subscriptionApi.getAllRequests('pending'),
    refetchOnMount:'always'
  });
  const stats=summary.data?.data?.stats;
  const delivery=summary.data?.data?.unifiedDelivery;
  const customers=summary.data?.data?.customers;
  const orders:Stop[]=Array.isArray(customers)?customers:[];
  const open=orders.filter(o=>o.id && stage(o));
  const istDate = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'});
  const today=istDate.format(new Date());
  const isToday=(o:Stop)=>Number.isFinite(Date.parse(o.createdAt))&&istDate.format(new Date(o.createdAt))===today;
  const todayOrders=open.filter(isToday);
  const older=open.filter(o=>!isToday(o));
  const pending=Array.isArray(requests.data?.data)?requests.data.data.length:null;
  const busy=summary.isFetching||requests.isFetching;
  const count=(n?:number|null)=>n??(summary.isLoading?'…':'—');
  const amount=(value?:number)=>value==null?count():rupees(value);
  const refresh=async()=>{
    const results=await Promise.all([summary.refetch(),requests.refetch()]);
    if(results.some(r=>r.isError))toast.error('Could not refresh all totals');
  };
  const day=new Date().toLocaleDateString('en-IN',{...dateOptions,weekday:'short'});
  const renderOrder=(o:Stop)=><Link key={o.id} prefetch={false} href={'/admin/orders/'+o.id} className={row}>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">{o.name||'Customer'}</h3>
          <p className="text-xs text-stone-600">#{orderReference(o)} · {new Date(o.createdAt).toLocaleString('en-IN',{...dateOptions,hour:'numeric',minute:'2-digit'})}</p>
          <p className="mt-1 text-xs">{o.mealType||'Meal'} · {o.plates??'—'} {o.plates===1?'plate':'plates'}</p>
        </div>
        <div className="text-right"><strong>{rupees(o.amount??0)}</strong><p className="text-xs font-semibold text-orange-800">{stage(o)}</p></div>
        <ArrowRight size={16}/>
      </Link>;
  return <div className="mx-auto max-w-5xl space-y-4 pb-24 text-sm text-stone-900 [overflow-wrap:anywhere]">
    <header className="flex items-center justify-between gap-2">
      <div>
        <p className="text-xs font-semibold text-stone-500">{day} · IST</p>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
      </div>
      <button onClick={refresh} disabled={busy} className="flex min-h-11 items-center gap-2 rounded-xl border bg-white px-3 font-semibold disabled:text-stone-500">
        <RefreshCw size={16} className={busy?'animate-spin':''}/> Refresh
      </button>
    </header>
    {(summary.isError||requests.isError)&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">
      {summary.isError?'Order and delivery totals may be out of date. ':''}
      {requests.isError?'Subscription requests unavailable. ':''}Use Refresh to retry.
    </p>}
    <div className="grid grid-cols-3 gap-2">
      <button className={action+' bg-orange-700 text-white hover:bg-orange-800'} onClick={()=>setForm('order')}><Plus size={15}/>New order</button>
      <Link prefetch={false} href="/admin/homemade-food" className={action+' border bg-white hover:bg-orange-50'}><ChefHat size={16}/>Edit menu</Link>
      <button className={action+' border bg-white hover:bg-orange-50'} onClick={()=>setForm('subscriber')}><Plus size={15}/>Subscriber</button>
    </div>
    <section aria-label="Today’s sales and collection" className="grid gap-3 md:grid-cols-2">
      <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">Total sales</h2>
          <strong className="text-2xl tabular-nums text-orange-900">{amount(stats?.totalSales)}</strong>
        </div>
        <p className="mb-3 text-xs text-stone-600">Delivered today · IST</p>
        <dl className="space-y-2 border-t border-orange-200 pt-3">
          <div className="flex justify-between gap-2"><dt>Regular order sales</dt><dd className="font-semibold">{amount(stats?.regularOrderSales)}</dd></div>
          <div className="flex justify-between gap-2"><dt>Tiffin sales <span className="text-xs text-stone-600">({count(stats?.deliveredTiffinMeals)} meals)</span></dt><dd className="font-semibold">{amount(stats?.tiffinSales)}</dd></div>
        </dl>
        {stats?.unpricedStops>0 && <p role="alert" className="mt-2 text-xs font-semibold text-red-800">Incomplete sales · Check plan details for {stats.unpricedStops} delivered stops.</p>}
      </div>
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-bold">Collection</h2>
          <strong className="text-2xl tabular-nums text-emerald-900">{amount(stats?.totalCollection)}</strong>
        </div>
        <p className="mb-3 text-xs text-stone-600">Payments recorded today · Includes advances</p>
        <dl className="space-y-2 border-t border-emerald-200 pt-3">
          <div className="flex justify-between gap-2"><dt>Regular orders</dt><dd className="font-semibold">{amount(stats?.regularCollection)}</dd></div>
          <div className="flex justify-between gap-2"><dt>Tiffin payments</dt><dd className="font-semibold">{amount(stats?.tiffinCollection)}</dd></div>
        </dl>
      </div>
    </section>
    <div className="grid items-stretch gap-3 lg:grid-cols-[1.15fr_1fr]">
      <section aria-label="Today" className="flex flex-col justify-between rounded-2xl bg-[#24251f] text-white">
        <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-2 p-4 sm:p-5">
          <div><p className="text-xs text-stone-300">Thali orders</p><strong className="mt-1 block text-2xl">{count(stats?.dailyOrdersCount)}</strong></div>
          <div><p className="text-xs text-stone-300">Tiffin stops</p><strong className="mt-1 block text-2xl">{count(delivery?.tiffinDeliveriesCount)}</strong></div>
          <Link prefetch={false} href="/admin/analytics" className="flex items-center justify-end gap-1 font-semibold text-orange-300">
            Analytics <ArrowRight size={14}/>
          </Link>
        </div>
        <div className="grid grid-cols-2 divide-x divide-white/15 border-t border-white/15">
          {([['Lunch',Sun,stats?.lunchCount],['Dinner',Moon,stats?.dinnerCount]] as const).map(([label,Icon,n])=>
            <div key={label} className="flex flex-wrap items-center gap-1.5 px-3 py-4 sm:px-5">
              <Icon size={16} className={label==='Lunch'?'text-amber-300':'text-indigo-200'}/>
              <strong>{label}</strong><span className="text-xs text-stone-200">{count(n)} {n===1?'thali':'thalis'}</span>
            </div>)}
        </div>
      </section>
      <section aria-label="Operations" className={panel+' grid divide-y divide-stone-100 overflow-hidden'}>
        <Link prefetch={false} href="/admin/delivery-boys" className={row}>
          <Bike size={21} className="shrink-0 text-orange-700"/>
          <div className="flex-1"><h2 className="font-bold">Deliveries</h2>
            <p className="text-xs text-stone-600">{count(delivery?.completedDeliveries)} of {count(delivery?.totalDeliveries)} delivered</p></div>
          <span className={'text-xs font-semibold '+(delivery?.unassignedDeliveries?'text-orange-800':'text-stone-500')}>{count(delivery?.unassignedDeliveries)} unassigned</span>
          <ArrowRight size={16}/>
        </Link>
        <Link prefetch={false} href="/admin/subscriptions" className={row}>
          <Users size={20} className="shrink-0 text-orange-700"/>
          <h2 className="flex-1 font-bold">Subscriptions</h2>
          <span className={'text-xs font-semibold '+(pending?'text-orange-800':'text-stone-500')}>{requests.isLoading?'…':requests.isError?'—':pending??'—'} pending</span>
          <ArrowRight size={16}/>
        </Link>
      </section>
    </div>
    <section className={panel+' divide-y divide-stone-100 overflow-hidden'}>
      <div className="flex min-h-14 items-center justify-between gap-2 px-4">
        <h2 className="font-bold">Today’s open orders {Array.isArray(customers)?'· '+todayOrders.length:''}</h2>
        <Link prefetch={false} href="/admin/orders" className="flex items-center gap-1 py-3 font-semibold text-orange-800">All orders <ArrowRight size={15}/></Link>
      </div>
      {!todayOrders.length&&<p className="p-5 text-center text-stone-600" role="status">{summary.isLoading?'Loading orders…':summary.isError||!Array.isArray(customers)?'Orders unavailable':'No open orders today'}</p>}
      {todayOrders.slice(0,5).map(renderOrder)}
      {!!older.length&&<details>
        <summary className="min-h-12 cursor-pointer px-4 py-4 font-semibold text-stone-600">Earlier open orders · {older.length}</summary>
        <div className="divide-y divide-stone-100">{older.map(renderOrder)}</div>
      </details>}
    </section>
    {form==='order'&&<NewOrder isOpen onClose={()=>setForm(null)} onSuccess={()=>{setForm(null);void summary.refetch()}}/>}
    {form==='subscriber'&&<NewSubscriber isOpen onClose={()=>setForm(null)} onSuccess={()=>{setForm(null);void refresh()}}/>}
  </div>
}

