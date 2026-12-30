export function orderReference(order: { id?: string; _id?: string; orderNumber?: string | number }) {
  const id = order.id || order._id;
  return String(order.orderNumber || id?.slice(0, 8).toUpperCase() || 'ORD-TEMP');
}
