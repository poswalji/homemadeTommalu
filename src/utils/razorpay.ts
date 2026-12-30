/**
 * Razorpay Standard Web Checkout Script Loader & Helpers
 */

let loading: Promise<boolean> | undefined;

export const loadRazorpayScript = (): Promise<boolean> => {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (typeof (window as any).Razorpay === 'function') return Promise.resolve(true);
  if (loading) return loading;
  loading = new Promise<boolean>(resolve => {
    const id = 'razorpay-checkout-script';
    document.getElementById(id)?.remove();
    const script = document.createElement('script');
    const timer = setTimeout(() => finish(false), 15000);
    function finish(ok: boolean) {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      if (!ok) script.remove();
      resolve(ok);
    }
    script.id = id;
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => finish(typeof (window as any).Razorpay === 'function');
    script.onerror = () => finish(false);
    document.body.appendChild(script);
  }).finally(() => { loading = undefined; });
  return loading;
};

export interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayErrorResponse {
  error: {
    code: string;
    description: string;
    source: string;
    step: string;
    reason: string;
    metadata?: any;
  };
}
