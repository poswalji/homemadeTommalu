'use client';

import {useEffect,useRef,useState} from 'react';
import {X,Minus,Plus} from 'lucide-react';
import api from '@/lib/axios';
import {toast} from 'sonner';

type Props={isOpen:boolean; onClose:()=>void; onSuccess:()=>void};
type Plan={_id:string;planType:string;title:string;duration:number;price:number};
type Config={plans:Plan[];areas:string[];today:string};
const blank={name:'',street:'',landmark:'',area:'',city:'Jaipur',pincode:''};
const base='/subscriptions/manual';
const field='grid min-w-0 gap-1 text-xs font-semibold text-stone-600';
const input='min-h-11 min-w-0 w-full rounded-xl border border-stone-300 bg-white px-2 text-base font-normal text-stone-950';
const pick=(on:boolean)=>'min-h-11 min-w-0 flex-1 rounded-xl border px-1 text-sm font-semibold '+(on?
    'border-orange-500 bg-orange-50 text-orange-900':'border-stone-200 bg-white text-stone-600');
const money=(v:number)=>'₹'+Number(v.toFixed(2)).toLocaleString('en-IN',{maximumFractionDigits:2});
const mobile=(s:string)=>s.replace(/\D/g,'').replace(/^(?:91|0)(?=[6-9]\d{9}$)/,'');
const labelDate=(value:number)=>new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

export function AddManualSubscriptionModal(props:Props){
    return props.isOpen?<Form {...props}/>:null;
}
function Form({onClose,onSuccess}:Props) {
    const dialog=useRef<HTMLDialogElement>(null);
    const saving=useRef(false);
    const last=useRef({serialized:'',id:''});
    const [busy,setBusy]=useState(false);
    const [config,setConfig]=useState<Config>();
    const [retry,setRetry]=useState(0);
    const [error,setError]=useState('');
    const [channel,setChannel]=useState('whatsapp');
    const [phone,setPhone]=useState('');
    const [customer,setCustomer]=useState(blank);
    const [hint,setHint]=useState('');
    const [meal,setMeal]=useState('lunch');
    const [planId,setPlanId]=useState('');
    const [days,setDays]=useState('30');
    const [start,setStart]=useState('');
    const [qty,setQty]=useState(1);
    const [override,setOverride]=useState<string|null>(null);
    const [payment,setPayment]=useState('pending');
    const [received,setReceived]=useState<string|null>(null);
    const [roti,setRoti]=useState('4 Roti (Standard)');
    const [sequence,setSequence]=useState('');
    const [notes,setNotes]=useState('');
    const number=mobile(phone);
    const valid=/^[6-9]\d{9}$/.test(number);
    const plans=config?.plans.filter(p=>p.planType===meal)||[];
    const plan=plans.find(p=>p._id===planId);
    const duration=plan?.duration??Number(days);
    const total=override??(plan?String(Number((plan.price*qty).toFixed(2))):'');
    const price=Number(total);
    const paid=payment==='pending'?0:Number(received??total);
    const end=Date.parse(start)+(duration-1)*86400000;
    const endLabel=Number.isFinite(end)&&duration>0&&duration<=365?labelDate(end):'—';
    const changePlan=(id:string)=>{
        setPlanId(id);setOverride(null);setReceived(null);setPayment('pending');setError('');
    };
    useEffect(()=>{
        const el=dialog.current!;
        const overflow=document.body.style.overflow;
        document.body.style.overflow='hidden';
        el.showModal();el.focus();
        return ()=>{el.close();document.body.style.overflow=overflow;};
    },[]);
    useEffect(()=>{
        let active=true;
        api.get(base+'/options').then(({data})=>{
            if(!active)return;
            const c:Config=data.data;
            setConfig(c);setStart(c.today);
            const initial=c.plans.find(p=>p.planType==='lunch')||c.plans[0];
            setMeal(initial?.planType||'lunch');setPlanId(initial?._id||'');
        }).catch(()=>{if(active)setError('Unable to load plans. Please retry.');});
        return ()=>{active=false;};
    },[retry]);
    useEffect(()=>{
        if(!valid)return;
        let active=true;
        const timer=setTimeout(()=>{
            api.post(base+'/customer',{mobileNumber:number}).then(({data})=>{
                if(!active)return;
                const known=data.data;
                setHint(known.name?'Previous details found · verify address':'New subscriber');
                setCustomer(c=>({...(!c.street?known:c),name:c.name||known.name,area:c.area||known.area}));
            }).catch(()=>{if(active)setHint('Enter customer details manually');});
        },300);
        return ()=>{active=false;clearTimeout(timer);};
    },[number,valid]);
    const save=async()=>{
        if(saving.current||!config)return;
        if(!valid||!customer.name.trim()||!customer.street.trim())return setError('Enter mobile, name and address.');
        if(!start||start<config.today||!Number.isInteger(duration)||duration<1||duration>365)return setError('Check start date and days.');
        if(!(price>0)||paid>price||(payment!=='pending'&&!(paid>0)))return setError('Check total and amount received.');
        saving.current=true;setBusy(true);setError('');
        try {
            const {name,...address}=customer;
            const payload={channel,customerName:name.trim(),mobileNumber:number,
                deliveryAddress:{...address,area:config.areas.includes(address.area)?address.area:''},
                planType:meal,planId:plan?._id,duration,startDate:start,quantity:qty,price,
                agreedPrice:override!==null||!plan,paymentMethod:payment,amountReceived:paid,
                rotiPreference:roti,deliverySequence:Number(sequence),adminNotes:notes};
            const serialized=JSON.stringify(payload);
            if(last.current.serialized!==serialized)last.current={serialized,id:crypto.randomUUID()};
            const {data}=await api.post(base,{...payload,requestId:last.current.id});
            const msg=data.replayed?'Subscription already saved':start>config.today?'Subscription scheduled':'Subscription added';
            if(data.deliveryWarning)toast.warning(msg+' · '+data.deliveryWarning);
            else toast.success(msg+' · '+name);
            onSuccess();onClose();
        }catch(e:any){
            const response=e.response?.data;
            setError(response?.error?.message||response?.message||'Could not confirm. Retry here to check the same subscription.');
        }finally{saving.current=false;setBusy(false);}
    };
    return <dialog ref={dialog} aria-label="Add subscription" onCancel={e=>{e.preventDefault();if(!saving.current)onClose();}}
        className="fixed inset-0 m-auto w-full overflow-hidden rounded-2xl bg-white p-0 text-stone-900 shadow-xl backdrop:bg-black/50"
        style={{height:'min(100dvh,860px)',maxHeight:'100dvh',maxWidth:'min(100vw,32rem)'}}>
        <div className="flex h-full flex-col">
            <header className="flex items-center justify-between border-b px-4 py-2">
                <h2 className="text-lg font-bold">Add subscription</h2>
                <button disabled={busy} aria-label="Close" onClick={onClose} className="grid h-11 w-11 place-items-center"><X size={20}/></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {!config?<div className="p-5">{error?<button onClick={()=>{setError('');setRetry(v=>v+1);}}>Reload plans</button>:'Loading plans…'}</div>:
            <fieldset disabled={busy} className="grid min-w-0 gap-3 p-4">
                <div className="flex gap-1">{['WhatsApp','Call','Offline'].map(c=>
                    <button key={c} className={pick(c.toLowerCase()===channel)} aria-pressed={c.toLowerCase()===channel}
                        onClick={()=>setChannel(c.toLowerCase())}>{c}</button>)}</div>
                <label className={field}>Mobile number<input className={input} type="tel" maxLength={18} autoComplete="off" placeholder="10-digit mobile"
                    value={phone} onChange={e=>{if(valid&&mobile(e.target.value)!==number)setCustomer(blank);
                        setPhone(e.target.value);setHint('');setError('');}}/></label>
                {hint&&<p role="status" className="text-xs text-stone-600">{hint}</p>}
                <div className="grid grid-cols-2 gap-2">
                    <label className={field}>Name<input className={input} maxLength={90} autoComplete="off" value={customer.name}
                        onChange={e=>setCustomer({...customer,name:e.target.value})}/></label>
                    <label className={field}>Area<select className={input} value={config.areas.includes(customer.area)?customer.area:''}
                        onChange={e=>setCustomer({...customer,area:e.target.value})}>
                        <option value="">Auto-detect</option>{config.areas.map(a=><option key={a}>{a}</option>)}</select></label>
                </div>
                <label className={field}>Delivery address<input className={input} placeholder="House, hostel or gate" maxLength={300} value={customer.street}
                    onChange={e=>setCustomer({...customer,street:e.target.value,landmark:'',city:'Jaipur',pincode:''})}/></label>
                <div className="flex gap-1 border-t pt-3">{['Lunch','Dinner','Both'].map(s=>{
                    const type=s.toLowerCase();
                    return <button key={s} className={pick(meal===type)} aria-pressed={meal===type} onClick={()=>{
                        if(type===meal)return;
                        setMeal(type);changePlan(config.plans.find(p=>p.planType===type&&p.duration===duration)?._id||
                            config.plans.find(p=>p.planType===type)?._id||'');
                    }}>{s}</button>;
                })}</div>
                <label className={field}>Tiffin plan<select className={input} value={planId} onChange={e=>changePlan(e.target.value)}>
                    {plans.map(p=><option value={p._id} key={p._id}>{p.duration} days · {money(p.price)} · {p.title}</option>)}
                    <option value="">Custom plan</option>
                </select></label>
                {!plan&&<label className={field}>Days<input className={input} inputMode="numeric" type="number" min={1} max={365}
                    value={days} onChange={e=>{setDays(e.target.value);changePlan('');}}/></label>}
                <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                    <label className={field}>Start date<input className={input+' appearance-none'} type="date" min={config.today}
                        value={start} onChange={e=>setStart(e.target.value)}/></label>
                    <div className={field}>Qty per meal<div className="flex items-center justify-between">
                        {[-1,0,1].map(n=>n===0?<b key={n} className="text-base">{qty}</b>:
                            <button key={n} disabled={qty+n<1||qty+n>100} className="grid h-11 w-10 place-items-center rounded-xl bg-orange-50 text-orange-900 disabled:opacity-40"
                                aria-label={n>0?'Increase quantity':'Decrease quantity'} onClick={()=>{setQty(qty+n);changePlan(planId);}}>
                                {n>0?<Plus size={16}/>:<Minus size={16}/>}</button>)}
                    </div></div>
                </div>
                <p className="rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-950">Ends <b>{endLabel}</b> · {duration*qty*(meal==='both'?2:1)} meals</p>
                <div className="grid grid-cols-2 gap-2">
                    <label className={field}>Total price ₹<input className={input} type="number" inputMode="decimal" value={total}
                        onChange={e=>{setOverride(e.target.value);setReceived(null);setPayment('pending');}}/></label>
                    <label className={field}>Payment<select className={input} value={payment}
                        onChange={e=>{setPayment(e.target.value);setReceived(null);}}>
                        <option value="pending">Pending</option><option value="whatsapp_upi">UPI</option>
                        <option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option>
                    </select></label>
                </div>
                {payment!=='pending'&&<label className={field}>Amount received ₹<input type="number" inputMode="decimal" className={input}
                    value={received??total} onChange={e=>setReceived(e.target.value)}/></label>}
                <details><summary className="cursor-pointer py-2 text-sm font-semibold">Roti, delivery details & notes</summary>
                    <div className="grid gap-2">
                        <label className={field}>Roti preference<select className={input} value={roti} onChange={e=>setRoti(e.target.value)}>
                            {['4 Roti (Standard)','5 Roti (Extra)','6 Roti','Ghee Roti (4 Pcs)','Plain / No Roti (Rice Extra)'].map(v=><option key={v}>{v}</option>)}
                        </select></label>
                        {(['landmark','city','pincode'] as const).map(k=><label className={field} key={k}>{k==='pincode'?'PIN code':k==='city'?'City':'Landmark'}
                            <input className={input} value={customer[k]} onChange={e=>setCustomer({...customer,[k]:e.target.value})}/></label>)}
                        <label className={field}>Delivery stop number<input className={input} type="number" inputMode="numeric" value={sequence} onChange={e=>setSequence(e.target.value)}/></label>
                        <label className={field}>Admin notes<input className={input} maxLength={400} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
                    </div>
                </details>
            </fieldset>}
            </div>
            <footer className="border-t p-3" style={{paddingBottom:'max(12px,env(safe-area-inset-bottom))'}}>
                {error&&<p role="alert" className="mb-2 text-sm font-semibold text-red-700">{error}</p>}
                <p className="mb-2 flex justify-between text-xs font-semibold"><span>{start&&config&&start>config.today?'Scheduled start':'Starts today'} · {meal==='both'?'Lunch + Dinner':meal}</span>
                    <span>{paid===price&&price>0?'Paid':'Due '+money(price-paid)}</span></p>
                <button disabled={busy||!config} onClick={save} className="flex min-h-12 w-full items-center justify-between rounded-xl bg-orange-700 px-4 font-bold text-white disabled:opacity-60">
                    <span>{busy?'Saving…':'Add subscription'}</span><span>{money(price)}</span>
                </button>
            </footer>
        </div>
    </dialog>;
}
