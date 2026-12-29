export function rupees(value: number) {
    return '₹' + Number(value ?? 0).toLocaleString('en-IN',{maximumFractionDigits:2});
}

type Bill = {
    promoCode?: string;
    couponDiscount?: number | null;
    tokenDiscount?: number;
    otherDiscount?: number;
    tokensUsed?: number;
};

export function discountRows(order: Bill) {
    const rows: [string,number | null][] = [];
    if (order.promoCode) rows.push(['Coupon ' + order.promoCode,order.couponDiscount ?? null]);
    if (order.tokenDiscount) rows.push([(order.tokensUsed || 0) + ' tokens',order.tokenDiscount]);
    if (order.otherDiscount) rows.push(['Other discount',order.otherDiscount]);
    return rows;
}

export function DiscountBreakdown({order,compact=false}:{order:Bill;compact?:boolean}) {
    const rows = discountRows(order);
    if (!rows.length && compact) return null;
    return <div className={compact ? 'flex flex-wrap gap-2 text-xs font-semibold' : 'space-y-2 text-sm'}>
        {!compact && !order.promoCode && <div className="flex justify-between text-stone-600"><span>Coupon</span><span>None recorded</span></div>}
        {rows.map(([label,amount]) => (
            <div key={label} className={'flex items-center justify-between gap-2 text-emerald-800 ' +
                (compact ? 'rounded-md bg-emerald-50 px-2 py-1' : '')}>
                <span className="break-all">{label}</span>
                <span className="shrink-0 font-semibold">{amount == null ? 'Amount unavailable' : (amount > 0 ? '−' : '') + rupees(amount)}</span>
            </div>
        ))}
    </div>;
}
