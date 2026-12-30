'use client';

import { orderReference } from '@/lib/order-reference';
import { getStage, stages } from '../order-stages';
import { useParams } from 'next/navigation';
import { useAdminHomemadeFoodOrder, useUpdateHomemadeFoodOrderStatus } from '@/hooks/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  Package,
  MapPin,
  Calendar,
  XCircle,
  CheckCircle,
  Truck,
  ArrowLeft,
  User,
  ExternalLink,
  Phone,
  Clock,
  Loader2,
  Printer
} from 'lucide-react';
import { DiscountBreakdown, rupees } from '@/components/admin/DiscountBreakdown';
import { apiClient } from '@/lib/axios';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { OrderInvoiceModal } from '@/components/orders/OrderInvoiceModal';

export default function AdminOrderDetailPage() {
  const params = useParams();
  const orderId = params?.id as string;
  const [statusUpdate, setStatusUpdate] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  const { data, isLoading, error, refetch } = useAdminHomemadeFoodOrder(orderId);
  const updateStatus = useUpdateHomemadeFoodOrderStatus();

  const handleStatusUpdate = async () => {
    if (!statusUpdate) {
      toast.error('Please select a status');
      return;
    }

    try {
      await updateStatus.mutateAsync({
        id: orderId,
        data: {
          status: statusUpdate as any,
          adminNotes: adminNotes
        },
      });
      toast.success(`Order status updated successfully`);
      setIsDialogOpen(false);
      refetch();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update order status');
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <Spinner size="lg" />
        <p className="text-gray-500 animate-pulse">Loading order details...</p>
      </div>
    );
  }

  if (error || !data?.data) {
    return (
      <div className="text-center py-16 bg-white rounded-xl shadow-sm border border-red-100">
        <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
        <p className="text-xl font-medium text-gray-900 mb-2">Order not found</p>
        <p className="text-gray-500 mb-6">This order might have been deleted or the ID is invalid.</p>
        <Link href="/admin/orders">
          <Button variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Orders
          </Button>
        </Link>
      </div>
    );
  }

  const order = data.data as any;
  const total = order.total ?? order.finalAmount;
  const riderId = order.assignedTo?._id || order.assignedTo;
  const recordCash = async () => {
    if (!window.confirm('Confirm receipt of ' + rupees(total) + ' in cash for order #' + order.orderNumber + '?')) return;
    try {
      await apiClient.post('/admin/homemade-food/orders/' + orderId + '/cash-handover',
        { source:order.source, riderId, amount:total });
      toast.success('Cash receipt recorded');
    } catch (err:any) {
      toast.error(err.response?.data?.message || 'Could not record cash receipt');
    } finally { await refetch(); }
  };

  const getStatusColor = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'DELIVERED': return 'bg-green-100 text-green-800';
      case 'NEW':
      case 'PENDING': return 'bg-blue-100 text-blue-800';
      case 'ACCEPTED':
      case 'CONFIRMED': return 'bg-indigo-100 text-indigo-800';
      case 'PREPARING': return 'bg-yellow-100 text-yellow-800';
      case 'READY': return 'bg-orange-100 text-orange-800';
      case 'OUT_FOR_DELIVERY':
      case 'OUTFORDELIVERY': return 'bg-purple-100 text-purple-800';
      case 'CANCELLED':
      case 'REJECTED': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'DELIVERED': return <CheckCircle className="w-5 h-5" />;
      case 'OUT_FOR_DELIVERY':
      case 'OUTFORDELIVERY': return <Truck className="w-5 h-5" />;
      case 'REJECTED':
      case 'CANCELLED': return <XCircle className="w-5 h-5" />;
      default: return <Package className="w-5 h-5" />;
    }
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-12 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/orders" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-orange-800">
          <ArrowLeft size={16}/> Orders
        </Link>
        <Badge className={`${getStatusColor(order.status)} px-3 py-1 text-xs border-0 font-bold`}>
          <span className="flex items-center gap-2">
            {getStatusIcon(order.status)}
            {getStage(order.status)?.label || order.status}
          </span>
        </Badge>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Order #{orderReference(order)}
          </h1>
          <p className="text-sm text-stone-600 mt-1 flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Placed on {new Date(order.createdAt).toLocaleString('en-IN', {
              timeZone:'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setIsInvoiceOpen(true)}
            className="min-h-11 w-full bg-stone-900 hover:bg-black text-white gap-2 font-medium shadow-xs cursor-pointer"
          >
            <Printer className="w-4 h-4 text-orange-400" />
            View bill
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Left Column */}
        <div className="xl:col-span-2 space-y-4">
          <Card className="overflow-hidden rounded-2xl border-stone-200 shadow-none">
            <div className="bg-stone-50 px-4 py-3 border-b border-stone-200">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-orange-600" />
                Order Items
              </h2>
            </div>
            <div className="p-0">
              <div className="divide-y divide-stone-100">
                {(order.items?.length ? order.items : [{name:order.foodName || 'Meal', price:order.pricePerUnit, quantity:order.quantity}]).map((item: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between gap-2 p-4">
                    <div className="flex min-w-0 items-center gap-2">
                      <div className="w-10 h-10 shrink-0 bg-orange-100 rounded-lg flex items-center justify-center text-orange-600 font-bold text-lg">
                        {item.quantity || 1}x
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 text-base">{typeof item === 'string' ? item : item.name || item.itemName}</p>
                        <p className="text-sm text-gray-500">{(item.price ?? item.itemPrice) != null && rupees(item.price ?? item.itemPrice) + ' each'}</p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold text-lg text-gray-900">
                        {(item.price ?? item.itemPrice) != null && rupees(Number(item.price ?? item.itemPrice) * Number(item.quantity || 1))}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              {order.specialInstructions && (
                <div className="bg-yellow-50 p-4 border-t border-yellow-100 text-yellow-800">
                  <strong className="block text-sm uppercase tracking-wider mb-1">Customer Note:</strong>
                  {order.specialInstructions}
                </div>
              )}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-4 rounded-2xl border-stone-200 shadow-none">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-gray-400" />
                Customer
              </h2>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-500">Name</p>
                  <p className="font-medium text-gray-900">{order.customer?.name || order.customerName || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Phone</p>
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-gray-900">{order.customer?.phone || order.mobileNumber || 'N/A'}</p>
                    {(order.customer?.phone || order.mobileNumber) && <a aria-label="Call customer" href={`tel:${order.customer?.phone || order.mobileNumber}`} className="text-orange-600 hover:text-orange-700 bg-orange-50 p-3 rounded-xl">
                      <Phone className="w-3.5 h-3.5" />
                    </a>}
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-4 rounded-2xl border-stone-200 shadow-none">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-gray-400" />
                Delivery
              </h2>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-500">Area</p>
                  <Badge variant="outline" className="uppercase text-[10px] mt-0.5 font-bold tracking-wider">{order.area || order.deliveryAddress?.area || '—'}</Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Address</p>
                  <p className="font-medium text-gray-900 text-sm leading-relaxed mt-0.5">
                    {order.deliveryAddress?.street || 'No address provided'}
                  </p>
                  {order.deliveryAddress?.locationLink && (
                    <a href={order.deliveryAddress.locationLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center mt-2 text-xs font-semibold text-blue-600 hover:text-blue-800 bg-blue-50 px-2.5 py-1.5 rounded transition-colors">
                      <ExternalLink className="w-3 h-3 mr-1" /> Open Map
                    </a>
                  )}
                </div>
              </div>
            </Card>
          </div>
          
          {(order.adminNotes || order.cancellationReason) && (
            <Card className="p-4 bg-stone-50 rounded-2xl border-stone-200 shadow-none">
                <h2 className="text-lg font-semibold mb-3 flex items-center gap-2 text-stone-800">
                    <Clock className="w-5 h-5 text-stone-500" />
                    Admin Notes & History
                </h2>
                <div className="space-y-3">
                    {order.cancellationReason && (
                        <div className="bg-red-50 p-3 rounded-lg border border-red-100 text-red-800 text-sm">
                            <strong className="block mb-1">Cancellation Reason:</strong>
                            {order.cancellationReason}
                        </div>
                    )}
                    {order.adminNotes && (
                        <div className="bg-white p-3 rounded-lg border border-stone-200 text-stone-700 text-sm whitespace-pre-wrap">
                            {order.adminNotes}
                        </div>
                    )}
                </div>
            </Card>
          )}

        </div>

        {/* Right Column */}
        <div className="space-y-6">
          <Card className="overflow-hidden rounded-2xl border-stone-200 shadow-none xl:sticky xl:top-4">
            <div className="bg-stone-50 px-4 py-3 border-b border-stone-200">
              <h2 className="text-lg font-semibold text-gray-900">Summary</h2>
            </div>
            <div className="p-4 space-y-4">
              <div className="space-y-2 text-sm">
                <div className="flex flex-wrap justify-between gap-2 text-gray-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-gray-900">{order.itemsSubtotal == null ? 'Unavailable' : rupees(order.itemsSubtotal)}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-gray-600">
                  <span>Delivery</span>
                  <span className="font-medium text-green-600">
                    {order.deliveryCharge ? `₹${order.deliveryCharge}` : 'Free'}
                  </span>
                </div>
                <DiscountBreakdown order={order} />
                <div className="flex flex-wrap justify-between gap-2 text-gray-600">
                  <span>Payment Method</span>
                  <span className="font-medium text-gray-900 uppercase">{order.paymentMethod?.replace(/_/g, ' ') || '—'}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-gray-600">
                  <span>Payment status</span><span className="font-semibold capitalize">{order.paymentStatus || 'Unknown'}</span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-gray-600">
                  <span>Meal Type</span>
                  <span className="font-medium text-gray-900 capitalize">{order.mealType}</span>
                </div>
              </div>
              <div className="border-t border-stone-100 pt-4 flex justify-between items-center">
                <span className="font-semibold text-gray-900">Total</span>
                <span className="text-2xl font-bold text-orange-600">{rupees(total)}</span>
              </div>

              {order.cashHandover ? <p className="text-sm text-emerald-800">Cash received {rupees(order.cashHandover.amount)} · {new Date(order.cashHandover.receivedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</p>
                : order.status === 'DELIVERED' && order.paymentMethod === 'cash_on_delivery' && riderId && total > 0 && !['failed','refunded'].includes(order.paymentStatus)
                  ? <Button variant="outline" className="w-full" onClick={recordCash}>Record cash received · {rupees(total)}</Button> : null}
              <div className="pt-4 border-t border-stone-100 space-y-2">
                <Button
                  variant="outline"
                  onClick={() => setIsInvoiceOpen(true)}
                  className="w-full border-stone-300 text-stone-700 hover:bg-stone-50 gap-2 h-11 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-orange-600" />
                  View & Print Bill
                </Button>

                <Dialog open={isDialogOpen} onOpenChange={(open) => {
                    setIsDialogOpen(open);
                    if (open) {
                        setStatusUpdate((getStage(order.originalStatus) || getStage(order.status))?.value || '');
                        setAdminNotes(order.adminNotes || '');
                    }
                }}>
                  <DialogTrigger asChild>
                    <Button className="w-full bg-orange-700 hover:bg-orange-800 h-12 text-md cursor-pointer">
                      Update Order Status
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="w-[calc(100%-1.5rem)] rounded-2xl p-4">
                    <DialogHeader>
                      <DialogTitle>Update Order #{orderReference(order)}</DialogTitle>
                      <DialogDescription>
                        Change the current lifecycle status of this order.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Status</Label>
                        <Select value={statusUpdate} onValueChange={setStatusUpdate}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                          <SelectContent>
                            {stages.map(s => <SelectItem value={s.value} key={s.key}>{s.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                          <Label>Admin Notes</Label>
                          <Textarea 
                              placeholder="Reason for cancellation, delay, or internal notes..."
                              value={adminNotes}
                              onChange={(e) => setAdminNotes(e.target.value)}
                          />
                      </div>
                    </div>
                    <div className="flex gap-3 justify-end mt-4">
                      <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                      <Button onClick={handleStatusUpdate} disabled={!statusUpdate || updateStatus.isPending} className="bg-orange-600">
                        {updateStatus.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                        Save Changes
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Printable Invoice Modal */}
      <OrderInvoiceModal
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        order={order}
      />
    </div>
  );
}
