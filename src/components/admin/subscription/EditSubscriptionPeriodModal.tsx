'use client';

import {useRef,useState} from 'react';
import {dateInput,dayLabel} from '@/components/admin/homemade/subscription-ui';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {SubscriptionDates,dateIssue} from './SubscriptionDates';

type Props={
  isOpen:boolean; onClose:()=>void; onSave:(start:string,end:string)=>Promise<void>;
  currentStartDate:string|Date;currentEndDate:string|Date;
  customer?:string;leave?:number;unavailable?:string[];
};
export function EditSubscriptionPeriodModal({isOpen,onClose,onSave,currentStartDate,currentEndDate,customer,leave=0,unavailable=[]}:Props) {
  const originalStart=dateInput(currentStartDate), originalEnd=dateInput(currentEndDate);
  const [start,setStart]=useState(originalStart);
  const [end,setEnd]=useState(originalEnd);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const locked=useRef(false);
  const disabled=busy||!!dateIssue(start,end,leave,unavailable)||(start===originalStart&&end===originalEnd);
  async function save(){
    if(disabled||locked.current)return;
    locked.current=true;setBusy(true);setError('');
    try{await onSave(start,end);onClose();}
    catch(err:any){
      const data=err.response?.data;
      setError(data?.error?.message||data?.message||'Unable to confirm changes. Check your connection and retry.');
    }finally{locked.current=false;setBusy(false);}
  }
  return <Dialog open={isOpen} onOpenChange={open=>{if(!open&&!locked.current)onClose();}}>
    <DialogContent className="flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-md flex-col gap-0 overflow-hidden rounded-2xl p-0 [&>button]:right-1 [&>button]:top-1 [&>button]:grid [&>button]:h-11 [&>button]:w-11 [&>button]:place-items-center">
      <header className="border-b px-4 py-3 pr-12">
        <DialogTitle className="break-words text-lg font-bold">Edit dates{customer?' · '+customer:''}</DialogTitle>
        <DialogDescription className="mt-1 text-xs text-stone-600">Current plan · {dayLabel(originalStart)} – {dayLabel(originalEnd)}</DialogDescription>
      </header>
      <fieldset disabled={busy} className="min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4">
        <SubscriptionDates start={start} end={end} leave={leave} unavailable={unavailable}
          onChange={(a,b)=>{setStart(a);setEnd(b);setError('');}}/>
        <p className="mt-3 text-xs leading-5 text-stone-600">Price, payments and completed deliveries stay unchanged.</p>
      </fieldset>
      <footer className="border-t p-3">
        {error&&<p role="alert" className="mb-2 text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button disabled={busy} onClick={onClose} className="min-h-12 rounded-xl border px-4 font-semibold">Cancel</button>
          <button disabled={disabled} onClick={save} className="min-h-12 flex-1 rounded-xl bg-orange-700 font-bold text-white disabled:opacity-50">{busy?'Saving…':'Save dates'}</button>
        </div>
      </footer>
    </DialogContent>
  </Dialog>;
}
