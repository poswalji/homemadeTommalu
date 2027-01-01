"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { mealRoutes, RouteFilter } from '@/components/MealRoutes';
import { useRouter } from "next/navigation";
import { RiderProfileButton } from "@/components/rider-profile";
import {Bike, RefreshCw, MapPin, Phone, Package, Utensils, X, AlertTriangle, LogOut, Receipt, Navigation} from "lucide-react";

// API Base URL
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

type OrderItem = {
  itemName: string;
  quantity: number;
};

type Order = {
  id: string;
  orderNumber?: string;
  quantity?: number;
  planName?: string;
  rotiPreference?: string;
  paymentStatus?: string;
  deliveryType?: 'daily' | 'tiffin';
  customerName: string;
  phone: string;
  address: {
    landmark?: string;
    street: string;
    city: string;
    pincode: string;
    label?: string;
    locationLink?: string;
  };
  items: OrderItem[];
  timeSlot: string;
  paymentMethod: string;
  status: string;
  area?: string;
  createdAt: string;
  deliveredAt?: string;
  specialInstructions?: string;
  source?: string;
  isSubscription?: boolean;
  collectionAmount?: number;
  cashHandedOver?: boolean;
  finalPrice?: number;
  failureReason?: string;
  stopNumber?: number;
  stopLabel?: string;
  routePriority?: string;
  deliverySequence?: number;
};

type RiderProfile = {
  id?: string;
  name?: string;
  phone?: string;
  isActive?: boolean;
};

const tiffin = (o: Order) => o.deliveryType === "tiffin" || !!o.isSubscription;
const cod = (o: Order) => !tiffin(o) && o.paymentMethod === "cash_on_delivery";
const amountOf = (o: Order) => Number(o.collectionAmount ?? o.finalPrice ?? 0);
const paid = (o: Order) => ["paid","received"].includes(o.paymentStatus || "");
const verify = (o: Order) => !tiffin(o) && (
  ["failed","refunded"].includes(o.paymentStatus || "") ||
  (!cod(o) && !paid(o) && (o.finalPrice ?? 1)>0) ||
  (cod(o) && (o.finalPrice == null && o.collectionAmount == null || !Number.isFinite(amountOf(o)) || amountOf(o)<0)));
const due = (o: Order) => cod(o) && !paid(o) && !verify(o) && !o.cashHandedOver ? amountOf(o) : 0;
const addressText = (o:Order) => [o.address?.street, o.address?.landmark || (/^landmark:/i.test(o.address?.locationLink || '') ? o.address?.locationLink : ''),o.address?.city,o.address?.pincode].filter(Boolean).join(', ');
const money = (n:number) => '₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2});

export default function DeliveryDashboard() {
  const router = useRouter();
  const [groupedOrders, setGroupedOrders] = useState<Record<string, Order[]>>({});
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [kind,setKind]=useState<"all"|"tiffin"|"daily">("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  
  // Navigation & Filter state
  const [statusTab, setStatusTab] = useState<"active" | "delivered" | "failed">("active");
  const [slotFilter, setSlotFilter] = useState<"All" | "lunch" | "dinner">("All");
  const [showHisaabModal, setShowHisaabModal] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Failure modal state
  const [failureModalOrder, setFailureModalOrder] = useState<Order | null>(null);
  const [failureReason, setFailureReason] = useState("");
  const [customReason, setCustomReason] = useState("");

  const fetchId = useRef(0);
  const updating = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;

    const token = localStorage.getItem("deliveryToken");
    if (!token) {
      router.replace("/delivery/login");
      return;
    }

    try {
      const storedUser = localStorage.getItem("deliveryUser");
      if (storedUser) {
        setRider(JSON.parse(storedUser));
      }
    } catch (e) {
      // ignore
    }

    setIsChecking(false);
    const onSession=(event:StorageEvent)=>{
      if((event.key==="deliveryToken" || event.key===null) && localStorage.getItem("deliveryToken")!==token){
        ++fetchId.current;
        setGroupedOrders({});
        router.replace("/delivery/login");
      }
    };
    window.addEventListener("storage",onSession);
    fetchOrders(token);
    const refresh = () => {
      if (!document.hidden && !updating.current && localStorage.getItem("deliveryToken") === token)
        void fetchOrders(token,true);
    };
    const timer = window.setInterval(refresh,30000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{ window.removeEventListener("storage",onSession); ++fetchId.current; clearInterval(timer); document.removeEventListener("visibilitychange",refresh); };
  }, [router]);

  async function fetchOrders(token: string, isRefresh = false) {
    const id=++fetchId.current;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),20000);
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      const res = await fetch(`${API_BASE_URL}/orders/delivery`, {
        cache:"no-store",signal:controller.signal,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json().catch(()=>null);

      if (id!==fetchId.current || token!==localStorage.getItem("deliveryToken")) return;
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          localStorage.removeItem("deliveryToken");
          localStorage.removeItem("deliveryUser");
          router.replace("/delivery/login");
          return;
        }
        throw new Error(data?.error?.message || data?.message || "Failed to fetch orders");
      }

      if(!data?.data)throw Error("Invalid response. Refresh to retry.");
      setGroupedOrders(data.data);

      if (data.rider) {
        setRider(data.rider);
        localStorage.setItem("deliveryUser", JSON.stringify(data.rider));
      }

    } catch (err: any) {
      if (id===fetchId.current) setError(err.message || "Could not load delivery orders");
    } finally {
      clearTimeout(timeout);
      if (id===fetchId.current) { setLoading(false); setRefreshing(false); }
    }
  }

  const handleRefresh = () => {
    const token = localStorage.getItem("deliveryToken");
    if (token && !updating.current) fetchOrders(token, true);
  };

  const handleLogout = () => {
    if (confirm("Are you sure you want to log out of the Rider App?")) {
      localStorage.removeItem("deliveryToken");
      localStorage.removeItem("deliveryUser");
      router.replace("/delivery/login?logout=true");
    }
  };

  // Status transitions
  const updateDeliveryStatus = async (orderId: string, targetStatus: string, reason?: string) => {
    const token = localStorage.getItem("deliveryToken");
    if (!token) {
      router.replace("/delivery/login");
      return;
    }

    if (updating.current) return;
    try {
      updating.current=true;
      ++fetchId.current;
      setRefreshing(false);
      setActionLoadingId(orderId);
      const res = await fetch(`${API_BASE_URL}/orders/delivery/${orderId}/status`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: targetStatus,
          failureReason: reason,
        }),
      });

      const data = await res.json().catch(()=>null);

      if (!res.ok) {
        throw new Error(data?.error?.message || data?.message || "Failed to update status");
      }

      setStatusMessage(`Status updated successfully!`);
      setTimeout(() => setStatusMessage(""), 3500);

      // Close modal if open
      setFailureModalOrder(null);
      setFailureReason("");
      setCustomReason("");

      // Refresh list
      await fetchOrders(token, true);
    } catch (err: any) {
      if (localStorage.getItem("deliveryToken")===token) await fetchOrders(token,true);
      alert(err.message || "Check current status before retrying.");
    } finally {
      updating.current=false;
      setActionLoadingId(null);
    }
  };

  const handleMarkDelivered = (order: Order) => {
    if (verify(order)) return;
    const amount = due(order);
    const name = order.customerName || "Customer";
    const payment = amount > 0 ? "Confirm you collected "+money(amount)+" from "+name+" before handing over the food." : "No cash to collect. Confirm handover to "+name+".";
    if (!window.confirm([tiffin(order) ? "Tiffin" : "Thali",order.orderNumber || order.id.slice(-6),order.timeSlot].join(" · ")+"\n"+payment)) return;
    updateDeliveryStatus(order.id, "Delivered");
  };

  const handleStartDelivery = (orderId: string) => {
    updateDeliveryStatus(orderId, "out_for_delivery");
  };

  const submitFailure = () => {
    if (!failureModalOrder) return;
    const finalReason = failureReason === "Other" ? customReason : failureReason;
    if (!finalReason.trim()) {
      alert("Please select or enter the issue reason");
      return;
    }
    updateDeliveryStatus(failureModalOrder.id, "failed", finalReason.trim());
  };

  // Flattened order list for calculations
  const allOrders = useMemo(() => {
    return Object.values(groupedOrders).flat();
  }, [groupedOrders]);

  const codDeliveredOrders = allOrders.filter(o => cod(o) && !o.cashHandedOver && amountOf(o)>0 && o.status?.toLowerCase()==="delivered");
  const calculatedFinancials = {
    cashCollected:codDeliveredOrders.reduce((sum,o)=>sum+amountOf(o),0),
    cashPending:allOrders.filter(o=>matchesStatus(o,"active")).reduce((sum,o)=>sum+due(o),0)
  };

  function isIssue(status:string){return ["failed","cancelled","rejected","payment_failed","refund_initiated","refund_completed"].includes(status);}
  const matchesSlot = (order: Order) =>
    (slotFilter === "All" || order.timeSlot?.toLowerCase() === slotFilter) &&
    (kind === "all" || (kind === "tiffin") === tiffin(order));
  function matchesStatus(order: Order, tab: typeof statusTab) {
    const status = (order.status || "").toLowerCase();
    if (tab === "failed") return isIssue(status);
    if (tab === "delivered") return status === "delivered";
    return ["scheduled","picked_up","pending","confirmed","outfordelivery","out_for_delivery",
      "assigned","accepted","preparing","ready"].includes(status);
  }
  const slotOrders = allOrders.filter(matchesSlot);
  const activeOrdersCount = slotOrders.filter(o => matchesStatus(o, "active")).length;
  const deliveredOrdersCount = slotOrders.filter(o => matchesStatus(o, "delivered")).length;
  const failedOrdersCount = slotOrders.filter(o => matchesStatus(o, "failed")).length;
  const shiftDelivered = allOrders.filter(o => matchesStatus(o, "delivered")).length;
  const [routeName,setRouteName] = useState('');
  const routes = mealRoutes(allOrders.filter(o=>matchesSlot(o) && matchesStatus(o,statusTab)));
  const currentRoute = routes.some(r=>r.name===routeName) ? routeName : '';
  const visibleAreas = routes.filter(r=>!currentRoute || r.name===currentRoute);
  const emptyTitle = statusTab === "failed" ? "No delivery issues"
    : statusTab === "delivered" ? "No completed deliveries"
    : allOrders.length ? "No active deliveries" : "No Deliveries Assigned";
  const scope = slotFilter === "All" ? "this shift" : slotFilter;


  const getGoogleMapsUrl = (o:Order) => {
    const link=o.address?.locationLink || "";
    if(/^https:\/\/(?:maps\.app\.goo\.gl|goo\.gl|(?:www\.|maps\.)?google\.(?:com|co\.in))\//i.test(link))return link;
    return addressText(o) ? "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(addressText(o)) : "";
  };

  const getGoogleMapsRouteUrl = (areaOrders: Order[]) => {
    const pendingOrders = areaOrders.filter(
      (o) => ["pending","scheduled","confirmed","assigned","accepted","preparing","ready","outfordelivery","out_for_delivery","picked_up"].includes(o.status.toLowerCase())
    );
    if (pendingOrders.length === 0) return "#";

    const destination = encodeURIComponent(addressText(pendingOrders[pendingOrders.length-1]));
    let url = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;

    if (pendingOrders.length > 1) {
      const waypoints = pendingOrders
        .slice(0, -1)
        .map(addressText)
        .join("|");
      url += `&waypoints=${encodeURIComponent(waypoints)}`;
    }

    return url;
  };

  if (isChecking || (loading && !refreshing && allOrders.length === 0)) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white px-4">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mb-4"></div>
        <p className="text-sm font-semibold text-slate-300">Loading your delivery shift...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f5f1] text-stone-900 pb-20">
      <header className="bg-white border-b sticky top-0 z-30">
        <div className="max-w-2xl mx-auto px-4 py-3 flex gap-2 items-center">
          <span className="p-2.5 bg-orange-600 text-white rounded-xl"><Bike size={21}/></span>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-orange-700">Tommalu Partner</p>
            <h1 className="font-bold truncate">{rider?.name || "My shift"}</h1>
          </div>
          <RiderProfileButton base={API_BASE_URL} />
          <button aria-label="Refresh deliveries" className="rounded-xl p-3 bg-stone-100" onClick={handleRefresh} disabled={refreshing||!!actionLoadingId}><RefreshCw className={refreshing?"animate-spin":""} size={18}/></button>
          <button aria-label="Logout" onClick={handleLogout} className="p-3"><LogOut size={18}/></button>
        </div>
      </header>
      <main className="max-w-2xl mx-auto px-3 pt-4 space-y-4">
        {statusMessage&&<p role="status" className="text-emerald-800 font-semibold">{statusMessage}</p>}
        {error&&<p role="alert" className="text-red-800 font-semibold">{error} · Refresh to retry</p>}
        <section className="bg-[#202721] text-white rounded-2xl px-4 py-3">
          <div className="flex justify-between items-center gap-2 text-sm">
            <h2 className="font-bold">Today · {shiftDelivered}/{allOrders.length} delivered</h2>
            <button onClick={()=>setShowHisaabModal(true)} className="text-orange-200 py-2 text-sm underline underline-offset-4">Cash details</button>
          </div>
          <div className="grid grid-cols-2 border-t border-white/20 mt-1 pt-3 pb-1">
            <div><p className="text-xs text-stone-200">Cash in hand</p><strong className="text-xl">{money(calculatedFinancials.cashCollected)}</strong></div>
            <div className="border-l border-white/20 pl-4"><p className="text-xs text-stone-200">To collect</p><strong className="text-xl text-orange-200">{money(calculatedFinancials.cashPending)}</strong></div>
          </div>
        </section>
        <section aria-label="Filter deliveries" className="space-y-2">
          <div className="flex border-b border-stone-300">
            {([["active","Active",activeOrdersCount],["delivered","Delivered",deliveredOrdersCount],["failed","Issues",failedOrdersCount]] as const).map(([id,label,n])=>
              <button key={id} onClick={()=>setStatusTab(id)} aria-pressed={statusTab===id} className={"flex-1 py-3 text-[13px] font-bold border-b-2 "+(statusTab===id?"text-orange-800 border-orange-600":"text-stone-600 border-transparent")}>{label} {n}</button>)}
          </div>
          <div className="flex gap-1 p-1 bg-stone-200/80 rounded-xl">
            {(["All","lunch","dinner"] as const).map(id=><button key={id} onClick={()=>{setRouteName("");setSlotFilter(id)}} aria-pressed={slotFilter===id} className={"capitalize flex-1 rounded-lg py-2.5 font-semibold text-sm "+(slotFilter===id?"bg-white shadow-sm":"text-stone-600")}>{id==="All"?"All slots":id}</button>)}
          </div>
          <div className="flex gap-2">
            {(["all","tiffin","daily"] as const).map(id=>{
              const n=allOrders.filter(o=>matchesStatus(o,statusTab)&&(slotFilter==="All"||o.timeSlot?.toLowerCase()===slotFilter)&&(id==="all"||tiffin(o)===(id==="tiffin"))).length;
              return <button key={id} onClick={()=>setKind(id)} aria-pressed={kind===id} className={"rounded-xl flex-1 py-3 font-bold text-[13px] border "+(kind!==id?"bg-white border-stone-300":id==="tiffin"?"bg-teal-800 text-white border-teal-800":id==="daily"?"bg-orange-700 text-white border-orange-700":"bg-stone-900 text-white border-stone-900")}>{id==="all"?"All":id==="tiffin"?"Tiffin":"Thali"} {n}</button>
            })}
          </div>
        </section>
        {!visibleAreas.length&&<section className="rounded-2xl bg-white border text-center px-4 py-8">
          <Package className="mx-auto text-orange-700 mb-3"/>
          <h3 className="font-bold text-lg">{error?"Could not load stops":emptyTitle}</h3>
          <p className="text-stone-600 text-sm mt-1">No matching {kind==="all"?"stops":kind==="tiffin"?"tiffins":"thali orders"} for {scope}.</p>
          {kind!=="all"||slotFilter!=="All"?<button className="mt-3 p-3 text-orange-800 font-bold" onClick={()=>{setKind("all");setSlotFilter("All")}}>Clear filters</button>:<button className="mt-3 p-3 text-orange-800 font-bold" onClick={handleRefresh}>Refresh list</button>}
        </section>}
        <RouteFilter names={routes.map(r=>r.name)} value={currentRoute} change={setRouteName}/>
        {visibleAreas.map(({name,rows:orders,stops})=>
          <section key={name} className="space-y-3">
            <div className="rounded-2xl bg-stone-900 p-4 text-white">
              <div className="flex items-center justify-between gap-2">
                <h2 className="min-w-0 break-words font-bold">{name}</h2>
                {statusTab==="active" && stops.every(([o])=>o.address?.street) &&
                <a className="flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-3 text-sm font-bold text-stone-900"
                  href={getGoogleMapsRouteUrl(stops.slice(0,4).map(([o])=>o))} target="_blank" rel="noopener noreferrer"><Navigation size={15}/>{stops.length>4?'Next 4':'Route'}</a>}
              </div>
              <p className="mt-2 text-sm">{stops.length} {stops.length===1?'stop':'stops'} · {orders.filter(tiffin).length} tiffin · {orders.filter(o=>!tiffin(o)).length} thali orders</p>
              {statusTab==='active' && <p className="mt-1 text-sm text-orange-200">Collect {money(orders.reduce((sum,o)=>sum+due(o),0))}</p>}
            </div>
            {stops.map((group,index)=><div key={group[0].id} className="space-y-2">
              <p className="text-sm font-bold text-stone-800">
                {statusTab==='active' && index===0 && <span className="mr-2 rounded-full bg-orange-700 px-3 py-1 text-xs text-white">Next</span>}
                Stop {group[0].stopNumber} {group.length>1 && ' · '+group.length+' deliveries here'}
              </p>
              {group.map(o=>{
              const sub=tiffin(o), cash=due(o), map=getGoogleMapsUrl(o);
              const started=["picked_up","outfordelivery","out_for_delivery"].includes(o.status.toLowerCase());
              const phone=(o.phone||"").replace(/[^+0-9]/g,"");
              const ref=o.orderNumber || "#"+o.id.slice(-6).toUpperCase();
              const slot=o.timeSlot==="dinner"?"Dinner":o.timeSlot==="lunch"?"Lunch":"Any time";
              const busy=!!actionLoadingId||!!error;
              return <article key={o.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm break-words">
                <div className={"flex justify-between items-center gap-2 px-4 py-3 text-sm font-bold "+(sub?"bg-teal-100 text-teal-950":"bg-orange-100 text-orange-950")}>
                  <span className="flex items-center gap-2">{sub?<Package size={18}/>:<Utensils size={18}/>}{sub?"Tiffin plan":"Thali order"} · {slot}</span>

                </div>
                <div className="p-4 space-y-3">
                  <div>
                    <p className="text-xs font-semibold text-stone-500">{ref} · {started?"On the way":o.status.replace(/_/g," ")}</p>
                    <h3 className="font-bold text-xl mt-1">{o.customerName||"Customer"}</h3>
                    <p className="text-sm text-stone-700">{addressText(o)||"Address missing · Contact dispatch"}</p>
                  </div>
                  <div className="border-y border-stone-100 py-3 space-y-1">
                    {sub?<><p className="font-bold">{o.quantity||o.items?.[0]?.quantity||1} × Tiffin</p>
                      <p className="text-sm text-stone-700">{o.planName||"Subscription"}{o.rotiPreference&&o.rotiPreference!=="Standard"?" · "+o.rotiPreference:""}</p>
                      {o.items?.filter(it=>it.itemName&&!it.itemName.endsWith("("+slot.toUpperCase()+")")).map((it,i)=><p key={i} className="text-sm">{it.quantity||1} × {it.itemName}</p>)}</>:
                      o.items?.length?o.items.map((it,i)=><p className="font-bold" key={i}>{it.quantity||1} × {it.itemName||"Thali"}</p>):<p>Check items with dispatch</p>}
                    {o.specialInstructions&&<p className="text-sm text-amber-900 bg-amber-50 p-2 rounded-lg">Note · {o.specialInstructions}</p>}
                  </div>
                  {statusTab==="failed"?<p className="text-rose-800">{o.failureReason||"Contact dispatch for details"}</p>:
                  <p className={"font-bold rounded-xl p-3 "+(statusTab==="active"&&verify(o)?"bg-red-50 text-red-800":statusTab==="active"&&cash>0?"bg-amber-100 text-amber-950":"bg-emerald-50 text-emerald-900")}>
                    {statusTab==="delivered"&&cod(o)&&amountOf(o)>0?money(amountOf(o))+(o.cashHandedOver?" · Handed over":" · Cash in hand"):
                    sub?"₹0 · No cash for tiffin":verify(o)?"Check payment with admin":cash>0?"Collect "+money(cash)+" cash":paid(o)?"Paid · No cash":"₹0 · No cash"}
                  </p>}
                  <div className="grid grid-cols-2 gap-2 text-sm font-bold">
                    {phone?<a href={"tel:"+phone} className="border rounded-xl flex justify-center items-center gap-2 py-3"><Phone size={16}/>Call</a>:<span className="py-3 text-center text-stone-500">No phone</span>}
                    {map?<a href={map} target="_blank" rel="noopener noreferrer" className="border rounded-xl flex items-center justify-center gap-2 py-3"><MapPin size={16}/>Maps</a>:<span className="py-3 text-center text-stone-500">No location</span>}
                  </div>
                  {statusTab==="active"&&<div className="flex gap-2">
                    <button disabled={busy||(started&&verify(o))} onClick={()=>started?handleMarkDelivered(o):handleStartDelivery(o.id)} className={"flex-1 py-3 rounded-xl text-white text-sm font-bold disabled:opacity-50 "+(started?"bg-emerald-800":"bg-orange-700")}>
                      {actionLoadingId===o.id?"Saving…":!started?"Pick up & start":verify(o)?"Check payment":cash>0?"Confirm "+money(cash)+" & deliver":"Mark delivered"}
                    </button>
                    <button disabled={busy} onClick={()=>{setFailureReason("");setCustomReason("");setFailureModalOrder(o)}} className="px-3 text-rose-800 bg-rose-50 rounded-xl text-sm font-bold">Issue</button>
                  </div>}
                </div>
              </article>
            })}
            </div>)}
          </section>)}
      </main>
      {/* 5. CASH HANDOVER / SHIFT BREAKDOWN MODAL */}
      {showHisaabModal && (
        <div className="text-slate-100 fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="bg-slate-950 border border-slate-800 w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                  End of Shift Settlement
                </span>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <Receipt size={18} className="text-emerald-400" />
                  <span>Cash handover</span>
                </h3>
              </div>
              <button
                aria-label="Close cash breakdown"
                onClick={() => setShowHisaabModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Total Highlight */}
            <div className="p-5 bg-gradient-to-r from-emerald-950 to-slate-900 border-b border-slate-800">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-400 uppercase tracking-wide block">
                    Total Cash in Hand to Deposit:
                  </span>
                  <div className="text-3xl font-black text-white mt-0.5">
                    ₹{calculatedFinancials.cashCollected.toLocaleString("en-IN")}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">Total Orders:</span>
                  <span className="text-base font-bold text-slate-200">
                    {codDeliveredOrders.length} COD Paid
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-emerald-300/80 mt-2">
                Hand over this exact amount to the Tommalu dispatch manager or cashier.
              </p>
            </div>

            {/* Orders List */}
            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              {codDeliveredOrders.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs">
                  No COD cash left to hand over.
                </div>
              ) : (
                codDeliveredOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 break-all">
                        <span className="font-mono text-xs font-bold text-slate-300">
                          {ord.orderNumber || `#${ord.id.slice(-6).toUpperCase()}`}
                        </span>
                        <span className="text-xs font-bold text-white">
                          {ord.customerName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate max-w-[45vw]">
                        {ord.address?.street}, {ord.address?.city}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-black text-emerald-400">
                        ₹{ord.collectionAmount ?? ord.finalPrice ?? 0}
                      </span>
                      <span className="text-[10px] text-slate-500 block">COD Paid</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-950">
              <button
                onClick={() => setShowHisaabModal(false)}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. REPORT DELIVERY ISSUE MODAL */}
      {failureModalOrder && (
        <div className="text-slate-100 fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
          <div className="max-h-[90dvh] overflow-y-auto bg-slate-950 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-rose-400">
                <AlertTriangle size={20} />
                <h3 className="text-base font-bold text-white">Report Delivery Issue</h3>
              </div>
              <button
                onClick={() => setFailureModalOrder(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Order: <span className="text-white font-bold">{failureModalOrder.orderNumber}</span> (
              {failureModalOrder.customerName})
            </p>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300 block">Select Reason:</label>
              {[
                "Customer not reachable / Phone switched off",
                "Incorrect / Incomplete delivery address",
                "Customer refused to accept / Cancelled at door",
                "Door locked / Nobody at premises",
                "Severe weather / Road blocked",
                "Other",
              ].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setFailureReason(r)}
                  className={`w-full text-left p-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    failureReason === r
                      ? "bg-rose-500/20 text-rose-300 border-rose-500/50"
                      : "bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800"
                  }`}
                >
                  {r}
                </button>
              ))}

              {failureReason === "Other" && (
                <textarea
                  rows={2}
                  className="w-full p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500 mt-2"
                  placeholder="Type specific issue reason..."
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                />
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFailureModalOrder(null)}
                className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitFailure}
                disabled={!!actionLoadingId || !failureReason || (failureReason === "Other" && !customReason.trim())}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/30 transition-colors disabled:opacity-50 cursor-pointer"
              >
                Submit Issue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
