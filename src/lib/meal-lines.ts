export function mealLine(item: { id: string; quantity: number }) {
    // These IDs are also used in carts saved before structured checkout.
    const match = /^(?:thali-(regular|desiSpecial|paneerSpecial)|sunday)-(lunch|dinner)(?:-r(\d+))?$/.exec(item.id);
    if (!match || !Number.isSafeInteger(item.quantity) || item.quantity < 1 ||
        !Number.isSafeInteger(Number(match[3] || 0) * item.quantity) || (!match[1] && match[3])) throw new Error("Remove outdated cart items and add them again.");
    const slot = match[2] === "lunch" ? "Lunch" : "Dinner";
    return {
        slot,
        thaliType: match[1] || "sunday" + slot,
        quantity: item.quantity,
        extraRotiCount: Number(match[3] || 0) * item.quantity
    };
}

export function mealGroup<T extends {id:string; quantity:number; price:number}>(cart:T[], selected?:string) {
    const rows = cart.filter(item => !selected || mealLine(item).slot === selected);
    const lines = rows.map(mealLine);
    if (!lines.length || lines.some(line => line.slot !== lines[0].slot))
        throw new Error('Choose one meal slot');
    return {
        rows, lines,
        count: rows.reduce((n,item) => n + item.quantity, 0),
        total: Math.round(rows.reduce((n,item) => n + item.price * item.quantity, 0) * 100) / 100
    };
}
