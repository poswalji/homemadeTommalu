'use client';
import {useState} from 'react';
import {SalesReport} from '@/components/admin/SalesReport';

function day(offset=0){
  return new Date(Date.now()+19800000+offset*86400000).toISOString().slice(0,10);
}
export default function Sales(){
  const today=day();
  const [start,setStart]=useState(today);
  const [end,setEnd]=useState(today);
  return <div className="mx-auto max-w-6xl p-3 sm:p-6 space-y-4 text-stone-900">
    <h1 className="text-2xl font-bold tracking-tight">Sales &amp; collections</h1>
    <div className="rounded-2xl bg-white border p-4 space-y-4">
      <div className="flex flex-wrap gap-2">
        {[['Today',today],['Last 7 days',day(-6)],['This month',today.slice(0,8)+'01']].map(([label,date])=>
          <button key={label} onClick={()=>{setStart(date);setEnd(today)}} className={'rounded-full text-sm font-semibold px-3 py-3 '+(start===date&&end===today?'bg-orange-700 text-white':'bg-stone-100')}>{label}</button>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 text-sm">
        <label>From (IST)<input type="date" className="block mt-1 w-full border rounded-lg p-2" value={start} max={today} onChange={e=>setStart(e.target.value)}/></label>
        <label>Through (IST)<input type="date" className="block mt-1 w-full border rounded-lg p-2" value={end} min={start} max={today} onChange={e=>setEnd(e.target.value)}/></label>
      </div>
    </div>
    {start&&end&&start<=end&&end<=today?<SalesReport startDate={start} endDate={end}/>:<p role="alert">Select a valid date range ending today or earlier.</p>}
  </div>
}
