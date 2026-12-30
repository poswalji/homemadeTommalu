type OrderIdentity = { id?: string; _id?: string; orderNumber?: string | number };

// Match the reference on Tommalu emails. Keep the full id for routing and mutations.
export function orderReference(order: OrderIdentity | string | null | undefined) {
  if (order == null) return 'N/A';
  if (typeof order !== 'string' && order.orderNumber) return String(order.orderNumber);
  const id = typeof order === 'string' ? order : order.id || order._id;
  return id ? id.slice(-6).toUpperCase() : 'N/A';
}
