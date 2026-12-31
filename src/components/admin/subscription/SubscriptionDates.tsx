'use client';

const DAY=86400000;
export function serviceDays(start:string,end:string,leave:number) {
  if(!start||!end||end<start)return 0;
  return Math.max(0,1+(Date.parse(end)-Date.parse(start))/DAY-leave);
}
function move(value:string,days:number) {
  const date=new Date(Date.parse(value)+days*DAY);
  return Number.isFinite(+date)&&date.getUTCFullYear()<=9999?date.toISOString().slice(0,10):'';
}
export function dateIssue(start:string,end:string,leave:number,unavailable:string[]) {
  if(!start||!end)return 'Choose both dates.';
  if(end<start)return 'End date cannot be before the start date.';
  const conflict=unavailable.find(d=>d<start||d>end);
  if(conflict)return 'Include the day off on '+conflict+' in this plan.';
  if(!serviceDays(start,end,leave))return 'Include at least one service day besides days off.';
  return '';
}
type Props={start:string;end:string;leave:number;unavailable:string[];onChange:(start:string,end:string)=>void};
const input='block min-h-12 w-full min-w-0 appearance-none rounded-xl border border-stone-300 bg-white px-3 text-left text-base font-semibold text-stone-900 focus:outline-orange-600';
export function SubscriptionDates({start,end,leave,unavailable,onChange}:Props) {
  const days=serviceDays(start,end,leave);
  const issue=dateIssue(start,end,leave,unavailable);
  const setDays=(n:number)=>onChange(start,move(start,n+leave-1));
  const label=(value:string)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  return <div className="grid min-w-0 gap-3">
    <div className="grid min-w-0 gap-3 min-[410px]:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm font-medium text-stone-700">Start date
        <input className={input} type="date" required value={start} onChange={e=>{
          const next=e.target.value;
          onChange(next,next&&days?move(next,days+leave-1):end);
        }}/>
      </label>
      <label className="grid min-w-0 gap-1 text-sm font-medium text-stone-700">End date
        <input className={input} type="date" required min={start} value={end} onChange={e=>onChange(start,e.target.value)}/>
      </label>
    </div>
    <p className="text-xs leading-5 text-stone-600">Moving the start keeps the same length. Change the end to adjust the number of days.</p>
    <div className="grid grid-cols-4 gap-1.5">
      {[3,7,15,30].map(n=><button type="button" key={n} disabled={!start} aria-pressed={days===n} onClick={()=>setDays(n)}
        className={'min-h-11 rounded-xl border text-sm font-semibold '+(days===n?'border-orange-500 bg-orange-50 text-orange-900':'border-stone-200 bg-white text-stone-700')}>{n} days</button>)}
    </div>
    <div className="grid min-w-0 gap-2 rounded-xl bg-orange-50 p-3 text-orange-950">
      <div className="flex items-center justify-between gap-2">
        <div aria-live="polite"><b className="text-base">{days} service {days===1?'day':'days'}</b>
          {leave>0&&<p className="text-xs">+ {leave} approved {leave===1?'day':'days'} off</p>}
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" disabled={days<=1} onClick={()=>setDays(days-1)} className="min-h-11 min-w-11 rounded-xl border border-orange-200 bg-white font-semibold disabled:opacity-40">−1</button>
          <button type="button" disabled={!start} onClick={()=>setDays(days+1)} className="min-h-11 min-w-11 rounded-xl border border-orange-200 bg-white font-semibold">+1</button>
        </div>
      </div>
      {issue?<p role="alert" className="text-sm font-medium text-red-800">{issue}</p>:
        <p className="text-sm">{label(start)} – {label(end)}</p>}
    </div>
  </div>;
}
