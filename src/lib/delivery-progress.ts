const labels: Record<string,string> = {
  pending:'Order placed', new:'Order placed', confirmed:'Confirmed', accepted:'Accepted',
  assigned:'Rider assigned', preparing:'Preparing', ready:'Ready', pickedup:'Picked up',
  outfordelivery:'Out for delivery', delivered:'Delivered', failed:'Delivery failed',
  cancelled:'Cancelled', rejected:'Rejected', paymentpending:'Payment pending',
  paymentreceived:'Payment received', paymentfailed:'Payment failed',
  refundinitiated:'Refund initiated', refundcompleted:'Refund completed'
};
export function deliveryProgress(raw:string) {
  const key=(raw || '').toLowerCase().replace(/[\s_-]+/g,'');
  const label=labels[key] || 'Awaiting update';
  const stage=['new','pending','paymentreceived'].includes(key) ? 0
    : ['confirmed','accepted','assigned','preparing','ready'].includes(key) ? 1
    : ['pickedup','outfordelivery'].includes(key) ? 2 : key==='delivered' ? 3 : -1;
  const names=stage<0 ? [label] : ['Order placed','Confirmed','Out for delivery','Delivered'];
  const steps=names.map((name,index)=>({
    id:index+1, name:index===stage ? label : name,
    isCurrent:index===Math.max(0,stage), isCompleted:index<=stage
  }));
  return {label, steps, active:stage>=0 && stage<3};
}
