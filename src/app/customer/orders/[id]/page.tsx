'use client';
import { deliveryProgress } from "@/lib/delivery-progress";
import { orderReference } from "@/lib/order-reference";

import { useParams } from 'next/navigation';
import { OrderReviewAction } from '@/components/reviews/order-review-modal';
import { useOrder, useCancelOrder } from '@/hooks/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Package,
  MapPin,
  Calendar,
  XCircle,
  CheckCircle,
  Truck,
  ArrowLeft,
  Clock,
  Utensils,
  FileText,
  Printer
} from 'lucide-react';
import Link from 'next/link';
import { useState, useMemo } from 'react';
import { toast } from 'sonner';
import { OrderInvoiceModal } from '@/components/orders/OrderInvoiceModal';

export default function CustomerOrderDetailPage() {
  const params = useParams();
  const orderId = (params?.id as string) || '';
  const [cancellationReason, setCancellationReason] = useState('');
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const { data, isLoading, error } = useOrder(orderId);
  const cancelOrder = useCancelOrder();

  const handleCancelOrder = async () => {
    try {
      await cancelOrder.mutateAsync({
        id: orderId,
        cancellationReason: cancellationReason || undefined,
      });
      toast.success('Order cancelled successfully');
      setIsCancelDialogOpen(false);
      setCancellationReason('');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to cancel order');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600">Error loading order</p>
        <Link href="/customer/orders">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Orders
          </Button>
        </Link>
      </div>
    );
  }

  const order = data?.data;

  if (!order) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600">Order not found</p>
        <Link href="/customer/orders">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Orders
          </Button>
        </Link>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase().replace(/[ _-]/g,'')) {
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'confirmed':
        return 'bg-blue-100 text-blue-800';
      case 'pickedup':
      case 'outfordelivery':
        return 'bg-purple-100 text-purple-800';
      case 'cancelled':
      case 'failed':
      case 'paymentfailed':
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase().replace(/[ _-]/g,'')) {
      case 'delivered':
        return <CheckCircle className="w-5 h-5" />;
      case 'pickedup':
      case 'outfordelivery':
        return <Truck className="w-5 h-5" />;
      case 'failed':
      case 'paymentfailed':
      case 'rejected':
      case 'cancelled':
        return <XCircle className="w-5 h-5" />;
      default:
        return <Package className="w-5 h-5" />;
    }
  };

  const isHomemade = order.metadata?.isHomemade === true;

  return (
    <div className="space-y-6">
      <Link href="/customer/orders">
        <Button variant="ghost" className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Orders
        </Button>
      </Link>

      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-2 gap-4">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">
              Order #{orderReference(order)}
            </h1>
            {isHomemade && (
              <Badge variant="outline" className="border-orange-500 text-orange-600 bg-orange-50 gap-1 px-2 py-0.5">
                <Utensils className="w-4 h-4" />
                Homemade Thali
              </Badge>
            )}
          </div>
          <Badge className={getStatusColor(order.status) + " self-start sm:self-auto"}>
            <span className="flex items-center gap-2 text-sm">
              {getStatusIcon(order.status)}
              {deliveryProgress(order.status).label}
            </span>
          </Badge>
        </div>
        <p className="text-gray-600">
          {isHomemade ? `Homemade Food - ${order.metadata?.mealType || 'Meal'}` : 'Order details and tracking'}
        </p>
      </div>

      <OrderReviewAction order={order} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className={`p-6 ${isHomemade ? 'border-orange-200 shadow-orange-100/50' : ''}`}>
            <h2 className="text-xl font-semibold mb-4">Order Items</h2>
            
            {isHomemade && order.metadata?.orderedItems ? (
              <div className="bg-orange-50/50 p-4 rounded-lg border border-orange-100 mb-4">
                <div className="flex items-start justify-between pb-4 border-b border-orange-100">
                  <div>
                    <p className="font-semibold text-orange-900 text-lg">
                      {order.items[0]?.itemName || "Homemade Thali"}
                    </p>
                    <p className="text-sm text-orange-700 mt-1">
                      Quantity: {order.items[0]?.quantity || 1}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-lg text-orange-900">
                      ₹{((order.items[0]?.itemPrice || order.items[0]?.price || 0) * (order.items[0]?.quantity || 1)).toFixed(2)}
                    </p>
                    <p className="text-sm text-orange-700">
                      ₹{(order.items[0]?.itemPrice || order.items[0]?.price || 0).toFixed(2)} each
                    </p>
                  </div>
                </div>
                <div className="pt-4">
                  <p className="text-sm font-semibold text-orange-800/80 uppercase tracking-wider mb-2">Included in Thali:</p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {order.metadata.orderedItems.split(',').map((item: string, idx: number) => (
                      <li key={idx} className="flex items-center gap-2 text-orange-900">
                        <div className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                        <span className="font-medium text-[15px]">{item.trim()}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {(order.metadata?.specialInstructions || (order as any).notes || (order as any).specialInstructions) && (
                  <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 text-sm">
                    <span className="font-bold">Special Instructions: </span>
                    <span>{order.metadata?.specialInstructions || (order as any).notes || (order as any).specialInstructions}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {order.items?.map((item: any, idx: number) => (
                  <div key={idx} className="flex items-center justify-between pb-4 border-b last:border-0">
                    <div>
                      <p className="font-medium">{item.itemName || item.name}</p>
                      <p className="text-sm text-gray-600">
                        Quantity: {item.quantity || 1}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">
                        ₹{((item.itemPrice || item.price) * (item.quantity || 1)).toFixed(2)}
                      </p>
                      <p className="text-sm text-gray-600">
                        ₹{(item.itemPrice || item.price).toFixed(2)} each
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {order.deliveryAddress && (
            <Card className="p-6">
              <h2 className="text-xl font-semibold mb-4">Delivery Address</h2>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-gray-400 mt-1" />
                <div>
                  <p className="font-medium">{order.deliveryAddress.label || 'Home'}</p>
                  <p className="text-gray-600">
                    {order.deliveryAddress.street}, {order.deliveryAddress.city}
                    {order.deliveryAddress.state && `, ${order.deliveryAddress.state}`}
                  </p>
                  <p className="text-gray-600">
                    {order.deliveryAddress.pincode}
                    {order.deliveryAddress.country && `, ${order.deliveryAddress.country}`}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {(order.rejectionReason || order.cancellationReason) && (
            <Card className={`p-6 ${order.rejectionReason ? 'bg-red-50 border-red-200' : 'bg-orange-50 border-orange-200'
              }`}>
              <h2 className={`text-xl font-semibold mb-4 ${order.rejectionReason ? 'text-red-800' : 'text-orange-800'
                }`}>
                {order.rejectionReason ? 'Rejection Reason' : 'Cancellation Reason'}
              </h2>
              <p className={`${order.rejectionReason ? 'text-red-700' : 'text-orange-700'
                }`}>
                {order.rejectionReason || order.cancellationReason}
              </p>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4">Order Summary</h2>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium">
                  ₹{Math.max(0, (order.finalPrice + (order.discount || 0) - (order.deliveryCharge || 0))).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">Delivery Charge</span>
                <span className={`font-semibold ${(order.deliveryCharge && order.deliveryCharge > 0) ? 'text-orange-600' : 'text-green-600'}`}>
                  {(order.deliveryCharge && order.deliveryCharge > 0) ? `₹${Number(order.deliveryCharge).toFixed(2)}` : 'FREE'}
                </span>
              </div>
              {Number(order.discount) > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>-₹{Number(order.discount).toFixed(2)}</span>
                </div>
              )}
              {order.promoCode && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Promo Code</span>
                  <span className="font-medium">{order.promoCode}</span>
                </div>
              )}
              <div className="border-t pt-3 flex justify-between">
                <span className="font-semibold text-lg">Total</span>
                <span className="font-bold text-lg">₹{order.finalPrice.toFixed(2)}</span>
              </div>

              {order.status?.toLowerCase() === 'delivered' && (
                <Button
                  variant="outline"
                  onClick={() => setIsInvoiceOpen(true)}
                  className="w-full mt-3 border-stone-300 text-stone-800 hover:bg-stone-50 gap-2 font-medium cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-orange-600" />
                  View & Print Bill
                </Button>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4">Order Information</h2>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-gray-400 mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Order Date</p>
                  <p className="text-sm text-gray-600">
                    {new Date(order.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </div>
              
              {isHomemade && order.metadata?.mealType && (
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-orange-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium text-orange-900">Meal Slot</p>
                    <p className="text-sm text-orange-700 font-semibold">
                      {order.metadata.mealType}
                      <span className="font-normal text-orange-600/80 ml-1">
                        ({order.metadata.mealType === 'Lunch' ? '11:30 AM-2:00 PM' : '7:30-10:00 PM'})
                      </span>
                    </p>
                  </div>
                </div>
              )}
              
              {order.updatedAt && (
                <div className="flex items-start gap-3">
                  <Calendar className="w-5 h-5 text-gray-400 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Last Updated</p>
                    <p className="text-sm text-gray-600">
                      {new Date(order.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Card>

          {['Pending', 'Confirmed'].includes(order.status) && (
            <Card className="p-6">
              <Dialog open={isCancelDialogOpen} onOpenChange={setIsCancelDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="destructive" className="w-full">
                    <XCircle className="w-4 h-4 mr-2" />
                    Cancel Order
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Cancel Order</DialogTitle>
                    <DialogDescription>
                      Are you sure you want to cancel this order?
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div>
                      <Label htmlFor="cancellationReason">Reason (Optional)</Label>
                      <Textarea
                        id="cancellationReason"
                        placeholder="Enter reason for cancellation..."
                        value={cancellationReason}
                        onChange={(e) => setCancellationReason(e.target.value)}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button
                      variant="outline"
                      onClick={() => setIsCancelDialogOpen(false)}
                    >
                      Keep Order
                    </Button>
                    <Button
                      variant="destructive"
                      onClick={handleCancelOrder}
                      disabled={cancelOrder.isPending}
                    >
                      {cancelOrder.isPending ? (
                        <>
                          <Spinner size="sm" className="mr-2" />
                          Cancelling...
                        </>
                      ) : (
                        'Cancel Order'
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </Card>
          )}
        </div>
      </div>

      {/* Invoice / Bill Modal */}
      <OrderInvoiceModal
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        order={order}
      />
    </div>
  );
}

