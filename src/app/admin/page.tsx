'use client';
import { orderReference } from "@/lib/order-reference";

import { useState, useMemo } from 'react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  useHomemadeFoodDashboard,
  useAdminHomemadeFoodOrders,
  useUpdateHomemadeFoodOrderStatus,
  useAdminSubscriptionPlans,
} from '@/hooks/api';
import { subscriptionApi } from '@/services/api/subscription.api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  Users,
  X,
  Check,
  Bike,
  Sun,
  Moon,
  MapPin,
  Phone,
  ArrowRight,
  Search,
  RefreshCw,
  Plus,
  ChefHat,
  CreditCard,
  Layers,
  Clock,
} from 'lucide-react';
import { AddManualSubscriptionModal } from '@/components/admin/subscription/AddManualSubscriptionModal';
import { DiscountBreakdown, rupees } from '@/components/admin/DiscountBreakdown';
import { AddManualOrderModal } from '@/components/admin/orders/AddManualOrderModal';
import Link from 'next/link';
import { toast } from 'sonner';
import { format } from 'date-fns';

const stage = (status: string) => {
  const key = String(status || '')
    .toLowerCase()
    .replace(/[\s_-]/g, '');
  return key === 'new' ? 'pending' : key === 'accepted' ? 'confirmed' : key;
};
const steps: Partial<Record<string, [string, string, string]>> = {
  pending: ['Pending', 'Confirmed', 'Accept order'],
  confirmed: ['Accepted', 'preparing', 'Start cooking'],
  preparing: ['In kitchen', 'ready', 'Mark ready'],
  ready: ['Ready', 'OutForDelivery', 'Dispatch'],
  outfordelivery: ['Out for delivery', 'Delivered', 'Mark delivered'],
};

export default function AdminDashboard() {
  const queryClient = useQueryClient();

  // 1. Dashboard summary stats
  const {
    data: dashboardData,
    isError: statsError,
    isLoading: dashboardLoading,
    refetch: refetchDashboard,
  } = useHomemadeFoodDashboard();

  // 2. Orders data
  const {
    data: ordersData,
    isError: ordersError,
    isLoading: ordersLoading,
    refetch: refetchOrders,
  } = useAdminHomemadeFoodOrders({
    limit: 100,
  });

  // 3. Subscription plans
  const {
    data: plansData,
    isError: plansError,
    refetch: refetchPlans,
    isLoading: plansLoading,
  } = useAdminSubscriptionPlans();

  // 4. Active subscriptions & requests
  const {
    data: activeSubsData,
    isError: subsError,
    isLoading: activeSubsLoading,
    refetch: refetchSubs,
  } = useQuery({
    queryKey: ['admin-active-subscriptions'],
    queryFn: () => subscriptionApi.getAllActiveSubscriptions('active'),
  });

  const {
    data: subRequestsData,
    isError: requestsError,
    isLoading: requestsLoading,
    refetch: refetchRequests,
  } = useQuery({
    queryKey: ['admin-sub-requests'],
    queryFn: () => subscriptionApi.getAllRequests('pending'),
  });

  // Status update mutations
  const updateOrderStatus = useUpdateHomemadeFoodOrderStatus();

  const approveRequestMutation = useMutation({
    mutationFn: (id: string) => subscriptionApi.approveRequest(id),
    onSuccess: () => {
      toast.success('Subscription approved & activated!');
      queryClient.invalidateQueries({ queryKey: ['admin-sub-requests'] });
      queryClient.invalidateQueries({ queryKey: ['admin-active-subscriptions'] });
      refetchRequests();
      refetchSubs();
    },
    onError: () => toast.error('Failed to approve subscription'),
  });

  const rejectRequestMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => subscriptionApi.rejectRequest(id, reason),
    onSuccess: () => {
      toast.success('Subscription request rejected');
      queryClient.invalidateQueries({ queryKey: ['admin-sub-requests'] });
      refetchRequests();
    },
    onError: () => toast.error('Failed to reject subscription'),
  });

  // Orders filtering states
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderSlotFilter, setOrderSlotFilter] = useState('all');
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isManualOrderModalOpen, setIsManualOrderModalOpen] = useState(false);

  // Extract orders list safely
  const rawOrders = useMemo(() => {
    return ordersData?.data || [];
  }, [ordersData]);

  // Active subscriptions list safely
  const activeSubscriptions = useMemo(() => {
    const subs = activeSubsData?.data;
    return Array.isArray(subs) ? subs : [];
  }, [activeSubsData]);

  // Subscription requests list safely
  const subscriptionRequests = useMemo(() => {
    const reqs = subRequestsData?.data;
    return Array.isArray(reqs) ? reqs : [];
  }, [subRequestsData]);

  // Plan models
  const subscriptionPlans = useMemo(() => {
    return plansData?.data || [];
  }, [plansData]);

  // Quick status updater for orders
  const handleQuickStatusChange = (orderId: string, newStatus: string) => {
    updateOrderStatus.mutate(
      {
        id: orderId,
        data: { status: newStatus as any, adminNotes: `Status changed to ${newStatus} from dashboard` },
      },
      {
        onSuccess: () => {
          toast.success(`Order marked as ${newStatus.replace(/_/g, ' ')}`);
          refetchOrders();
          refetchDashboard();
        },
        onError: () => toast.error('Failed to update order status'),
      },
    );
  };

  const [visible, setVisible] = useState(15);
  const [tab, setTab] = useState('orders');
  const [refreshing, setRefreshing] = useState(false);
  const stats = dashboardData?.data?.stats;
  const delivery = dashboardData?.data?.unifiedDelivery;
  const day = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
  const meals = [
    { name: 'Lunch', time: '11:30 AM – 2 PM', icon: Sun, plates: stats?.lunchCount, orders: stats?.lunchOrders },
    { name: 'Dinner', time: '7:30 – 10 PM', icon: Moon, plates: stats?.dinnerCount, orders: stats?.dinnerOrders },
  ];
  const plates =
    stats?.lunchCount != null && stats?.dinnerCount != null
      ? Number(stats.lunchCount) + Number(stats.dinnerCount)
      : null;
  const clear = () => {
    setOrderSearch('');
    setOrderStatusFilter('all');
    setOrderSlotFilter('all');
    setVisible(15);
  };
  const refresh = async () => {
    setRefreshing(true);
    try {
      const results = await Promise.all([
        refetchOrders(),
        refetchDashboard(),
        refetchSubs(),
        refetchRequests(),
        refetchPlans(),
      ]);
      if (results.some((r) => r.isError)) toast.error('Some numbers could not be refreshed');
      else toast.success('Dashboard updated');
    } finally {
      setRefreshing(false);
    }
  };
  const filteredOrders = rawOrders.filter((o: any) => {
    const q = orderSearch
      .trim()
      .replace(/^(?:order\s*)?#\s*/i, '')
      .toLowerCase();
    const terms = [
      o.id,
      o._id,
      o.orderNumber,
      o.customer?.name,
      o.customerName,
      o.name,
      o.customer?.phone,
      o.mobileNumber,
      o.phone,
      o.deliveryAddress?.area,
      o.deliveryAddress?.street,
      o.area,
      o.promoCode,
    ];
    return (
      terms.join(' ').toLowerCase().includes(q) &&
      (orderStatusFilter === 'all' || stage(o.status) === orderStatusFilter) &&
      (orderSlotFilter === 'all' || String(o.mealType || o.slot || '').toLowerCase() === orderSlotFilter)
    );
  });
  const action =
    'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-50 cursor-pointer';
  const panel = 'rounded-2xl border border-stone-200 bg-white p-3 sm:p-4';
  const failed = [
    statsError && 'Summary',
    ordersError && 'Orders',
    subsError && 'Subscribers',
    requestsError && 'Requests',
    plansError && 'Plans',
  ].filter(Boolean);
  const metric = (value: any) => (dashboardLoading ? '…' : (value ?? '—'));
  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-16 text-sm [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-stone-600">{day} · IST</p>
          <h1 className="text-2xl font-black tracking-tight">Dashboard</h1>
        </div>
        <button
          disabled={refreshing}
          onClick={refresh}
          className={action + ' border border-stone-200 bg-white hover:bg-stone-100'}
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </header>
      {!!failed.length && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">
          Couldn’t update {failed.join(', ')}.{' '}
          <button className="font-bold underline" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <section
          aria-label="Today"
          className="flex flex-col justify-between overflow-hidden rounded-2xl bg-[#24231f] text-white"
        >
          <div className="grid grid-cols-3 gap-2 p-4 sm:p-5">
            {[
              ['Orders', stats?.dailyOrdersCount],
              ['Plates', plates],
              ['Delivered sales', (stats as any)?.deliveredRevenue != null ? rupees((stats as any).deliveredRevenue) : null],
            ].map(([label, val]) => (
              <div key={label}>
                <p className="text-xs font-semibold text-stone-300 sm:text-sm">{label}</p>
                <strong
                  className={
                    'mt-1 block text-xl tracking-tight tabular-nums sm:text-3xl ' +
                    (label === 'Delivered sales' ? 'text-orange-300' : '')
                  }
                >
                  {metric(val)}
                </strong>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 divide-x divide-white/15 border-t border-white/15 bg-white/5">
            {meals.map(({ name, icon: Icon, orders, plates }) => (
              <div key={name} className="px-3 py-3 sm:px-5">
                <strong className="flex items-center gap-2">
                  <Icon size={16} className={name === 'Lunch' ? 'text-amber-300' : 'text-indigo-200'} />
                  {name}
                </strong>
                <p className="mt-1 text-xs text-stone-200 sm:text-sm">
                  {metric(orders)} orders · {metric(plates)} plates
                </p>
              </div>
            ))}
          </div>
        </section>
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => setIsManualOrderModalOpen(true)}
              className={action + ' bg-orange-700 text-white hover:bg-orange-800 max-sm:px-1 max-sm:text-xs'}
            >
              <Plus size={16} />
              Order
            </button>
            <button
              onClick={() => setIsManualModalOpen(true)}
              className={
                action + ' border border-stone-200 bg-white hover:bg-orange-50 max-sm:px-1 max-sm:text-xs'
              }
            >
              <Plus size={16} />
              Subscriber
            </button>
            <Link
              href="/admin/homemade-food"
              className={
                action + ' border border-stone-200 bg-white hover:bg-orange-50 max-sm:px-1 max-sm:text-xs'
              }
            >
              <ChefHat size={16} />
              Menu
            </Link>
          </div>
          <section className="rounded-2xl border border-stone-200 bg-white px-3 sm:px-4">
            <details>
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-bold">
                <span className="flex items-center gap-2">
                  <Bike size={18} />
                  Delivery
                </span>
                <span className="flex items-center gap-2 text-xs text-stone-600">
                  {delivery && (
                    <>
                      {delivery.completedDeliveries}/{delivery.totalDeliveries} done{' '}
                      <span className={delivery.unassignedDeliveries ? 'text-orange-800' : ''}>
                        {delivery.unassignedDeliveries} unassigned
                      </span>
                    </>
                  )}
                  <ChevronDown size={16} />
                </span>
              </summary>
              {delivery ? (
                <dl className="grid grid-cols-2 gap-3 border-t border-stone-100 pt-3 sm:grid-cols-4">
                  {[
                    ['Daily orders', delivery.dailyOrdersCount],
                    ['Tiffins', delivery.tiffinDeliveriesCount],
                    ['Riders assigned', delivery.assignedRiders],
                    ['Unassigned', delivery.unassignedDeliveries],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-stone-600">{label}</dt>
                      <dd className="font-bold">{value ?? '—'}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p>{dashboardLoading ? 'Loading…' : 'Delivery totals unavailable'}</p>
              )}
              <Link className={action + ' text-orange-800'} href="/admin/delivery-boys">
                Manage deliveries <ArrowRight size={16} />
              </Link>
            </details>
            <button
              className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 border-t border-stone-100 text-left font-bold"
              onClick={() => setTab('plans')}
            >
              <span className="flex items-center gap-2">
                <Users size={18} />
                Active plans · {activeSubsLoading ? '…' : subsError ? '—' : activeSubscriptions.length}
              </span>
              <span className="flex items-center gap-2 text-xs text-orange-800">
                {requestsLoading ? '…' : requestsError ? '—' : subscriptionRequests.length} pending{' '}
                <ArrowRight size={16} />
              </span>
            </button>
          </section>
        </div>
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList
          aria-label="Dashboard sections"
          className="grid h-auto w-full grid-cols-3 rounded-xl bg-stone-200/80 p-1"
        >
          {['Orders', 'Plans', 'Kitchen'].map((name) => (
            <TabsTrigger
              key={name}
              value={name.toLowerCase()}
              className="min-h-11 cursor-pointer rounded-lg px-1 text-sm font-bold text-stone-600 data-[state=active]:bg-white data-[state=active]:text-orange-800"
            >
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="orders" className="mt-3 space-y-3">
          <div className="grid gap-2 lg:grid-cols-[1.3fr_1fr]">
            <div className="relative">
              <Search className="absolute left-3 top-3 text-stone-500" size={19} />
              <input
                type="search"
                aria-label="Search recent orders"
                className="h-11 w-full rounded-xl border border-stone-300 bg-white pl-10 pr-3 text-base focus:outline-orange-700"
                placeholder="Name, phone, ID, area or coupon"
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setVisible(15);
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  label: 'Order status',
                  value: orderStatusFilter,
                  set: setOrderStatusFilter,
                  choices: [
                    ['all', 'All statuses'],
                    ['pending', 'Pending / New'],
                    ['confirmed', 'Accepted'],
                    ['preparing', 'In kitchen'],
                    ['ready', 'Ready'],
                    ['outfordelivery', 'Out for delivery'],
                    ['delivered', 'Delivered'],
                    ['cancelled', 'Cancelled'],
                    ['rejected', 'Rejected'],
                  ],
                },
                {
                  label: 'Meal',
                  value: orderSlotFilter,
                  set: setOrderSlotFilter,
                  choices: [
                    ['all', 'All meals'],
                    ['lunch', 'Lunch'],
                    ['dinner', 'Dinner'],
                  ],
                },
              ].map((f) => (
                <select
                  key={f.label}
                  aria-label={f.label}
                  value={f.value}
                  onChange={(e) => {
                    f.set(e.target.value);
                    setVisible(15);
                  }}
                  className="min-h-11 min-w-0 rounded-xl border border-stone-300 bg-white px-2 font-semibold"
                >
                  {f.choices.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
            <span role="status">
              {ordersLoading
                ? 'Loading orders…'
                : ordersError
                  ? 'Orders unavailable'
                  : filteredOrders.length + ' matches · Latest ' + rawOrders.length + ' orders'}
            </span>
            {(orderSearch || orderStatusFilter !== 'all' || orderSlotFilter !== 'all') && (
              <button className="min-h-11 font-bold text-orange-800" onClick={clear}>
                Clear filters
              </button>
            )}
          </div>
          {ordersLoading ? (
            <Skeleton className="h-36 rounded-xl" />
          ) : !ordersError && !filteredOrders.length ? (
            <p className={panel}>No matching orders</p>
          ) : null}
          <div className="grid gap-3 xl:grid-cols-2">
            {filteredOrders.slice(0, visible).map((o: any) => {
              const id = o.id || o._id;
              const phone = o.customer?.phone || o.mobileNumber || o.phone;
              const status = stage(o.status);
              const next = steps[status];
              const payment = o.paymentStatus?.toLowerCase();
              const time = new Date(o.createdAt);
              return (
                <article className={panel + ' space-y-2'} key={id}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                    <span>
                      #{orderReference(o)} ·{' '}
                      {Number.isFinite(time.getTime())
                        ? time.toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone: 'Asia/Kolkata',
                          })
                        : '—'}
                    </span>
                    <span
                      className={
                        'rounded-lg px-2 py-1 font-bold ' +
                        (status === 'delivered'
                          ? 'bg-green-50 text-green-800'
                          : next
                            ? 'bg-orange-50 text-orange-800'
                            : 'bg-stone-100')
                      }
                    >
                      {next?.[0] || o.status}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold">
                        {o.customer?.name || o.customerName || o.name || 'Customer'}
                      </h2>
                      {phone && (
                        <a
                          className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-orange-800"
                          href={'tel:' + phone}
                        >
                          <Phone size={14} />
                          {phone}
                        </a>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <strong className="text-lg">
                        {rupees(o.total ?? o.finalAmount ?? o.amount ?? o.totalAmount)}
                      </strong>
                      <p
                        className={
                          'text-xs font-semibold capitalize ' +
                          (['paid', 'received'].includes(payment) ? 'text-green-800' : 'text-stone-600')
                        }
                      >
                        {o.paymentStatus || 'Unknown'}
                      </p>
                    </div>
                  </div>
                  <p className="flex items-start gap-1.5 text-stone-600">
                    <MapPin size={16} className="mt-0.5 shrink-0" />
                    {[o.deliveryAddress?.street, o.deliveryAddress?.area || o.area].filter(Boolean).join(', ') ||
                      'Address unavailable'}
                  </p>
                  <p className="rounded-lg bg-stone-50 p-2 font-medium">
                    <strong className="capitalize">
                      {o.mealType || o.slot || 'Meal'}
                      {o.isSubscription ? ' · Plan' : ''}
                    </strong>{' '}
                    ·{' '}
                    {o.items
                      ?.map((it: any) =>
                        typeof it === 'string'
                          ? it
                          : (it.quantity || 1) + ' × ' + (it.name || it.itemName || 'Thali'),
                      )
                      .join(', ') || (o.plates || o.quantity || 1) + ' × ' + (o.foodName || 'Thali')}
                  </p>
                  {o.specialInstructions && <p className="text-amber-900">Note · {o.specialInstructions}</p>}
                  <DiscountBreakdown order={o} compact />
                  {next && (
                    <button
                      className={action + ' w-full bg-stone-900 text-white hover:bg-orange-800 sm:w-auto'}
                      disabled={!id || updateOrderStatus.isPending}
                      onClick={() => handleQuickStatusChange(id, next[1])}
                    >
                      {next[2]} <ArrowRight size={15} />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {visible < filteredOrders.length && (
              <button className={action + ' border bg-white'} onClick={() => setVisible((n) => n + 15)}>
                Show more
              </button>
            )}
            <Link href="/admin/orders" className={action + ' text-orange-800'}>
              All orders <ArrowRight size={16} />
            </Link>
          </div>
        </TabsContent>
        <TabsContent value="plans" className="space-y-6 mt-0">
          {/* Pending Subscription Requests (if any) */}
          {subscriptionRequests.length > 0 && (
            <Card className="border-amber-200 bg-amber-50/40 shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold text-amber-950 flex flex-wrap items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600" />
                  Pending Subscription Requests ({subscriptionRequests.length})
                </CardTitle>
                <CardDescription className="text-xs text-amber-800">
                  Review customer subscription bookings and activate them for meal delivery.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {subscriptionRequests.map((req: any) => (
                  <div
                    key={req._id || req.id}
                    className="p-3 bg-white rounded-xl border border-amber-200 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 shadow-2xs"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-stone-900">
                          {req.customerName || req.name || 'Subscriber'}
                        </span>
                        <span className="text-xs text-stone-600 font-medium">
                          • {req.mobileNumber || req.phone}
                        </span>
                        <Badge className="bg-purple-100 text-purple-800 text-xs font-bold">
                          {req.planName || 'Meal Plan'}
                        </Badge>
                      </div>
                      <p className="text-xs text-stone-500 mt-1">
                        Delivery Area:{' '}
                        <strong>
                          {req.deliveryAddress?.area ||
                            req.area ||
                            req.deliveryAddress?.street ||
                            'Address unavailable'}
                        </strong>
                        {req.startDate && ` • Starts: ${format(new Date(req.startDate), 'MMM dd, yyyy')}`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          rejectRequestMutation.mutate({ id: req._id || req.id, reason: 'Admin rejected' })
                        }
                        disabled={rejectRequestMutation.isPending || approveRequestMutation.isPending}
                        className="text-xs text-rose-600 border-rose-200 hover:bg-rose-50 min-h-11 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 mr-1" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => approveRequestMutation.mutate(req._id || req.id)}
                        disabled={rejectRequestMutation.isPending || approveRequestMutation.isPending}
                        className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold min-h-11 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" /> Approve & Activate
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Active Subscribers List */}
          <Card className="border-stone-200 shadow-2xs">
            <CardHeader className="pb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle className="text-base font-bold text-stone-900 flex flex-wrap items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  Active Subscribers ({activeSubscriptions.length})
                </CardTitle>
                <CardDescription className="text-xs text-stone-500">
                  Showing up to 10 active subscribers.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => setIsManualModalOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add subscriber
                </Button>
                <Link href="/admin/subscriptions" className={action + ' border border-stone-200'}>
                  Manage plans
                </Link>
              </div>
            </CardHeader>

            <CardContent>
              {activeSubsLoading ? (
                <div className="space-y-2 py-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : activeSubscriptions.length === 0 ? (
                <div className="text-center py-10 text-stone-600">
                  <CreditCard className="w-8 h-8 mx-auto mb-2 text-stone-300" />
                  <p className="font-bold text-stone-700">No active subscribers currently</p>
                  <p className="text-xs text-stone-600 mt-0.5">Approved subscriber plans will show up here.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeSubscriptions.slice(0, 10).map((sub: any) => {
                    const address =
                      sub.deliveryAddress?.area || sub.deliveryAddress?.street || 'Address unavailable';
                    return (
                      <div
                        key={sub._id || sub.id}
                        className="p-3.5 rounded-xl border border-stone-200/80 bg-stone-50/50 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 hover:bg-stone-50 transition-colors"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 flex-wrap">
                            <span className="font-bold text-stone-900 text-sm">
                              {sub.customerName || 'Subscriber'}
                            </span>
                            <a
                              href={`tel:${sub.mobileNumber}`}
                              className="text-xs text-stone-600 font-semibold hover:underline flex items-center gap-1"
                            >
                              <Phone className="w-3 h-3 text-stone-600" />
                              {sub.mobileNumber}
                            </a>
                            <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-xs font-bold">
                              {sub.planName || sub.planType || 'Meal Plan'}
                            </Badge>
                            <Badge className="bg-emerald-100 text-emerald-800 text-xs font-bold">Active</Badge>
                          </div>
                          <p className="text-xs text-stone-500 mt-1 flex flex-wrap items-center gap-2">
                            <span>📍 {address}</span>
                            {sub.endDate && (
                              <span>
                                • Valid till: <strong>{format(new Date(sub.endDate), 'MMM dd, yyyy')}</strong>
                              </span>
                            )}
                            {sub.duration && <span>({sub.duration} Days Plan)</span>}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-xs font-bold text-stone-900">
                            ₹{sub.price?.toLocaleString('en-IN') || '0'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Subscription Plan Models Showcase */}
          <Card className="border-stone-200 shadow-2xs">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-bold text-stone-900 flex flex-wrap items-center gap-2">
                <Layers className="w-4 h-4 text-orange-600" />
                Plan catalogue ({subscriptionPlans.length})
              </CardTitle>
              <CardDescription className="text-xs text-stone-500">
                Subscription options and availability.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {plansLoading ? (
                <Skeleton className="h-28 w-full" />
              ) : subscriptionPlans.length === 0 ? (
                <div className="text-center py-6 text-stone-600 text-xs">
                  No plan models configured yet. Create them in{' '}
                  <Link href="/admin/subscriptions" className="text-orange-600 font-bold underline">
                    Plan Models
                  </Link>
                  .
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                  {subscriptionPlans.map((plan: any) => (
                    <div
                      key={plan._id || plan.id}
                      className="p-3.5 rounded-xl border border-stone-200 bg-white hover:border-orange-300 transition-all shadow-2xs flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <h4 className="font-bold text-stone-900 text-sm">{plan.title}</h4>
                          <Badge className="bg-orange-100 text-orange-800 text-xs font-bold capitalize">
                            {plan.planType || 'Thali'}
                          </Badge>
                        </div>
                        <div className="text-lg font-black text-orange-600 mb-1">₹{plan.price}</div>
                        <p className="text-xs text-stone-500 line-clamp-2">
                          {plan.description || plan.features?.join(', ') || 'Pure veg homemade meal subscription.'}
                        </p>
                      </div>
                      <div className="mt-3 pt-2 border-t border-stone-100 flex items-center justify-between text-[11px] text-stone-600">
                        <span>
                          Status:{' '}
                          <strong className={plan.isActive ? 'text-emerald-600' : 'text-stone-600'}>
                            {plan.isActive ? 'Active' : 'Disabled'}
                          </strong>
                        </span>
                        <Link href="/admin/subscriptions" className="text-orange-600 font-bold hover:underline">
                          Edit Plan ›
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="kitchen" className="mt-3 space-y-4">
          <div className="grid gap-3 lg:grid-cols-2">
            {meals.map(({ name, time, icon: Icon, plates, orders }) => {
              const recent = rawOrders.filter(
                (o: any) => String(o.mealType || o.slot || '').toLowerCase() === name.toLowerCase(),
              );
              return (
                <section key={name} className={panel}>
                  <h2 className="flex items-center gap-2 text-lg font-bold">
                    <Icon size={20} />
                    {name}
                  </h2>
                  <p className="mb-3 text-stone-600">{time}</p>
                  <p className="rounded-xl bg-orange-50 p-3 font-bold text-orange-900">
                    {metric(plates)} plates · {metric(orders)} orders today
                  </p>
                  <h3 className="mt-4 font-bold">Status in latest {rawOrders.length} orders</h3>
                  {ordersError || ordersLoading ? (
                    <p>{ordersLoading ? 'Loading…' : 'Orders unavailable'}</p>
                  ) : (
                    Object.entries({ ...steps, delivered: ['Delivered'] }).map(([key, labels]) => (
                      <div key={key} className="flex justify-between border-b border-stone-100 py-2">
                        <span>{labels?.[0]}</span>
                        <strong>{recent.filter((o: any) => stage(o.status) === key).length}</strong>
                      </div>
                    ))
                  )}
                </section>
              );
            })}
          </div>
          <Link href="/admin/homemade-food" className={action + ' bg-orange-700 text-white'}>
            Edit daily menu <ArrowRight size={16} />
          </Link>
        </TabsContent>
      </Tabs>

      <AddManualSubscriptionModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        onSuccess={() => {
          refetchSubs();
          refetchRequests();
          refetchDashboard();
        }}
      />

      <AddManualOrderModal
        isOpen={isManualOrderModalOpen}
        onClose={() => setIsManualOrderModalOpen(false)}
        onSuccess={() => {
          refetchOrders();
          refetchDashboard();
        }}
      />
    </div>
  );
}
