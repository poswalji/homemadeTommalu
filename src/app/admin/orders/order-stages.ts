export const stages = [
  {
    key: 'pending',
    label: 'New',
    value: 'Pending',
    next: 'Confirmed',
    action: 'Accept order',
    color: 'bg-amber-100 text-amber-900',
  },
  {
    key: 'confirmed',
    label: 'Accepted',
    value: 'Confirmed',
    next: 'preparing',
    action: 'Start cooking',
    color: 'bg-blue-50 text-blue-800',
  },
  {
    key: 'preparing',
    label: 'Preparing',
    value: 'preparing',
    next: 'ready',
    action: 'Mark ready',
    color: 'bg-orange-100 text-orange-900',
  },
  {
    key: 'ready',
    label: 'Ready',
    value: 'ready',
    next: 'OutForDelivery',
    action: 'Dispatch',
    color: 'bg-teal-100 text-teal-900',
  },
  {
    key: 'out_for_delivery',
    label: 'Out for delivery',
    value: 'OutForDelivery',
    next: 'Delivered',
    action: 'Mark delivered',
    color: 'bg-indigo-100 text-indigo-900',
  },
  { key: 'delivered', label: 'Delivered', value: 'Delivered', color: 'bg-green-100 text-green-900' },
  { key: 'cancelled', label: 'Cancelled', value: 'Cancelled', color: 'bg-red-50 text-red-800' },
];
export function getStage(status: string) {
  const value = String(status || '')
    .toLowerCase()
    .replace(/[\s_-]/g, '');
  return stages.find(
    (s) => s.value.toLowerCase() === (value === 'new' ? 'pending' : value === 'accepted' ? 'confirmed' : value),
  );
}
