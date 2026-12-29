'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/axios';
import { rupees } from './DiscountBreakdown';

type Report = {
    summary: {orders:number;net:number;delivery:number;discounts:number;paid:number;coupons:number;tokens:number};
    codes: {_id:string;uses:number;discount:number;missing:number;sales:number}[];
    riders: {_id:string | null;name?:string;orders:number;expected:number;received:number}[];
};

export function SalesReport({startDate,endDate}:{startDate:string;endDate:string}) {
    const {data,isLoading,isError} = useQuery({
        queryKey:['admin','meal-sales',startDate,endDate],
        queryFn:async () => (await apiClient.get<{data:Report}>('/admin/homemade-food/sales-report',
            {params:{startDate,endDate}})).data.data,
        retry:false,refetchOnMount:'always'
    });
    if (isLoading) return <p>Loading delivered orders…</p>;
    if (isError || !data) return <p role="alert">Could not load meal sales. Check the selected dates and retry.</p>;
    const {summary:s,codes,riders} = data;
    const rows = [
        ['Delivered orders',s.orders || 0],['Meal value',s.net - s.delivery + s.discounts || 0],
        ['Delivery fees',s.delivery || 0],['Coupon savings',s.coupons || 0],['Token savings',s.tokens || 0],
        ['Other discounts',s.discounts - s.coupons - s.tokens || 0],['Net sales',s.net || 0],['Marked paid',s.paid || 0]
    ] as const;
    const riderName = (r:Report['riders'][number]) => r.name || (r._id ? 'Rider ' + r._id.slice(-6) : 'Unassigned');
    function download() {
        const table = [
            ['From IST',startDate || 'All dates','Through IST',endDate || 'Today'],
            ...rows,[],['Coupon','Uses','Known savings INR','Missing amounts','Net sales INR'],
            ...codes.map(c=>[c._id,c.uses,c.discount,c.missing,c.sales]),[],
            ['Rider','COD orders','Expected INR','Received INR','Outstanding INR'],
            ...riders.map(r=>[riderName(r),r.orders,r.expected,r.received,(r.expected-r.received).toFixed(2)])
        ];
        const csv = table.map(row=>row.map(value=>{
            const safe = typeof value==='string' && /^[=+@\-\s]/.test(value) ? "'"+value : String(value);
            return '"' + safe.replace(/"/g,'""') + '"';
        }).join(',')).join('\r\n');
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}));
        link.download = 'Tommalu-delivered-meals.csv';
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    }
    return <section className="rounded-xl border bg-white p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
            <h2 className="text-xl font-bold">Delivered meal sales</h2>
            <button onClick={download} className="rounded-lg border px-3 py-2 text-sm font-medium">Export sales CSV</button>
        </div>
        <p className="text-sm text-stone-600">One-time orders by order date in India. Excludes subscriptions, refunds and failed payments.</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {rows.map(([label,value],i)=><div key={label} className="rounded-lg bg-orange-50 p-3">
                <p className="text-xs text-stone-600">{label}</p>
                <strong className="text-lg">{i ? rupees(value) : value}</strong>
            </div>)}
        </div>
        <h3 className="font-semibold">Coupon performance</h3>
        {codes.length ? <div className="overflow-x-auto"><table className="w-full text-sm text-right whitespace-nowrap">
            <thead><tr><th className="text-left">Coupon</th><th>Uses</th><th>Savings</th><th>Net sales</th></tr></thead>
            <tbody>{codes.map(c=><tr key={c._id} className="border-t">
                <td className="text-left py-2 pr-3 font-semibold">{c._id}</td><td>{c.uses}</td>
                <td className="px-3">{rupees(c.discount)}{c.missing > 0 && ' + ' + c.missing + ' unknown'}</td><td>{rupees(c.sales)}</td>
            </tr>)}</tbody>
        </table></div> : <p className="text-sm text-stone-500">No coupon codes recorded in this period.</p>}
        <h3 className="font-semibold">Rider cash handover</h3>
        <p className="text-sm text-stone-600">Expected cash comes from delivered COD orders. Record each handover in Order Details. Older handovers without a receipt here need manual reconciliation.</p>
        {riders.length ? <div className="overflow-x-auto"><table className="w-full text-sm text-right whitespace-nowrap">
            <thead><tr><th className="text-left">Rider</th><th>Orders</th><th>Expected</th><th>Received</th><th>Unrecorded</th></tr></thead>
            <tbody>{riders.map(r=><tr key={r._id || 'none'} className="border-t">
                <td className="text-left py-2 pr-3">{riderName(r)}</td><td>{r.orders}</td>
                <td className="px-3">{rupees(r.expected)}</td><td>{rupees(r.received)}</td>
                <td className="pl-3 font-semibold">{rupees(r.expected-r.received)}</td>
            </tr>)}</tbody>
        </table></div> : <p>No delivered COD orders.</p>}
    </section>;
}
