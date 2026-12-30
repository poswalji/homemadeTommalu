export type PlanOption = { _id: string; price: number; duration?: number; planType: string; title: string };

export function subscriptionDetails(plan: PlanOption, previous?: {
    _id: string; quantity?: number; customerName: string; mobileNumber: string;
    deliveryAddress?: {street?: string; city?: string; landmark?: string};
}) {
    const quantity = previous?.quantity || 1;
    const duration = plan.duration || 30;
    const slot = plan.planType === "both" ? "Lunch + Dinner" : plan.planType === "dinner" ? "Dinner" : "Lunch";
    return {
        isSubscription: true, planId: plan._id, slot, duration, quantity,
        planName: plan.title + " · " + slot + " · " + duration + " days",
        totalPrice: Math.round(plan.price * quantity * 100) / 100, items: [plan.title],
        renewedFrom: previous?._id,
        renewalContact: previous && { name:previous.customerName, phone:previous.mobileNumber?.replace(/\D/g,"").slice(-10),
            address:[previous.deliveryAddress?.street,previous.deliveryAddress?.landmark].filter(Boolean).join(", "), area:previous.deliveryAddress?.city }
    };
}
