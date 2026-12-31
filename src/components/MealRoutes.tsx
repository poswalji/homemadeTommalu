'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, ListOrdered } from 'lucide-react';
import type { UnifiedDeliveryItem as Delivery } from '@/services/api/dispatch.api';

type Row = { id: string; area?: string; timeSlot: string; stopNumber?: number };

export function mealRoutes<T extends Row>(rows: T[]) {
  const groups = new Map<string, Map<number | string, T[]>>();
  for (const row of rows) {
    const title = (row.area || 'Area Not Assigned') + ' · ' +
      (row.timeSlot === 'lunch' ? 'Lunch' : row.timeSlot === 'dinner' ? 'Dinner' : 'Any time');
    const stops = groups.get(title) ?? new Map<number | string, T[]>();
    const key = row.stopNumber || row.id;
    const orders = stops.get(key) ?? [];
    orders.push(row);
    stops.set(key, orders);
    groups.set(title, stops);
  }
  return Array.from(groups, ([name, group]) => {
    const stops = Array.from(group.values()).sort((a,b)=>(a[0].stopNumber || 0)-(b[0].stopNumber || 0));
    return {name, stops, rows: stops.flat()};
  });
}

export function RouteFilter({names, value, change}: {
  names: string[]; value: string; change: (name: string) => void;
}) {
  if (names.length < 2) return null;
  return <div className="flex flex-wrap gap-2" aria-label="Delivery routes">
    {['', ...names].map(name=><button key={name} onClick={()=>change(name)}
      aria-pressed={value===name}
      className={'min-h-11 max-w-full break-words rounded-full border px-3 text-sm font-bold ' +
        (value===name ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-700 border-stone-200')}>
      {name || 'All routes'}
    </button>)}
  </div>;
}

export function ArrangeRoute({stops, busy, save}: {
  stops: Delivery[][]; busy: boolean;
  save: (rows: Delivery[][]) => Promise<unknown>;
}) {
  const [draft,setDraft] = useState<Delivery[][] | null>(null);
  if (!stops.length) return null;
  const button = 'min-h-11 rounded-xl bg-white px-3 text-sm font-bold border border-stone-200 disabled:opacity-40';
  if (!draft) return <button className={button+' flex w-full items-center justify-center gap-2'}
    disabled={busy} onClick={()=>setDraft(stops)}><ListOrdered size={18}/>Arrange route</button>;
  function move(from:number,to:number) {
    if (!draft || to<0 || to>=draft.length) return;
    const copy = draft.slice();
    copy.splice(to,0,...copy.splice(from,1));
    setDraft(copy);
  }
  return <div className="space-y-2 rounded-2xl bg-white p-3">
    <p className="text-sm font-bold">Which address comes first?</p>
    <p className="text-xs text-stone-600">Tiffin stops keep this position for future meals of this shift. Thali stops apply only to this date.</p>
    {draft.map((stop,i)=><div key={stop[0].id} className="flex items-center gap-1 border-b py-2">
      <span className="w-6 shrink-0 font-bold text-orange-800">{i+1}</span>
      <div className="min-w-0 flex-1 break-words text-sm">
        <p className="font-bold">{stop[0].deliveryAddress?.street || 'Check address'}</p>
        <p className="text-xs text-stone-600">{stop.map(d=>d.customerName).join(', ')}</p>
      </div>
      {[-1,1].map(step=><button key={step} className={button+' shrink-0'}
        aria-label={'Move stop '+(i+1)+(step<0?' up':' down')}
        disabled={busy || !draft[i+step]} onClick={()=>move(i,i+step)}>
        {step<0?<ArrowUp size={18}/>:<ArrowDown size={18}/>}
      </button>)}
    </div>)}
    <div className="flex gap-2">
      <button className={button} disabled={busy} onClick={()=>setDraft(null)}>Cancel</button>
      <button className="min-h-11 flex-1 rounded-xl bg-orange-700 font-bold text-white disabled:opacity-50"
        disabled={busy} onClick={()=>void save(draft).then(()=>setDraft(null)).catch(()=>{/* mutation shows error */})}>
        Save route
      </button>
    </div>
  </div>;
}
