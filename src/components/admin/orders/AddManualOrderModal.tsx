'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Phone, Minus, Plus, X } from 'lucide-react';
import api from '@/lib/axios';
import { toast } from 'sonner';

type Props = { isOpen:boolean; onClose:()=>void; onSuccess:()=>void };
type Slot = 'lunch'|'dinner';
type Item = {thaliType:string; itemName:string; itemPrice:number};
type Menu = {date:string; slot:Slot; lunch:Item[]; dinner:Item[]; areas:string[]};
const base='/admin/homemade-food/orders/manual';
const input='min-h-11 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 text-base font-normal text-stone-900';
const label='grid min-w-0 gap-1 text-xs font-semibold text-stone-600';
const toggle=(active:boolean)=>'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border text-sm font-semibold '+(active?
    'border-orange-500 bg-orange-50 text-orange-900':'border-stone-200 bg-white text-stone-600');
const cleanPhone=(v:string)=>v.replace(/\D/g,'').replace(/^(?:91|0)(?=[6-9]\d{9}$)/,'');
const currency=(v:number)=>'₹'+Number(v.toFixed(2));
const empty={name:'',street:'',area:'',city:'',pincode:''};

export function AddManualOrderModal(props:Props) {
    return props.isOpen ? <Form {...props}/> : null;
}

function Form({onClose,onSuccess}:Props) {
    const dialog=useRef<HTMLDialogElement>(null);
    const locked=useRef(false);
    const submission=useRef({body:'',key:''});
    const [menu,setMenu]=useState<Menu>();
    const [reload,setReload]=useState(0);
    const [slot,setSlot]=useState<Slot>('lunch');
    const [channel,setChannel]=useState('whatsapp');
    const [upi,setUpi]=useState(false);
    const [phone,setPhone]=useState('');
    const [customer,setCustomer]=useState(empty);
    const [hint,setHint]=useState('');
    const [counts,setCounts]=useState<Record<string,number>>({});
    const [extras,setExtras]=useState<(Item & {quantity:number})[]>([]);
    const [fee,setFee]=useState('');
    const [discount,setDiscount]=useState('');
    const [notes,setNotes]=useState('');
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState('');
    const number=cleanPhone(phone);
    const valid=/^[6-9]\d{9}$/.test(number);
    useEffect(()=>{
        const el=dialog.current!;
        const previous=document.body.style.overflow;
        document.body.style.overflow='hidden';
        el.showModal();
        el.focus();
        return ()=>{ el.close(); document.body.style.overflow=previous; };
    },[]);
    useEffect(()=>{
        let active=true;
        api.get(base+'/options').then(({data})=>{
            if(active){setMenu(data.data);setSlot(data.data.slot);}
        }).catch(()=>{if(active)setError('Could not load the menu. Try again.');});
        return ()=>{active=false;};
    },[reload]);
    useEffect(()=>{
        if(!valid) return;
        let active=true;
        const timer=setTimeout(()=>{
            api.post(base+'/customer',{phone:number}).then(({data})=>{
                if(!active) return;
                const saved=data.data;
                setHint(saved.name?'Previous details found · check address':'New customer');
                setCustomer(c=>({...c,name:c.name||saved.name,...(!c.street?{
                    street:saved.street,area:c.area||saved.area,city:saved.city,pincode:saved.pincode
                }:{})}));
            }).catch(()=>{if(active)setHint('Enter details manually');});
        },300);
        return ()=>{active=false;clearTimeout(timer);};
    },[number,valid]);
    const choices=menu?.[slot]||[];
    const items=[...choices.map(i=>({...i,quantity:counts[i.thaliType]||0})).filter(i=>i.quantity),...extras];
    const subtotal=items.reduce((n,i)=>n+i.quantity*i.itemPrice,0);
    const total=Math.round((subtotal+Number(fee)-Number(discount))*100);
    const submit=async()=>{
        if(locked.current || !menu) return;
        if(!valid || !customer.name.trim() || !customer.street.trim()) return setError('Enter mobile, name and address.');
        if(!items.length || extras.some(i=>!i.itemName.trim()||i.itemPrice<=0)) return setError('Select a thali or complete the extra item.');
        if(!(total>0) || Number(fee)<0 || Number(discount)<0) return setError('Check total and discount.');
        locked.current=true;setBusy(true);setError('');
        try {
            const {name,...address}=customer;
            const payload={date:menu.date,channel,customerName:name.trim(),customerPhone:number,
                deliveryAddress:{...address,area:menu.areas.includes(address.area)?address.area:''},
                mealType:slot,items,deliveryCharge:Number(fee),discount:Number(discount),notes,
                paymentMethod:upi?'whatsapp_upi':'cash_on_delivery',expectedPaise:total};
            const body=JSON.stringify(payload);
            if(submission.current.body!==body) submission.current={body,key:crypto.randomUUID()};
            const {data}=await api.post(base,{...payload,requestId:submission.current.key});
            const order=data.data;
            const message='#'+order.orderNumber+(data.replayed?' already saved':' saved');
            if(order.assignedTo) toast.success(message);
            else toast.warning(message+' · Assign a rider in Delivery');
            onSuccess();onClose();
        } catch(e:any) {
            const response=e.response?.data;
            setError(response?.error?.message || response?.message || 'Could not confirm. Retry here to check the same order.');
            if(e.response?.status===409) onSuccess();
        } finally {locked.current=false;setBusy(false);}
    };
    return <dialog ref={dialog} aria-label="Add order" onCancel={e=>{e.preventDefault();if(!locked.current)onClose();}}
        className="fixed inset-0 m-auto w-full max-w-lg overflow-hidden rounded-2xl bg-white p-0 text-stone-900 shadow-xl backdrop:bg-black/50"
        style={{height:'min(100dvh, 840px)',maxHeight:'100dvh',maxWidth:'min(100vw,32rem)'}}>
        <div className="flex h-full flex-col">
            <header className="flex items-center justify-between border-b px-4 py-2">
                <h2 className="text-lg font-bold">Add order <span className="ml-1 text-sm font-normal text-stone-500">Today</span></h2>
                <button aria-label="Close" disabled={busy} onClick={onClose} className="grid h-11 w-11 place-items-center"><X size={20}/></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!menu ? <p className="p-5">{error?<button onClick={()=>{setError('');setReload(x=>x+1);}}>Retry menu</button>:'Loading menu…'}</p> :
            <fieldset disabled={busy} className="grid min-w-0 gap-3 p-4">
                <div className="flex gap-2">{['whatsapp','call'].map(c=>
                    <button key={c} aria-pressed={channel===c} className={toggle(channel===c)} onClick={()=>setChannel(c)}>
                        {c==='call'?<><Phone size={16}/>Call</>:<><MessageCircle size={16}/>WhatsApp</>}
                    </button>)}</div>
                <label className={label}>Mobile number
                    <input className={input} type="tel" inputMode="tel" autoComplete="off" maxLength={18} placeholder="10-digit mobile"
                        value={phone} onChange={e=>{setPhone(e.target.value);setError('');setHint('');
                            if(valid && cleanPhone(e.target.value)!==number)setCustomer(empty);}}/>
                </label>
                {hint && <span className="text-xs text-stone-600" role="status">{hint}</span>}
                <div className="grid grid-cols-2 gap-2">
                <label className={label}>Name<input className={input} autoComplete="off" maxLength={80} value={customer.name}
                    onChange={e=>setCustomer({...customer,name:e.target.value})}/></label>
                <label className={label}>Area<select className={input} value={menu.areas.includes(customer.area)?customer.area:''}
                    onChange={e=>setCustomer({...customer,area:e.target.value})}>
                    <option value="">Auto-detect</option>{menu.areas.map(a=><option key={a}>{a}</option>)}</select></label>
                </div>
                <label className={label}>Delivery address<input className={input} placeholder="House, hostel, gate or landmark" autoComplete="off"
                    maxLength={300} value={customer.street} onChange={e=>setCustomer({...customer,street:e.target.value,city:'',pincode:''})}/></label>
                <div className="flex gap-2 border-t pt-3">{(['lunch','dinner'] as const).map(s=>
                    <button key={s} className={toggle(slot===s)} aria-pressed={slot===s}
                        onClick={()=>{if(s!==slot){setSlot(s);setCounts({});setError('');}}}>{s==='lunch'?'Lunch':'Dinner'}</button>)}</div>
                <div className="divide-y rounded-xl border px-3">
                {choices.map(i=>{
                    const n=counts[i.thaliType]||0;
                    return <div key={i.thaliType} className="flex items-center justify-between gap-1 py-2">
                        <div className="min-w-0 break-words text-sm font-semibold">{i.itemName}<div className="text-xs font-normal text-stone-500">{currency(i.itemPrice)}</div></div>
                        <div className="flex shrink-0 items-center gap-1">
                        <button aria-label={'Remove '+i.itemName} className="grid h-11 w-11 place-items-center rounded-xl bg-stone-100 disabled:opacity-40" disabled={!n}
                            onClick={()=>setCounts({...counts,[i.thaliType]:n-1})}><Minus size={16}/></button>
                        <b className="min-w-6 text-center">{n}</b>
                        <button aria-label={'Add '+i.itemName} className="grid h-11 w-11 place-items-center rounded-xl bg-orange-100 text-orange-900" disabled={n>=100}
                            onClick={()=>setCounts({...counts,[i.thaliType]:n+1})}><Plus size={17}/></button>
                        </div>
                    </div>;
                })}
                {!choices.length && <p className="py-2 text-sm">No thali available. Add a custom item below.</p>}
                </div>
                <div className="flex gap-2">{[false,true].map(v=><button key={String(v)} className={toggle(upi===v)}
                    aria-pressed={upi===v} onClick={()=>setUpi(v)}>{v?'UPI paid':'COD'}</button>)}</div>
                <details><summary className="cursor-pointer py-2 text-sm font-semibold">Extra items, fee, discount & notes</summary>
                    {extras.map((item,j)=><div key={j} className="my-2 grid grid-cols-[1fr_4.5rem_3rem_2rem] items-center gap-1">
                        <input className={input} aria-label="Extra item" placeholder="Item" value={item.itemName} maxLength={80}
                            onChange={e=>setExtras(extras.map((x,k)=>k===j?{...x,itemName:e.target.value}:x))}/>
                        <input className={input} aria-label="Unit price" inputMode="decimal" type="number" placeholder="₹" value={item.itemPrice||''}
                            onChange={e=>setExtras(extras.map((x,k)=>k===j?{...x,itemPrice:Number(e.target.value)}:x))}/>
                        <input className={input} aria-label="Quantity" inputMode="numeric" type="number" value={item.quantity||''}
                            onChange={e=>setExtras(extras.map((x,k)=>k===j?{...x,quantity:Number(e.target.value)}:x))}/>
                        <button aria-label="Delete extra" onClick={()=>setExtras(extras.filter((_,k)=>k!==j))}><X size={18}/></button>
                    </div>)}
                    <button className="py-2 text-sm font-semibold text-orange-800" onClick={()=>setExtras([...extras,{thaliType:'custom',itemName:'',itemPrice:0,quantity:1}])}>+ Extra item</button>
                    <div className="mb-2 grid grid-cols-2 gap-2">
                        <label className={label}>Delivery fee ₹<input className={input} type="number" inputMode="decimal" placeholder="0" value={fee} onChange={e=>setFee(e.target.value)}/></label>
                        <label className={label}>Discount ₹<input className={input} type="number" inputMode="decimal" placeholder="0" value={discount} onChange={e=>setDiscount(e.target.value)}/></label>
                    </div>
                    <label className={label}>Notes<input className={input} value={notes} maxLength={300} onChange={e=>setNotes(e.target.value)}/></label>
                </details>
            </fieldset>}
            </div>
            <footer className="border-t bg-white p-3" style={{paddingBottom:'max(12px,env(safe-area-inset-bottom))'}}>
                {error && <p role="alert" className="mb-2 text-sm font-semibold text-red-700">{error}</p>}
                <button disabled={busy||!menu} onClick={submit} className="flex min-h-12 w-full items-center justify-between rounded-xl bg-orange-700 px-4 text-base font-bold text-white disabled:opacity-60">
                    <span>{busy?'Saving…':'Add order'}</span><span>{upi?'Paid':'COD'} · {currency(total/100)}</span>
                </button>
            </footer>
        </div>
    </dialog>;
}
