export function mealLine(item: { id: string; quantity: number }) {
    // These IDs are also used in carts saved before structured checkout.
    const match = /^(?:thali-(regular|desiSpecial|paneerSpecial)|sunday)-(lunch|dinner)(?:-r(\d+))?$/.exec(item.id);
    if (!match) throw new Error("Remove outdated cart items and add them again.");
    const slot = match[2] === "lunch" ? "Lunch" : "Dinner";
    return {
        slot,
        thaliType: match[1] || "sunday" + slot,
        quantity: item.quantity,
        extraRotiCount: Number(match[3] || 0) * item.quantity
    };
}
