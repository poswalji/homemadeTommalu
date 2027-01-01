"use client";

import { WhatsAppChannel } from "@/components/whatsapp-channel";
import { regularMenu } from '@/utils/regularMenu';
import { useState } from "react";

import Image from "next/image";

import { Check, ChevronDown, MessageSquare, Minus, Moon, Plus, Share2, ShoppingCart, Sun } from "lucide-react";
import { useHomemade } from "@/context/homemade-context";
import { useApp } from "@/context/app-context";
import { useAuthMe } from "@/hooks/api";
import { useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { generateMenuShareText } from "@/utils/menuShare";
import { toast } from "sonner";

function Stepper({ label, count, min, change }: {
    label: string; count: number; min: number; change: (delta: number) => void;
}) {
    return (
        <div className="flex items-center rounded-xl border border-orange-200 bg-orange-50/60 text-orange-800">
            <button type="button" aria-label={'Decrease ' + label} disabled={count <= min}
                className="grid size-11 cursor-pointer place-items-center disabled:opacity-30" onClick={() => change(-1)}>
                <Minus size={17} />
            </button>
            <span className="min-w-6 text-center text-base font-bold tabular-nums text-stone-900">{count}</span>
            <button type="button" aria-label={'Increase ' + label} className="grid size-11 cursor-pointer place-items-center"
                onClick={() => change(1)}><Plus size={17} /></button>
        </div>
    );
}

export function HomemadeSection() {
    const router = useRouter();
    const { data: checkoutAuth } = useAuthMe();
    const { state, selectedSlot, setSelectedSlot, loading, refreshMenu } = useHomemade();
    const { addToCart } = useApp();

    const lunchDeliveryFee = state.lunchDeliveryCharge ?? 0;
    const dinnerDeliveryFee = state.dinnerDeliveryCharge ?? 0;

    // Active Thali selection
    const [selectedThaliId, setSelectedThaliId] = useState<"regular" | "desiSpecial" | "paneerSpecial">("regular");

    // Per-card configuration (Quantity & Extra Roti)
    const [thaliConfig, setThaliConfig] = useState<Record<string, { quantity: number; extraRoti: number }>>({
        regular: { quantity: 1, extraRoti: 0 },
        desiSpecial: { quantity: 1, extraRoti: 0 },
        paneerSpecial: { quantity: 1, extraRoti: 0 },
    });

    // Customer cooking / special instructions for kitchen (e.g. Extra chawal, less spicy)
    const [mealInstructions, setMealInstructions] = useState<string>("");

    const updateThaliQty = (thaliId: string, delta: number) => {
        setThaliConfig(prev => {
            const curr = prev[thaliId] || { quantity: 1, extraRoti: 0 };
            const newQty = Math.max(1, curr.quantity + delta);
            return { ...prev, [thaliId]: { ...curr, quantity: newQty } };
        });
    };

    const updateThaliExtraRoti = (thaliId: string, delta: number) => {
        setThaliConfig(prev => {
            const curr = prev[thaliId] || { quantity: 1, extraRoti: 0 };
            const newRoti = Math.max(0, curr.extraRoti + delta);
            return { ...prev, [thaliId]: { ...curr, extraRoti: newRoti } };
        });
    };

    const searchParams = useSearchParams();
    const refCode = searchParams ? searchParams.get('ref') : null;
    if (typeof window !== 'undefined' && refCode) {
        localStorage.setItem('referralCode', refCode);
    }

    const lunchSelected = selectedSlot === 'Lunch';
    const selectedSlotDeliveryFee = lunchSelected ? lunchDeliveryFee : dinnerDeliveryFee;
    const isSlotOpen = lunchSelected ? state.lunchSlotAvailable : state.dinnerSlotAvailable;

    const activeSabji = lunchSelected
        ? (state.lunchSabji || "Seasonal Sabji")
        : (state.dinnerSabji || "Seasonal Sabji");
    const activePaneerSabji = state.paneerSabji || "Paneer Butter Masala";

    // Build the 3 thali definitions with real-time ingredients & pricing
    const regularThaliPrice = (state.isSunday && selectedSlot === 'Dinner')
        ? (state.price || 120)
        : (state.thalis?.regular?.price || 99);
    const desiThaliPrice = state.thalis?.desiSpecial?.price || 119;
    const paneerThaliPrice = state.thalis?.paneerSpecial?.price || 199;

    // Format Accompaniments from State / Admin
    const getThaliItems = (thaliType: 'regular' | 'desiSpecial' | 'paneerSpecial', defaultItems: string[]) => {
        const savedItems = state.thalis?.[thaliType]?.items;
        if (Array.isArray(savedItems) && savedItems.length > 0) {
            return savedItems;
        }
        return defaultItems;
    };

    const regularIngredients = regularMenu(activeSabji, lunchSelected ? state.lunchItems : state.dinnerItems);

    const desiSavedItems = getThaliItems('desiSpecial', ["Dal", "6 Ghee Roti / Chawal", "Boondi Raita", "Lahsun Chutney", "Salad"]);
    const desiIngredients = desiSavedItems.some(i => i.toLowerCase().includes('sabji'))
        ? desiSavedItems.map(i => i.toLowerCase().includes('sabji') && !i.includes('(') ? `${i} (${activeSabji})` : i)
        : [`1 Seasonal Sabji (${activeSabji})`, ...desiSavedItems];

    const paneerSavedItems = getThaliItems('paneerSpecial', ["Dal", "4 Ghee Roti", "Jeera Rice", "Boondi Raita", "Salad", "1 Gulab Jamun"]);
    const paneerIngredients = paneerSavedItems.some(i => i.toLowerCase().includes('paneer') || i.toLowerCase().includes('sabji'))
        ? paneerSavedItems.map(i => (i.toLowerCase().includes('paneer') || i.toLowerCase().includes('sabji')) && !i.includes('(') ? `${i} (${activePaneerSabji})` : i)
        : [`1 Paneer Sabji (${activePaneerSabji})`, ...paneerSavedItems];

    const thaliOptions = [
        {
            id: "regular" as const,
            name: "Regular Thali",
            price: regularThaliPrice,
            isAvailable: state.thalis?.regular?.isAvailable !== false,
            image: (selectedSlot === "Dinner" && state.thalis?.regular?.dinnerImage) || state.thalis?.regular?.image || "/thali-regular.jpg",
            ingredients: regularIngredients
        },
        {
            id: "desiSpecial" as const,
            name: "Desi Special Thali",
            price: desiThaliPrice,
            isAvailable: Boolean(state.thalis?.desiSpecial?.isAvailable),
            image: (selectedSlot === "Dinner" && state.thalis?.desiSpecial?.dinnerImage) || state.thalis?.desiSpecial?.image || "/thali-desi.jpg",
            ingredients: desiIngredients
        },
        {
            id: "paneerSpecial" as const,
            name: "Paneer Special Thali",
            price: paneerThaliPrice,
            isAvailable: Boolean(state.thalis?.paneerSpecial?.isAvailable),
            image: (selectedSlot === "Dinner" && state.thalis?.paneerSpecial?.dinnerImage) || state.thalis?.paneerSpecial?.image || "/thali-paneer.jpg",
            ingredients: paneerIngredients
        }
    ];

    const available = thaliOptions.filter(t => t.isAvailable);
    const currentThali = available.find(t => t.id === selectedThaliId) ?? available[0] ?? thaliOptions[0];
    const currentCfg = thaliConfig[currentThali.id] || { quantity: 1, extraRoti: 0 };

    const currentItemsTotal = (currentThali.price * currentCfg.quantity) + ((state.extraRotiPrice ?? 10) * currentCfg.extraRoti);
    const currentTotalWithDelivery = currentItemsTotal + selectedSlotDeliveryFee;

    // Direct checkout
    const handleCustomizedOrderNow = (thali: typeof currentThali, qty: number, extraRoti: number, instructions?: string) => {

        if (!isSlotOpen) {
            toast.error(`${selectedSlot} slot is currently closed`);
            return;
        }

        if (!thali.isAvailable) {
            toast.error(`${thali.name} is currently out of stock`);
            return;
        }

        const totalItemsAmount = (thali.price * qty) + ((state.extraRotiPrice ?? 10) * extraRoti);
        const finalTotalPrice = totalItemsAmount + selectedSlotDeliveryFee;

        // Keep local state in sync
        setThaliConfig(prev => ({
            ...prev,
            [thali.id]: { quantity: qty, extraRoti }
        }));

        const finalInstructions = (instructions !== undefined ? instructions : mealInstructions).trim();

        const orderDetails = {
            date: new Date().toLocaleDateString("en-US", { month: 'short', day: 'numeric', year: 'numeric',timeZone:'Asia/Kolkata' }),
            slot: selectedSlot,
            thaliType: thali.id,
            thaliName: thali.name,
            unitPrice: thali.price,
            quantity: qty,
            extraRotiCount: extraRoti,
            specialInstructions: finalInstructions,
            itemsTotal: totalItemsAmount,
            deliveryCharge: selectedSlotDeliveryFee,
            totalPrice: finalTotalPrice,
            items: [
                ...thali.ingredients,
                extraRoti > 0 ? `Extra Roti x${extraRoti}` : null
            ].filter(Boolean) as string[],
            isSubscription: false,
        };

        sessionStorage.setItem("checkoutOrderDetails", JSON.stringify(orderDetails));
        router.push(checkoutAuth?.user ? "/checkout" : "/login?returnUrl=%2Fcheckout");
    };

    // Cart keeps extra rotis on the first plate only.
    const handleCustomizedAddToCart = (thali: typeof currentThali, qty: number, extraRoti: number) => {
        const extraRotiPriceUnit = state.extraRotiPrice ?? 10;
        // Keep local state in sync
        setThaliConfig(prev => ({
            ...prev,
            [thali.id]: { quantity: qty, extraRoti }
        }));

        for (let i = 0; i < qty; i++) {
                const extras = i === 0 ? extraRoti : 0;
            const rotiLabel = extras ? ` (+${extras} Extra Roti)` : "";
            addToCart({
                id: `thali-${thali.id}-${selectedSlot.toLowerCase()}${extras > 0 ? `-r${extras}` : ""}`,
                name: `${thali.name}${rotiLabel} (${selectedSlot})`,
                price: thali.price + extras * extraRotiPriceUnit,
                image: thali.image || "/thali-regular.jpg"
            });
        }

        toast.success(`Added ${qty > 1 ? `${qty}x ` : ""}${thali.name}${extraRoti ? ` (+${extraRoti} Extra Roti)` : ""} to cart!`, {position:"bottom-center",duration:1800});
    };

    // Sunday specific state
    const [sundayQty, setSundayQty] = useState(1);
    const activeSundayName = lunchSelected
        ? (state.sundayLunch?.name || "Sunday Special Paratha Menu")
        : (state.sundayDinner?.name || state.sundayItem || "Sunday Special Feast");
    const activeSundayPrice = lunchSelected
        ? (state.sundayLunch?.price || 99)
        : (state.sundayDinner?.price || state.price || 149);
    const activeSundayImage = lunchSelected
        ? (state.sundayLunch?.image || "/thali-enhanced.jpg")
        : (state.sundayDinner?.image || "/thali-enhanced.jpg");
    const activeSundayParathas = (state.sundayLunch?.parathas || "Aloo Paratha, Paneer Paratha, Pyaj Paratha, Gobhi Paratha")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);
    const activeSundayAccompaniments = (state.sundayLunch?.accompaniments || "Fresh Dahi, Amul Butter, Hari Chutney, Achar")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);
    // Helper to strip any category labels like "Special Sabzi:" or "Roti / Puri:"
    const formatFeastItem = (item: string) => {
        if (!item || typeof item !== 'string') return '';
        return item
            .replace(/^(special\s*sabzi|special\s*sabji|sabzi|sabji|roti\s*\/\s*puri|puri\s*\/\s*roti|roti\s*puri|dal|rice|salad|dessert|sweet)\s*:\s*/i, '')
            .trim();
    };

    const activeSundayDinnerIncludes = (state.sundayDinner?.includes && state.sundayDinner.includes.length > 0)
        ? state.sundayDinner.includes.map(formatFeastItem).filter(Boolean)
        : ["4 Desi Ghee Baati", "Panchmel Dal Tadka", "Desi Ghee Churma Ladoo", "Gatta Masala Curry", "Jeera Rice", "Lahsun Chutney"];
    const sundayItemsTotal = activeSundayPrice * sundayQty;
    const sundayTotalWithDelivery = sundayItemsTotal + selectedSlotDeliveryFee;

    const handleSundayOrderNow = () => {
        if (!isSlotOpen) {
            toast.error(`${selectedSlot} slot is currently closed`);
            return;
        }

        const orderDetails = {
            date: new Date().toLocaleDateString("en-US", { month: 'short', day: 'numeric', year: 'numeric',timeZone:'Asia/Kolkata' }),
            slot: selectedSlot,
            thaliType: lunchSelected ? 'sundayLunch' : 'sundayDinner',
            thaliName: activeSundayName,
            unitPrice: activeSundayPrice,
            quantity: sundayQty,
            extraRotiCount: 0,
            specialInstructions: mealInstructions.trim(),
            itemsTotal: sundayItemsTotal,
            deliveryCharge: selectedSlotDeliveryFee,
            totalPrice: sundayTotalWithDelivery,
            items: lunchSelected
                ? [
                    `Parathas: ${activeSundayParathas.join(', ')}`,
                    `Served With: ${activeSundayAccompaniments.join(', ')}`
                ]
                : activeSundayDinnerIncludes,
            isSubscription: false,
            isSunday: true
        };

        sessionStorage.setItem("checkoutOrderDetails", JSON.stringify(orderDetails));
        router.push(checkoutAuth?.user ? "/checkout" : "/login?returnUrl=%2Fcheckout");
    };

    const handleSundayAddToCart = () => {
        for (let i = 0; i < sundayQty; i++) {
            addToCart({
                id: `sunday-${selectedSlot.toLowerCase()}`,
                name: `${activeSundayName} (${selectedSlot})`,
                price: activeSundayPrice,
                image: activeSundayImage
            });
        }
        toast.success(`Added ${sundayQty > 1 ? `${sundayQty}x ` : ""}${activeSundayName} to cart!`, {position:"bottom-center",duration:1800});
    };

    const formattedDate = state.menuDate ? format(new Date(state.menuDate.slice(0,10)+'T12:00:00'), 'EEEE, d MMM') : "Today";
    const shareMenu = async () => {
        const shareText = generateMenuShareText({
            date: state.menuDate || new Date(),
            lunchSabji: state.isSunday ? (state.sundayLunch?.parathas || "Paratha Special") : (state.lunchSabji || "Seasonal Sabji"),
            lunchItems: state.lunchItems,
            dinnerSabji: state.isSunday ? (state.sundayDinner?.name || "Special Feast") : (state.dinnerSabji || "Seasonal Sabji"),
            dinnerItems: state.dinnerItems,
            lunchPrice: state.isSunday ? (state.sundayLunch?.price || 99) : regularThaliPrice,
            dinnerPrice: state.isSunday ? (state.sundayDinner?.price || 149) : regularThaliPrice,
            isSunday: state.isSunday,
            sundayItem: state.sundayItem,
            regularAvailable: state.thalis?.regular?.isAvailable !== false,
            specials: available.filter(t => t.id !== 'regular').map(({ name, price }) => ({ name, price })),
            sundayLunchName: state.sundayLunch?.name,
            sundayDinnerName: state.sundayDinner?.name || state.sundayItem
        });
        try {
            if (navigator.share) {
                await navigator.share({ title: 'Tommalu Daily Menu', text: shareText });
            } else {
                await navigator.clipboard.writeText(shareText);
                toast.success("Menu copied to clipboard!");
            }
        } catch (err) {
            console.error("Share failed:", err);
        }
    };

    const sunday = state.isSunday;
    const name = sunday ? activeSundayName : currentThali.name;
    const image = sunday ? activeSundayImage : currentThali.image;
    const price = sunday ? activeSundayPrice : currentThali.price;
    const total = sunday ? sundayTotalWithDelivery : currentTotalWithDelivery;
    const items = sunday
        ? (lunchSelected ? [...activeSundayParathas, ...activeSundayAccompaniments] : activeSundayDinnerIncludes)
        : currentThali.ingredients.map(item => item
            .replace(/^1 (?:Seasonal|Paneer) Sabji \((.+)\)$/i, '$1')
            .replace(/^(.+) \(\1\)$/i, '$1')
            .replace(/^Sabji(?: [12])?$/i, 'Seasonal sabji'));
    const contents = Array.from(new Set(items.map(item => item.trim()).filter(Boolean))).join(' · ');
    const canServe = sunday || available.length > 0;
    const suggestions = ['Extra Chawal', 'Kam Teekha', 'Bina Pyaj-Lahsun', 'Extra Salad', sunday ? 'Zyada Ghee' : 'Roti par Ghee'];

    return (
        <div className="mx-auto max-w-5xl px-3 text-stone-900 sm:px-6">
            <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                    <p className="text-sm font-semibold text-stone-600">{formattedDate}</p>
                    <h2 className="text-2xl font-bold tracking-tight text-[#301b10] sm:text-4xl">
                        {sunday ? 'Sunday special' : 'Today’s menu'}
                    </h2>
                </div>
                {!loading && state.isAvailable && !state.isServiceOff && (
                    <button type="button" onClick={shareMenu} aria-label="Share menu"
                        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-stone-200 bg-white px-3 text-sm font-semibold hover:bg-orange-50">
                        <Share2 size={16} /> Share
                    </button>
                )}
            </div>
            {loading || state.isServiceOff || !state.isAvailable ? (
                <div role="status" className="rounded-2xl border border-stone-200 bg-white p-6 text-center">
                    {loading ? 'Checking today’s menu…' : state.isServiceOff ? 'Meal service is paused today.' : (
                        <>Menu unavailable. <button type="button" className="min-h-11 font-bold text-orange-800 underline" onClick={refreshMenu}>Try again</button></>
                    )}
                </div>
            ) : (
                <>
                    <div role="group" aria-label="Meal time" className="mb-4 grid grid-cols-2 gap-2 sm:gap-4">
                        {(['Lunch', 'Dinner'] as const).map(slot => {
                            const lunch = slot === 'Lunch';
                            const open = lunch ? state.lunchSlotAvailable : state.dinnerSlotAvailable;
                            const Icon = lunch ? Sun : Moon;
                            return (
                                <button type="button" key={slot} aria-pressed={selectedSlot === slot}
                                    onClick={() => setSelectedSlot(slot)}
                                    className="flex min-h-20 cursor-pointer flex-wrap items-center justify-between gap-x-1 rounded-2xl border border-stone-200 bg-white px-3 py-2.5 text-left aria-pressed:border-orange-600 aria-pressed:bg-[#fff4e6] aria-pressed:ring-1 aria-pressed:ring-orange-600 sm:px-5">
                                    <span className="flex items-center gap-1.5 font-bold sm:text-lg">
                                        <Icon className={lunch ? 'text-orange-700' : 'text-indigo-700'} size={18} />{slot}
                                    </span>
                                    <span className={open ? 'text-xs font-bold text-green-800' : 'text-xs font-semibold text-stone-500'}>
                                        {open ? 'Open' : 'Closed'}
                                    </span>
                                    <span className="w-full text-sm text-stone-600">{lunch ? '11:30 AM–2 PM' : '7:30–10 PM'}</span>
                                </button>
                            );
                        })}
                    </div>
                    {!sunday && available.length > 1 && (
                        <div role="group" aria-label="Choose thali" className="mb-3 grid grid-flow-col auto-cols-fr gap-2">
                            {available.map(t => (
                                <button key={t.id} type="button" aria-pressed={currentThali.id === t.id}
                                    className="cursor-pointer rounded-xl border border-stone-200 bg-white p-2 text-sm font-semibold aria-pressed:border-[#402414] aria-pressed:bg-[#402414] aria-pressed:text-white"
                                    onClick={() => setSelectedThaliId(t.id)}>
                                    <span className="block">{t.name.replace(/ (Special )?Thali$/, '')}</span>
                                    <span className="inline-flex items-center gap-1 font-bold">
                                        {currentThali.id === t.id && <Check size={14} />}₹{t.price}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                    {!canServe ? (
                        <p role="status" className="rounded-2xl bg-white p-5 text-center">No thalis available today.</p>
                    ) : (
                        <article className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm md:grid md:grid-cols-[44%_1fr]">
                            <div className="flex items-start gap-3 p-4 md:flex-col md:gap-5 md:bg-[#fff8eb] md:p-6">
                                <div className="relative aspect-square w-[30%] shrink-0 overflow-hidden rounded-2xl bg-stone-100 md:aspect-[3/2] md:w-full">
                                    <Image src={image} alt={name + ' · ' + selectedSlot} fill sizes="(max-width: 767px) 30vw, 390px"
                                        unoptimized={!image.startsWith("/thali-")} className="object-cover" />
                                </div>
                                <div className="min-w-0 flex-1 break-words" aria-live="polite">
                                    <h3 className="text-lg font-bold leading-tight tracking-tight text-[#301b10] md:text-2xl">{name}</h3>
                                    <p className="mt-1 text-lg font-bold text-orange-800">₹{price} <span className="text-sm font-medium text-stone-500">/ plate</span></p>
                                    <p className="mt-1 text-sm leading-relaxed text-stone-600 md:text-base">{contents}</p>
                                </div>
                            </div>
                            <div className="mx-4 flex min-w-0 flex-col justify-center gap-3 border-t border-stone-100 py-4 md:mx-7 md:border-0 md:py-7">
                                {isSlotOpen ? (
                                    <>
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold">Plates</span>
                                            <Stepper label="plates" min={1} count={sunday ? sundayQty : currentCfg.quantity}
                                                change={delta => sunday ? setSundayQty(q => Math.max(1, q + delta)) : updateThaliQty(currentThali.id, delta)} />
                                        </div>
                                        {!sunday && (
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-semibold">Extra roti <span className="text-sm font-medium text-stone-600">+₹{state.extraRotiPrice ?? 10} each</span></span>
                                                <Stepper label="extra roti" min={0} count={currentCfg.extraRoti}
                                                    change={delta => updateThaliExtraRoti(currentThali.id, delta)} />
                                            </div>
                                        )}
                                        <details className="group rounded-xl bg-stone-50 px-3">
                                            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-stone-700">
                                                <MessageSquare size={16} />{mealInstructions ? 'Edit kitchen note' : 'Add a kitchen note'}
                                                <ChevronDown size={16} className="ml-auto group-open:rotate-180" />
                                            </summary>
                                            <div className="flex flex-wrap gap-1.5 pb-3">
                                                {suggestions.map(tag => {
                                                    const notes = mealInstructions.split(',').map(v => v.trim()).filter(Boolean);
                                                    const checked = notes.includes(tag);
                                                    return (
                                                        <button key={tag} type="button" aria-pressed={checked}
                                                            className="min-h-9 rounded-full border border-stone-200 bg-white px-3 text-sm aria-pressed:bg-orange-100"
                                                            onClick={() => setMealInstructions((checked ? notes.filter(v => v !== tag) : [...notes, tag]).join(', '))}>
                                                            {tag}
                                                        </button>
                                                    );
                                                })}
                                                <input aria-label="Kitchen note" placeholder="Your request" value={mealInstructions}
                                                    className="min-h-11 w-full rounded-lg border border-stone-200 bg-white px-3 text-base"
                                                    onChange={e => setMealInstructions(e.target.value)} />
                                                {mealInstructions && <button type="button" className="text-sm font-semibold text-orange-800" onClick={() => setMealInstructions('')}>Clear</button>}
                                                <p className="w-full text-xs text-stone-600">Notes apply to Order now only.</p>
                                            </div>
                                        </details>
                                        <div className="flex items-center justify-between gap-2 text-sm text-stone-600">
                                            <span>{selectedSlot} delivery</span>
                                            <strong className={selectedSlotDeliveryFee ? 'text-stone-800' : 'text-green-800'}>
                                                {selectedSlotDeliveryFee ? '₹' + selectedSlotDeliveryFee : 'Free'}
                                            </strong>
                                        </div>
                                        <div className="grid grid-cols-[2fr_3fr] gap-2">
                                            <button type="button" className="flex min-h-12 cursor-pointer items-center justify-center gap-1 rounded-xl border border-orange-200 text-sm font-bold text-orange-800 hover:bg-orange-50"
                                                onClick={() => sunday ? handleSundayAddToCart() : handleCustomizedAddToCart(currentThali, currentCfg.quantity, currentCfg.extraRoti)}>
                                                <ShoppingCart size={16} /> Add to cart
                                            </button>
                                            <button type="button" className="min-h-12 cursor-pointer rounded-xl bg-[#c94208] px-1 text-sm font-bold text-white hover:bg-orange-800 sm:text-base"
                                                onClick={() => sunday ? handleSundayOrderNow() : handleCustomizedOrderNow(currentThali, currentCfg.quantity, currentCfg.extraRoti)}>
                                                Order now · ₹{total}
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <div role="status" className="text-sm text-stone-600">
                                        <p>{selectedSlot} orders are closed.</p>
                                        {(lunchSelected ? state.dinnerSlotAvailable : state.lunchSlotAvailable) && (
                                            <button type="button" className="min-h-11 cursor-pointer font-bold text-orange-800"
                                                onClick={() => setSelectedSlot(lunchSelected ? 'Dinner' : 'Lunch')}>
                                                View {lunchSelected ? 'Dinner' : 'Lunch'} menu →
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </article>
                    )}
                    {!sunday && canServe && available.length < thaliOptions.length && (
                        <p className="mt-3 text-center text-sm text-stone-500">
                            Unavailable today · {thaliOptions.filter(t => !t.isAvailable).map(t => t.name).join(', ')}
                        </p>
                    )}
                </>
            )}
            <WhatsAppChannel placement="menu" />
        </div>
    );
}
