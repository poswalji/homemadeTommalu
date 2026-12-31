"use client";

import { PhoneLogin, usePhoneConfig } from "@/components/auth/PhoneLogin";
import { useApp } from "@/context/app-context";
import { apiClient } from "@/lib/axios";
import { useState, useEffect, useRef, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ordersKeys } from "@/config/query.config";
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { useAuthMe } from "@/hooks/api";
import { toast } from "sonner";
import { MapPin, Loader2, Navigation, CheckCircle2, Coins, ArrowLeft, CreditCard, Banknote, ShieldCheck, Smartphone, Plus, Edit2, MessageSquare, Tag, ChevronRight, ChevronDown, Trash2 } from "lucide-react";

interface SavedAddressItem {
    id: string;
    label: string;
    street: string;
    area: string;
    locationLink?: string;
}



function detectAreaFromText(text: string): string {
    if (!text) return "";
    const lower = text.toLowerCase();
    if (lower.includes("nims")) return "Nims";
    if (lower.includes("achrol")) return "Achrol";
    if (lower.includes("talamod") || lower.includes("tala mod") || lower.includes("tala")) return "Talamod";
    return "";
}
import { placeHomemadeOrder, submitSubscription } from "@/services/homemadeService";
import { referralApi } from "@/services/api/referral.api";
import { promotionsApi, type Promotion } from "@/services/api/promotions.api";
import { loadRazorpayScript } from "@/utils/razorpay";
import { useRouter } from "next/navigation";
import Link from "next/link";

const AREAS = ["Nims", "Achrol", "Talamod"];

export default function CheckoutPage() {
    const { data, isLoading } = useAuthMe();
    if (isLoading) return <main className="p-6">Loading checkout…</main>;
    const scope = data?.user?._id || data?.user?.id || 'guest';
    return <CheckoutForm key={scope} scope={scope} user={data?.user} />;
}

function CheckoutForm({scope,user}: {scope:string; user?:import('@/services/api/auth.api').User | null}) {
    const phoneConfig = usePhoneConfig();
    const phoneRequired = phoneConfig.data === true && (!user || user.role === 'customer');
    const verifyFirst = phoneRequired && !user?.verifiedMobile;
    const STORAGE_PROFILE_KEY = 'tommalu_saved_delivery_profile:' + scope;
    const STORAGE_ADDRESSES_KEY = 'tommalu_saved_addresses_list:' + scope;
    const storage = () => scope==='guest' ? sessionStorage : localStorage;
    const locationRequest = useRef(0);
    const addressVersion = useRef(0);
    const hidden = useRef(new Set<string>());
    const addressKey = (value:string) => value.trim().replace(/\s+/g,' ').toLowerCase().replace(/,\s*(achrol|nims|talamod)$/,'');
    function resetMap() {
        locationRequest.current++;
        addressVersion.current++;
        setIsDetectingLocation(false);
        setLocationLink('');
    }
    const router = useRouter();
    const idempotencyKeyRef = useRef<string>("");

    const { state, clearCart, removeFromCart } = useApp();
    const [pendingGateway, setPendingGateway] = useState("");

    const inFlight = useRef(false);

    const pendingKey = "tommalu_pending:" + scope;
    const [finished,setFinished] = useState(false);
    const queryClient = useQueryClient();

    const [orderDetails, setOrderDetails] = useState<any>(null);
    const [specialInstructions, setSpecialInstructions] = useState<string>("");
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const storedOrder = sessionStorage.getItem(pendingKey) || sessionStorage.getItem("checkoutOrderDetails");
        if (storedOrder) {
            try {
                const parsed = JSON.parse(storedOrder);
                if (parsed.pendingGateway && parsed.paymentOwner && parsed.paymentOwner !== scope) {
                    setIsLoading(false);
                    return;
                }
                parsed.checkoutKey ||= crypto.randomUUID();
                idempotencyKeyRef.current = parsed.checkoutKey;
                setPendingGateway(parsed.pendingGateway || "");
                sessionStorage.setItem("checkoutOrderDetails", JSON.stringify(parsed));
                setOrderDetails(parsed);
                if (parsed.specialInstructions) {
                    setSpecialInstructions(parsed.specialInstructions);
                }
            } catch (e) {
                console.error("Failed to parse order details from session storage");

            }
        }
        setIsLoading(false);
    }, [router, pendingKey, scope]);
    function saveCheckout(details: any) {
        if (details.pendingGateway) {
            details = {...details, paymentOwner:scope};
            sessionStorage.setItem(pendingKey, JSON.stringify(details));
        } else sessionStorage.removeItem(pendingKey);
        sessionStorage.setItem("checkoutOrderDetails", JSON.stringify(details));
        setOrderDetails(details);
    }

    function finishCheckout() {
        setFinished(true);
        sessionStorage.removeItem(pendingKey);
        sessionStorage.removeItem("checkoutOrderDetails");
    }

    function showPriceChange(error: any) {
        const quote = error.response?.data?.quote;
        if (!quote) return;
        saveCheckout({ ...orderDetails, itemsTotal: quote.itemsTotal,
            items: orderDetails.lines && quote.itemsTotal !== itemsTotal
                ? orderDetails.items?.map((label:string) => label.split(" — ₹")[0]) : orderDetails.items,
            deliveryCharge: quote.deliveryCharge, totalPrice: quote.finalPrice });
        if (useTokens) {
            setUseTokens(false);
            queryClient.invalidateQueries();
            toast.info("Balance refreshed. Review your total and reselect tokens.");
        } else setAppliedDiscount(quote.discountAmount);
    }

    function completeMeal(orderId?:string) {
        if (orderDetails.cartSnapshot === JSON.stringify(state.cart)) {
            if (Array.isArray(orderDetails.cartIds)) orderDetails.cartIds.forEach((id:string)=>removeFromCart(id));
            else clearCart();
        }
        toast.success("Order placed successfully!");
        queryClient.invalidateQueries({ queryKey: ordersKeys.my() });
        finishCheckout();
        router.replace(!user && orderId ? "/orders/" + encodeURIComponent(orderId) : "/customer/orders");
    }

    const placeOrderMutation = useMutation({
        mutationFn: placeHomemadeOrder,
        onSuccess: (res: any) => {
            if (res?.success) {
                completeMeal(res.data?.orderId);
            } else {
                toast.error(res?.message || "Failed to place order");
            }
        },
        onError: (error: any) => {
            showPriceChange(error);
            console.error("Order failed", error);
            const msg = error.response?.data?.error?.message || error.response?.data?.message || "Failed to place order";
            toast.error(msg);
        },
        onSettled: () => { setIsProcessingPayment(false); inFlight.current = false; },
    });

    const submitSubscriptionMutation = useMutation({
        mutationFn: submitSubscription,
        onSettled: () => { setIsProcessingPayment(false); inFlight.current = false; },
        onSuccess: (res: any) => {
            if (res?.recover) {
                idempotencyKeyRef.current = res.checkoutKey;
                saveCheckout({ ...orderDetails, checkoutKey:res.checkoutKey, pendingGateway:res.order_id });
                setPendingGateway(res.order_id);
                return;
            }
            if (res?.success) {
                toast.success("Subscription request sent successfully!");
                queryClient.invalidateQueries({ queryKey: ['homemade-food', 'subscriptions', 'my'] });
                finishCheckout();
                router.replace("/customer/subscriptions");
            } else {
                toast.error(res?.message || "Failed to submit subscription");
            }
        },
        onError: (error: any) => {
            console.error("Subscription failed", error);
            const msg = error.response?.data?.error?.message || error.response?.data?.message || "Failed to place order";
            toast.error(msg);
        }
    });

    const [paymentMethod, setPaymentMethod] = useState<"online" | "cod">("online");
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const isSubmitting = finished || placeOrderMutation.isPending || submitSubscriptionMutation.isPending || isProcessingPayment;

    // Form States
    const [name, setName] = useState("");
    const [address, setAddress] = useState("");
    const [phone, setPhone] = useState("");
    const [area, setArea] = useState("");
    const [locationLink, setLocationLink] = useState("");
    const [isDetectingLocation, setIsDetectingLocation] = useState(false);
    const [savedAddresses, setSavedAddresses] = useState<SavedAddressItem[]>([]);
    const [selectedAddressId, setSelectedAddressId] = useState<string>("");
    const [isCustomAddressMode, setIsCustomAddressMode] = useState<boolean>(false);
    const [editing, setEditing] = useState(false);
    const [hasLoadedProfile, setHasLoadedProfile] = useState<boolean>(false);
    const [showAllSavedAddresses, setShowAllSavedAddresses] = useState<boolean>(false);

    // Delete single saved address from list & localStorage
    const handleDeleteSavedAddress = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        const removed = savedAddresses.find(a=>a.id===id);
        if (!removed) return;
        hidden.current.add(addressKey(removed.street));
        try { storage().setItem(STORAGE_ADDRESSES_KEY+'.hidden',JSON.stringify([...hidden.current])); } catch {}
        setSavedAddresses(prev => {
            const updated = prev.filter(a => a.id !== id);
            if (typeof window !== "undefined") {
                try {
                    storage().setItem(STORAGE_ADDRESSES_KEY, JSON.stringify(updated));
                } catch (err) { }
            }
            return updated;
        });

        if (selectedAddressId === id || addressKey(address)===addressKey(removed.street)) {
            resetMap();
            setAddress('');
            updateAndSaveProfile({address:'',locationLink:''});
            setSelectedAddressId("");
        }
        toast.info("Address hidden on this device");
    };

    // Memoize displayed addresses to prevent tall vertical stacking & long scrolling
    const displayedAddresses = useMemo(() => {
        if (showAllSavedAddresses || savedAddresses.length <= 2) {
            return savedAddresses;
        }
        // Prioritize currently selected address into top 2 if present
        const selIdx = savedAddresses.findIndex(
            a => a.id === selectedAddressId || (address && a.street.trim().toLowerCase() === address.trim().toLowerCase())
        );
        if (selIdx > 1) {
            const listCopy = [...savedAddresses];
            const [selItem] = listCopy.splice(selIdx, 1);
            return [selItem, listCopy[0]];
        }
        return savedAddresses.slice(0, 2);
    }, [savedAddresses, showAllSavedAddresses, selectedAddressId, address]);

    // Helper to auto-save current delivery details into localStorage
    const updateAndSaveProfile = (updates: Partial<{
        name: string;
        phone: string;
        area: string;
        address: string;
        locationLink: string;
        paymentMethod: "online" | "cod";
    }>) => {
        if (typeof window === "undefined") return;
        try {
            const current = {
                name: updates.name !== undefined ? updates.name : name,
                phone: updates.phone !== undefined ? updates.phone : phone,
                area: updates.area !== undefined ? updates.area : area,
                address: updates.address !== undefined ? updates.address : address,
                locationLink: updates.locationLink !== undefined ? updates.locationLink : locationLink,
                paymentMethod: updates.paymentMethod !== undefined ? updates.paymentMethod : paymentMethod,
                updatedAt: new Date().toISOString()
            };
            storage().setItem(STORAGE_PROFILE_KEY, JSON.stringify(current));
        } catch (e) { }
    };

    // Helper to switch active saved address
    const handleSelectSavedAddress = (item: SavedAddressItem) => {
        setSelectedAddressId(item.id);
        setAddress(item.street);
        const resolvedArea = item.area || detectAreaFromText(item.street) || "Nims";
        setArea(resolvedArea);
        resetMap();
        setLocationLink(item.locationLink || '');
        setIsCustomAddressMode(false);
        updateAndSaveProfile({
            address: item.street,
            area: resolvedArea,
            locationLink: item.locationLink || ""
        });
        toast.success(`Delivery address set to ${item.label}`);
    };

    // Helper to persist used address to recent addresses list on order
    const persistAddressOnOrder = (orderedAddress: string, orderedArea: string, orderedLocation: string) => {
        if (typeof window === "undefined" || !orderedAddress) return;
        try {
            const cleanAddr = orderedAddress.trim();
            hidden.current.delete(addressKey(cleanAddr));
            try { storage().setItem(STORAGE_ADDRESSES_KEY+'.hidden',JSON.stringify([...hidden.current])); } catch {}
            const cleanArea = orderedArea || detectAreaFromText(cleanAddr) || "Nims";
            const newId = `addr-${Date.now()}`;
            const label = cleanAddr.toLowerCase().includes("hostel") ? "Hostel" : "Home";

            setSavedAddresses(prev => {
                const filtered = prev.filter(a => addressKey(a.street) !== addressKey(cleanAddr));
                const updatedList: SavedAddressItem[] = [
                    { id: newId, label, street: cleanAddr, area: cleanArea, locationLink: orderedLocation },
                    ...filtered
                ].slice(0, 4);
                try {storage().setItem(STORAGE_ADDRESSES_KEY, JSON.stringify(updatedList));} catch {}
                return updatedList;
            });

            updateAndSaveProfile({
                name,
                phone,
                area: cleanArea,
                address: cleanAddr,
                locationLink: orderedLocation,
                paymentMethod
            });
        } catch (e) { }
    };

    // 1. Initial Load from LocalStorage
    useEffect(() => {
        if (typeof window === "undefined") return;
        try {
            const savedHidden = JSON.parse(storage().getItem(STORAGE_ADDRESSES_KEY+'.hidden') || '[]');
            if (Array.isArray(savedHidden)) hidden.current = new Set(savedHidden);
            // Transfer only this checkout's delivery draft after a guest signs in.
            const transfer = 'verified-checkout:' + scope;
            const guestDraft = sessionStorage.getItem(transfer);
            sessionStorage.removeItem(transfer);
            const rawProfile = guestDraft || storage().getItem(STORAGE_PROFILE_KEY);
            const rawAddresses = storage().getItem(STORAGE_ADDRESSES_KEY);
            let profileData: any = null;
            let localList: SavedAddressItem[] = [];

            if (rawProfile) {
                profileData = JSON.parse(rawProfile);
                if (profileData.name) setName(profileData.name);
                if (profileData.phone) setPhone(profileData.phone);
                if (profileData.area) setArea(profileData.area);
                if (profileData.address) setAddress(profileData.address);
                if (profileData.locationLink) setLocationLink(profileData.locationLink);
                if (profileData.paymentMethod === "online" || profileData.paymentMethod === "cod") {
                    setPaymentMethod(profileData.paymentMethod);
                }
                setHasLoadedProfile(true);
            }

            if (rawAddresses) {
                const parsed = JSON.parse(rawAddresses);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const unique: SavedAddressItem[] = [];
                    parsed.forEach((item: any) => {
                        if (item && item.street && typeof item.street === "string") {
                            const trimmed = item.street.trim().toLowerCase();
                            if (!unique.some(u => u.street.trim().toLowerCase() === trimmed)) {
                                unique.push(item);
                            }
                        }
                    });
                    localList = unique;
                    setSavedAddresses(unique);
                }
            }

            // Sync selected ID
            if (profileData?.address) {
                const cleanProf = profileData.address.trim().toLowerCase();
                const match = localList.find(a => a.street.trim().toLowerCase() === cleanProf);
                if (match) {
                    setSelectedAddressId(match.id);
                } else if (localList.length === 0) {
                    const fallbackEntry: SavedAddressItem = {
                        id: "last-used",
                        label: profileData.address.toLowerCase().includes("hostel") ? "Hostel" : "Home",
                        street: profileData.address,
                        area: profileData.area || detectAreaFromText(profileData.address) || "Nims",
                        locationLink: profileData.locationLink || ""
                    };
                    setSavedAddresses([fallbackEntry]);
                    setSelectedAddressId("last-used");
                }
            }
        } catch (e) {
            console.warn("Could not read saved checkout profile:", e);
        }
    }, []);

    // 2. Merge Authenticated User Profile & Addresses
    useEffect(() => {
        if (!user) return;

        setName(prev => prev || user.name || "");
        setPhone(prev => prev || user.phone || "");

        if (user.addresses && user.addresses.length > 0) {
            setSavedAddresses(prev => {
                const combined: SavedAddressItem[] = [...prev];
                user.addresses!.forEach((uAddr, idx) => {
                    if (!uAddr?.street || hidden.current.has(addressKey(uAddr.street))) return;
                    const alreadyExists = combined.some(
                        a => addressKey(a.street) === addressKey(uAddr.street)
                    );
                    if (!alreadyExists) {
                        const detectedArea = detectAreaFromText(uAddr.street) || "Nims";
                        combined.unshift({
                            id: `server-${idx}`,
                            label: uAddr.label || "Home",
                            street: uAddr.street,
                            area: detectedArea,
                            locationLink: (uAddr as any).locationLink || ""
                        });
                    }
                });
                return combined.slice(0, 5);
            });

            // If no address selected yet, auto-select the first user address
            setAddress(prev => {
                const idx = user.addresses!.findIndex(a=>a?.street && !hidden.current.has(addressKey(a.street)));
                if (!prev && idx>=0 && addressVersion.current===0) {
                    const first = user.addresses![idx];
                    setSelectedAddressId('server-'+idx);
                    const detected = detectAreaFromText(first.street) || "Nims";
                    setArea(a => a || detected);
                    setHasLoadedProfile(true);
                    return first.street;
                }
                return prev;
            });
        }
    }, [user]);

    // Token State
    const [useTokens, setUseTokens] = useState(false);
    const availableTokens = user?.tokens ?? 0;

    // Coupon Code State
    const [couponCode, setCouponCode] = useState("");

    useEffect(() => {
        const contact = orderDetails?.renewalContact;
        if (!contact) return;
        setName(contact.name || "");
        setPhone(contact.phone || "");
        resetMap();
        setAddress(contact.address || "");
        setArea(detectAreaFromText(contact.address || "") || contact.area || "Nims");
        setSelectedAddressId("");
        setIsCustomAddressMode(true);
    }, [orderDetails?.renewalContact]);

    useEffect(() => {
        if (phoneRequired && user?.verifiedMobile) setPhone(user.verifiedMobile);
    }, [phoneRequired, user?.verifiedMobile, orderDetails?.renewalContact]);

    // Auto-fill referral code from local storage
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const savedRefCode = localStorage.getItem('referralCode');
            if (savedRefCode && orderDetails?.isSubscription && !orderDetails.renewedFrom) {
                setCouponCode(savedRefCode);
            }
        }
    }, [orderDetails]);
    const [appliedDiscount, setAppliedDiscount] = useState(0);
    const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
    const [isOffersModalOpen, setIsOffersModalOpen] = useState(false);
    const [manualCouponInput, setManualCouponInput] = useState("");

    const isSubscription = Boolean(orderDetails?.isSubscription);
    // Base items total
    const itemsTotal = isSubscription
        ? Number(orderDetails?.totalPrice || 0)
        : Number(orderDetails?.itemsTotal || (orderDetails?.totalPrice && orderDetails?.deliveryCharge ? orderDetails.totalPrice - orderDetails.deliveryCharge : orderDetails?.totalPrice) || 0);

    const slot = orderDetails?.slot?.toLowerCase();
    const [closed, setClosed] = useState("");
    useEffect(() => {
        if (isSubscription || !slot || pendingGateway || finished) return;
        let active = true;
        const refresh = async () => {
            try {
                const {data} = await apiClient.get("/homemade/today");
                const current = data?.data?.slots?.[slot];
                if (!active || !current) return;
                setClosed(current.isOpen === false
                    ? (data.data.isServiceOff ? "Service paused" : orderDetails.slot + " orders closed") : "");
                if (Number.isFinite(current.deliveryCharge)) {
                    setOrderDetails((prev:any) => prev.deliveryCharge === current.deliveryCharge
                        ? prev : {...prev, deliveryCharge: current.deliveryCharge});
                }
            } catch { /* Submit still checks availability and prices on the server. */ }
        };
        refresh();
        const timer = window.setInterval(refresh, 60000);
        window.addEventListener("focus",refresh);
        return () => {
            active = false;
            clearInterval(timer);
            window.removeEventListener("focus",refresh);
        };
    }, [isSubscription, slot, orderDetails?.slot, pendingGateway, finished]);

    // Dynamic Delivery Fee in IST:
    // Lunch after 1:00 PM (13:00) -> ₹30
    // Dinner after 9:00 PM (21:00) -> ₹30
    const deliveryCharge = useMemo(() => {
        if (isSubscription) return 0;
        if (orderDetails?.deliveryCharge !== undefined) return Number(orderDetails.deliveryCharge);
        const istDate = new Date(Date.now() + 19800000);
        const totalMinutes = istDate.getUTCHours() * 60 + istDate.getUTCMinutes();
        if (orderDetails?.slot === 'Lunch') {
            return totalMinutes >= 13 * 60 ? 30 : 0;
        } else if (orderDetails?.slot === 'Dinner') {
            return totalMinutes >= 21 * 60 ? 30 : 0;
        }
        return 0;
    }, [isSubscription, orderDetails]);

    const orderSubtotalWithDelivery = itemsTotal + deliveryCharge;
    const maxTokenDiscount = Math.max(0, orderSubtotalWithDelivery - appliedDiscount);
    const tokenDiscount = useTokens ? Math.min(availableTokens / 10, maxTokenDiscount) : 0;
    const finalAmountToPay = Math.max(0, orderSubtotalWithDelivery - appliedDiscount - tokenDiscount);

    const [offers, setOffers] = useState<Promotion[]>([]);
    const [offersMessage,setOffersMessage] = useState("");
    useEffect(() => {
        if (!isOffersModalOpen || isSubscription) return;
        let active = true;
        setOffers([]);
        setOffersMessage("Loading offers…");
        promotionsApi.getActivePromotions().then(result => {
            if (!active) return;
            const list = (result.data || []).filter(p => p.type !== 'buy_one_get_one');
            setOffers(list);
            setOffersMessage(list.length ? "" : "No active offers right now.");
        }).catch(() => { if (active) setOffersMessage("Could not load offers. Enter a code above."); });
        return () => { active = false; };
    }, [isOffersModalOpen,isSubscription]);

    if (!isLoading && !orderDetails) {
        return <main className="mx-auto max-w-md px-5 py-16 text-center">
            <h1 className="text-2xl font-bold text-[#301b10]">Choose a meal to get started</h1>
            <p className="my-4 text-stone-600">Your checkout is empty.</p>
            <Link href="/#homemadefood" className="block rounded-xl bg-[#c94208] p-3 font-bold text-white">View today’s menu</Link>
            <Link href="/#subscription-plans" className="mt-2 block p-3 font-bold text-orange-800">Explore tiffin plans</Link>
        </main>;
    }
    if (isLoading || !orderDetails) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
            </div>
        );
    }

    const handleApplySpecificCoupon = async (codeToApply: string) => {
        if (!codeToApply) return;
        const normalized = codeToApply.trim().toUpperCase();

        if (normalized === "THALI30" && Number(orderDetails?.quantity || 1) < 3) {
            toast.error("THALI30 requires at least 3 thalis in order");
            return;
        }

        setIsApplyingCoupon(true);
        try {
            if (orderDetails?.isSubscription) {
                const res = await referralApi.validateCode(normalized);
                if (res.success && res.data) {
                    setCouponCode(normalized);
                    setAppliedDiscount(res.data.discountAmount);
                    setUseTokens(false);
                    setIsOffersModalOpen(false);
                    toast.success(`Referral applied! You saved ₹${res.data.discountAmount}`);
                } else {
                    toast.error(res.message || "Invalid referral code");
                }
            } else {
                const res = await promotionsApi.validatePromotion({
                    code: normalized,
                    orderAmount: itemsTotal, quantity: orderDetails.quantity, slot: orderDetails.slot,
                    phone: phone.trim()
                });
                if (res.valid && res.data && Number.isFinite(res.data.discount) && res.data.discount > 0) {
                    setCouponCode(normalized);
                    setAppliedDiscount(res.data.discount);
                    setUseTokens(false);
                    setIsOffersModalOpen(false);
                    toast.success(`Coupon ${normalized} applied! You saved ₹${res.data.discount}`);
                } else {
                    toast.error(res.reason || "Invalid coupon code");
                }
            }
        } catch (err: any) {
            const errorMsg = err.response?.data?.error?.message || err.response?.data?.message || "Failed to validate coupon";
            toast.error(errorMsg);
        } finally {
            setIsApplyingCoupon(false);
        }
    };

    const handleRemoveDiscount = () => {
        setCouponCode("");
        setAppliedDiscount(0);
        toast.info("Coupon removed");
    };

    const availableOffersList = offers.map(offer => {
        const missing = (offer.minOrderAmount || 0) - itemsTotal;
        const hint = offer.code === "THALI30" && orderDetails.quantity < 3 ? "Requires 3 thalis"
            : missing > 0 ? "Add ₹" + Number(missing.toFixed(2)) + " more to unlock"
            : offer.type === "free_delivery" && !deliveryCharge ? "Delivery is already free" : "";
        return {code:offer.code, title:offer.name, isEligible:!hint, ineligibleHint:hint,
            desc: [offer.description, offer.targetUsers === "new_users" || offer.code === "FIRST20"
                ? "First order only" : offer.targetUsers === "existing_users" ? "Returning customers" : ""]
                .filter(Boolean).join(" · ")};
    });

    const handleDetectLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported by your browser");
            return;
        }

        const request = ++locationRequest.current;
        setIsDetectingLocation(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                if(request!==locationRequest.current) return;
                const { latitude, longitude } = position.coords;
                const mapLink = `https://maps.google.com/?q=${latitude},${longitude}`;
                setLocationLink(mapLink);
                updateAndSaveProfile({ locationLink: mapLink });
                setIsDetectingLocation(false);
                toast.success("Location detected successfully!");
            },
            (error) => {
                if(request!==locationRequest.current) return;
                setIsDetectingLocation(false);
                toast.error("Failed to detect location. Please enable location services.");
                console.error("Location error:", error);
            },
            { enableHighAccuracy: true }
        );
    };

    const recoverPayment = (gatewayId: string) => {
        const payload = { idempotencyKey: idempotencyKeyRef.current, razorpayOrderId: gatewayId, paymentMethod: "online" };
        if (isSubscription) submitSubscriptionMutation.mutate(payload);
        else placeOrderMutation.mutate(payload);
    };

    if (pendingGateway) {
        return <main className="max-w-md mx-auto p-6 mt-12 space-y-4">
            <h1 className="text-xl font-bold">Check your payment</h1>
            <p>If money was debited, do not pay again. Check below to finish your order.
                If it stays pending, share this reference with Tommalu.</p>
            <code className="block break-all">{pendingGateway}</code>
            <button className="bg-orange-600 text-white rounded-xl p-3 w-full" disabled={isSubmitting}
                onClick={() => recoverPayment(pendingGateway)}>Check payment and finish order</button>
            <button className="underline p-3" disabled={isSubmitting} onClick={async () => {
                if (!window.confirm("Only continue if payment was cancelled and no money was debited.")) return;
                {
                    setIsProcessingPayment(true);
                    try {
                        const result = await apiClient.post(isSubscription ? "/subscriptions/request" : "/homemade/order", {
                            idempotencyKey:idempotencyKeyRef.current, razorpayOrderId:pendingGateway, cancelUnpaid:true
                        });
                        if (result.data.cancelled !== true) { recoverPayment(pendingGateway); return; }
                    } catch {
                        toast.error("Check your payment before starting another checkout.");
                        return;
                    } finally { setIsProcessingPayment(false); }
                }
                const checkoutKey = crypto.randomUUID();
                idempotencyKeyRef.current = checkoutKey;
                saveCheckout({ ...orderDetails, pendingGateway: undefined, checkoutKey });
                setPendingGateway("");
            }}>I cancelled without paying</button>
        </main>;
    }

    const handleConfirm = async () => {
        if (closed || isSubmitting || isApplyingCoupon || phoneConfig.isLoading) return;
        if (verifyFirst || (phoneRequired && user?.verifiedMobile !== phone.trim())) {
            if (!/^[6-9]\d{9}$/.test(phone.replace(/\D/g,"").replace(/^91(?=\d{10}$)/,""))) {
                setEditing(true);
                toast.error("Enter your mobile number");
                requestAnimationFrame(() => document.getElementById('phone')?.focus());
            } else {
                document.getElementById('phone-login')?.scrollIntoView({block:'center',behavior:'smooth'});
            }
            return;
        }
        const effectiveArea = area || detectAreaFromText(address) || "Nims";
        const cleanName = (name || "").trim();
        const cleanPhone = (phone || "").trim();
        const cleanAddress = (address || "").trim();

        if (!cleanName || !cleanAddress || !cleanPhone) {
            toast.error("Please fill in all delivery details (Name, Phone & Address)");
            document.getElementById(!cleanName ? "name" : !cleanPhone ? "phone" : "address")?.focus();
            const deliveryCard = document.getElementById("delivery-details-card");
            if (deliveryCard) {
                deliveryCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return;
        }

        if (!/^\d{10}$/.test(cleanPhone)) {
            setEditing(true);
            toast.error("Please enter a valid 10-digit mobile number");
            document.getElementById("phone")?.focus();
            return;
        }

        // Persist used details in localStorage immediately for future 1-click checkout
        persistAddressOnOrder(cleanAddress, effectiveArea, locationLink);

        if (inFlight.current) return;
        const meal = {
            customerName: cleanName, mobileNumber: cleanPhone, customerEmail: user?.email || "",
            area: effectiveArea, customAddress: cleanAddress, quantity: orderDetails.quantity,
            thaliType: orderDetails.thaliType, lines: orderDetails.lines,
            extraRotiCount: orderDetails.extraRotiCount || 0,
            specialInstructions: specialInstructions.trim(),
            slot: orderDetails.slot, itemsTotal, deliveryCharge, locationLink,
            promoCode: appliedDiscount > 0 ? couponCode : undefined, useTokens,
            idempotencyKey: idempotencyKeyRef.current,
            expectedPaise: Math.round(finalAmountToPay * 100)
        };
        const subscription = {
            planId: orderDetails.planId, renewedFrom: orderDetails.renewedFrom,
            customerName: cleanName, mobileNumber: cleanPhone,
            deliveryAddress: { street: cleanAddress, city: effectiveArea, pincode: '303002' },
            quantity: orderDetails.quantity, duration: orderDetails.duration || 30,
            referralCode: appliedDiscount > 0 ? couponCode : undefined, redeemTokens: useTokens,
            expectedPaise: meal.expectedPaise, idempotencyKey: meal.idempotencyKey
        };

        // STEP 2: Online Payment via Razorpay Standard Checkout
        if (paymentMethod === "online" && finalAmountToPay > 0) {
            const amountInPaise = Math.round(finalAmountToPay * 100);
            if (amountInPaise < 100) {
                toast.error("Online payment amount must be at least ₹1.00");
                return;
            }

            const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
            if (!razorpayKey) {
                toast.error("Razorpay Key is not configured. Please check environment variables.");
                return;
            }

            inFlight.current = true;
            setIsProcessingPayment(true);

            try {
                // Ensure Razorpay SDK is loaded
                const isLoaded = await loadRazorpayScript();
                if (!isLoaded || typeof (window as any).Razorpay === "undefined") {
                    toast.error("Failed to load Razorpay payment gateway. Please check your connection.");
                    inFlight.current = false;
                    setIsProcessingPayment(false);
                    return;
                }

                const rzpOrder = (await apiClient.post(
                    isSubscription ? "/subscriptions/prepare" : "/homemade/prepare",
                    isSubscription ? subscription : meal
                )).data;
                if (rzpOrder?.recover) {
                    if (rzpOrder.checkoutKey) idempotencyKeyRef.current = rzpOrder.checkoutKey;
                    saveCheckout({ ...orderDetails, checkoutKey:idempotencyKeyRef.current, pendingGateway: rzpOrder.order_id });
                    setPendingGateway(rzpOrder.order_id);
                    setIsProcessingPayment(false);
                    inFlight.current = false;
                    return;
                }
                if (rzpOrder?.completed) {
                    if (isSubscription) {
                        finishCheckout();
                        queryClient.invalidateQueries({ queryKey: ['homemade-food','subscriptions','my'] });
                        router.replace("/customer/subscriptions");
                    } else completeMeal(rzpOrder.data?.orderId);
                    return;
                }
                if (!rzpOrder || !rzpOrder.order_id) {
                    throw new Error(rzpOrder?.message || "Failed to create payment order");
                }

                // STEP 2: Open Razorpay modal with order_id
                let handled = false;
                const options = {
                    key: razorpayKey,
                    amount: rzpOrder.amount,
                    currency: rzpOrder.currency || "INR",
                    name: "Tommalu Kitchen",
                    description: orderDetails.isSubscription
                        ? "Subscription Plan Payment - Tommalu"
                        : `${orderDetails.thaliName || "Homemade Thali"} (${orderDetails.slot || "Meal"}) x${orderDetails.quantity}`,
                    image: "/favicon.ico",
                    order_id: rzpOrder.order_id,
                    prefill: {
                        name: cleanName || user?.name || "",
                        email: user?.email || "",
                        contact: cleanPhone || user?.phone || "",
                        method: "upi",
                    },
                    notes: {
                        slot: orderDetails.slot || "Meal",
                        quantity: orderDetails.quantity,
                        customerName: cleanName,
                        customerPhone: cleanPhone,
                    },
                    theme: {
                        color: "#ea580c",
                    },
                    config: {
                        display: {
                            blocks: {
                                upi: {
                                    name: "Pay via UPI (GPay / PhonePe / Paytm / QR)",
                                    instruments: [
                                        {
                                            method: "upi",
                                        },
                                    ],
                                },
                                other: {
                                    name: "Cards, NetBanking & Wallets",
                                    instruments: [
                                        {
                                            method: "card",
                                        },
                                        {
                                            method: "netbanking",
                                        },
                                        {
                                            method: "wallet",
                                        },
                                    ],
                                },
                            },
                            sequence: ["block.upi", "block.other"],
                            preferences: {
                                show_default_blocks: true,
                            },
                        },
                    },
                    handler: function () {
                        if (handled) return;
                        handled = true;
                        // The server checks the saved gateway order and captured amount.
                        setPendingGateway(rzpOrder.order_id);
                        recoverPayment(rzpOrder.order_id);
                    },
                    modal: {
                        ondismiss: function () {
                            if (handled) return;
                            toast.info("Payment window closed. Check payment status before retrying.");
                            setPendingGateway(rzpOrder.order_id);
                            inFlight.current = false;
                            setIsProcessingPayment(false);
                        }
                    }
                };

                const razorpayInstance = new (window as any).Razorpay(options);

                razorpayInstance.on("payment.failed", function (response: any) {
                    console.error("Payment failed:", response.error);
                    const errMsg =
                        response.error?.description ||
                        response.error?.reason ||
                        "Payment processing failed";
                    toast.error(`Payment failed: ${errMsg}`);
                });

                saveCheckout({ ...orderDetails, pendingGateway: rzpOrder.order_id });
                setPendingGateway(rzpOrder.order_id);
                razorpayInstance.open();
            } catch (err: any) {
                showPriceChange(err);
                console.error("Failed to start payment:", err);
                const errMsg = err.response?.data?.error?.message || err.response?.data?.message || err.message || "Failed to start payment";
                toast.error(errMsg);
                inFlight.current = false;
                setIsProcessingPayment(false);
            }
            return;
        }

        // Cash on delivery or fully covered by tokens
        if (orderDetails.isSubscription) {
            inFlight.current = true;
            submitSubscriptionMutation.mutate(subscription);
        } else {
            inFlight.current = true;
            placeOrderMutation.mutate({ ...meal, paymentMethod: "cash_on_delivery" });
        }
    };

    const money = (value: number) => "₹" + value.toLocaleString("en-IN", {
        minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2
    });
    const discount = appliedDiscount || tokenDiscount;
    const deliveryReady = name.trim() && address.trim() && /^\d{10}$/.test(phone.trim());
    const compact = !verifyFirst && deliveryReady && !editing && (hasLoadedProfile || selectedAddressId || orderDetails.renewalContact);
    const online = paymentMethod === "online" && finalAmountToPay > 0;
    const action = verifyFirst ? "Verify mobile" : online ? "Pay now" : orderDetails.renewedFrom ? "Request renewal"
        : isSubscription ? "Subscribe" : "Place order";
    const panel = "min-w-0 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:rounded-3xl sm:p-6";
    const heading = "flex items-center gap-2 text-lg font-bold tracking-tight text-[#301b10]";
    const field = "mt-1.5 block min-h-12 w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3 py-2 text-base font-normal text-stone-900 placeholder:text-stone-400 focus:border-orange-700 focus:outline-2 focus:outline-orange-100";
    const renewing = !!orderDetails.renewedFrom;
    const offerLabel = isSubscription ? "Referral code" : "Coupon code";
    const back = orderDetails.renewedFrom ? "/customer/subscriptions" : isSubscription ? "/#subscription-plans" : "/#homemadefood";

    return (
        <main className="min-h-screen bg-[#faf9f6] px-3 pb-[calc(8rem+env(safe-area-inset-bottom))] text-stone-900 sm:px-6 lg:pb-14">
            <div className="mx-auto max-w-5xl">
                <header className="flex items-center gap-3 py-4 sm:py-6">
                    <Link href={back} aria-label="Back to selection" className="grid size-11 shrink-0 place-items-center rounded-full border border-stone-200 bg-white hover:bg-orange-50">
                        <ArrowLeft size={20} />
                    </Link>
                    <h1 className="text-xl font-bold leading-tight tracking-tight text-[#301b10] sm:text-3xl">
                        {orderDetails.renewedFrom ? "Renew subscription" : isSubscription ? "Subscription checkout" : "Checkout"}
                    </h1>
                    <span className="ml-auto hidden text-xl font-bold text-orange-700 sm:block">Tommalu</span>
                </header>
                <div className="grid items-start gap-4 lg:grid-cols-[1.22fr_1fr] lg:gap-6">
                    <div className="min-w-0 space-y-4">
                        <section className="rounded-2xl border border-[#f3d5b4] bg-[#fff3e2] p-4 sm:rounded-3xl sm:p-6">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-orange-800">
                                        {isSubscription ? "Tiffin plan" : [orderDetails.slot, orderDetails.date].filter(Boolean).join(" · ")}
                                    </p>
                                    <h2 className="mt-1 text-lg font-bold leading-tight tracking-tight text-[#301b10] wrap-anywhere">
                                        {isSubscription ? orderDetails.planName : orderDetails.thaliName || "Regular Thali"}
                                    </h2>
                                </div>
                                <Link href={back} className="flex min-h-10 shrink-0 items-center gap-1 text-sm font-bold text-orange-800 hover:underline">
                                    <Edit2 size={14} /> Change
                                </Link>
                            </div>
                            <p className="mt-2 text-sm text-stone-700">
                                {isSubscription ? 'Quantity' : 'Plates'} · {orderDetails.quantity || 1}
                                {!isSubscription && orderDetails.extraRotiCount > 0 && ' · Extra roti × ' + orderDetails.extraRotiCount}
                            </p>
                            {!isSubscription && (
                                <>
                                    {orderDetails.items?.length > 0 && (
                                        <details className="group mt-2 border-t border-orange-200/80">
                                            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold">
                                                {orderDetails.lines ? 'Order items' : 'What’s included'}
                                                <ChevronDown size={16} className="group-open:rotate-180" />
                                            </summary>
                                            <ul className="space-y-1 pb-2 text-sm text-stone-700 wrap-anywhere">
                                                {orderDetails.items.map((item: string, i: number) => <li key={i}>{item}</li>)}
                                            </ul>
                                        </details>
                                    )}
                                    <details className="group">
                                        <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-orange-900">
                                            <MessageSquare size={16} />{specialInstructions ? "Edit kitchen note" : "Add kitchen note"}
                                            <ChevronDown size={16} className="ml-auto group-open:rotate-180" />
                                        </summary>
                                        <div className="flex flex-wrap gap-1.5 pt-2">
                                            {["Extra Chawal", "Kam Teekha", "Bina Pyaj-Lahsun", "Extra Salad", "Roti par Ghee"].map(tag => {
                                                const tags = specialInstructions.split(",").map(s => s.trim()).filter(Boolean);
                                                const checked = tags.includes(tag);
                                                return <button key={tag} type="button" aria-pressed={checked}
                                                    className="min-h-9 cursor-pointer rounded-full border border-orange-200 bg-white px-3 text-sm aria-pressed:bg-orange-200"
                                                    onClick={() => setSpecialInstructions((checked ? tags.filter(s => s !== tag) : [...tags, tag]).join(", "))}>{tag}</button>;
                                            })}
                                        </div>
                                        <input aria-label="Kitchen note" value={specialInstructions} onChange={e => setSpecialInstructions(e.target.value)}
                                            placeholder="Add a request" className={field} />
                                        {specialInstructions && <button className="min-h-10 text-sm font-semibold text-orange-800" onClick={() => setSpecialInstructions("")}>Clear note</button>}
                                    </details>
                                </>
                            )}
                        </section>

                        <section id="delivery-details-card" className={panel}>
                            <div className="flex items-center justify-between gap-2">
                                <h2 className={heading}><MapPin size={19} className="text-orange-700" />Delivery details</h2>
                                {compact && <button className="flex min-h-11 cursor-pointer items-center gap-1 text-sm font-bold text-orange-800" onClick={() => setEditing(true)}>
                                    <Edit2 size={14} /> Edit
                                </button>}
                            </div>
                            {compact ? (
                                <div className="mt-2 space-y-1 text-sm wrap-anywhere">
                                    <p className="font-semibold">{name} · {phone}</p>
                                    <p className="leading-relaxed text-stone-600">{address} · {area || "Nims"}</p>
                                    {locationLink && <p className="text-green-800">GPS location attached</p>}
                                </div>
                            ) : (
                                <div className="mt-4 space-y-4">
                                    {savedAddresses.length > 0 && (
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                                                Saved addresses
                                                <button className="flex min-h-10 cursor-pointer items-center gap-1 text-orange-800" onClick={() => {
                                                    setIsCustomAddressMode(true);
                                                    setSelectedAddressId("");
                                                    resetMap();
                                                    updateAndSaveProfile({address:"", locationLink:""});
                                                    setAddress("");
                                                    document.getElementById("address")?.focus();
                                                }}><Plus size={16} /> New address</button>
                                            </div>
                                            {displayedAddresses.map(saved => {
                                                const active = selectedAddressId === saved.id || (!isCustomAddressMode && address.trim().toLowerCase() === saved.street.trim().toLowerCase());
                                                return (
                                                    <div key={saved.id} className={`flex items-center rounded-xl border ${active ? "border-orange-600 bg-orange-50" : "border-stone-200"}`}>
                                                        <button aria-pressed={active} onClick={() => handleSelectSavedAddress(saved)} className="min-w-0 flex-1 cursor-pointer p-3 text-left text-sm wrap-anywhere">
                                                            <span className="block font-bold">{saved.label || "Home"} · {saved.area || "Nims"}</span>
                                                            {saved.street}
                                                        </button>
                                                        <button aria-label={'Hide address on this device: ' + saved.street} onClick={e => handleDeleteSavedAddress(e, saved.id)}
                                                            className="grid size-11 shrink-0 cursor-pointer place-items-center text-stone-500 hover:text-red-700"><Trash2 size={16} /></button>
                                                    </div>
                                                );
                                            })}
                                            {savedAddresses.length > 2 && <button className="min-h-10 text-sm font-bold text-orange-800" onClick={() => setShowAllSavedAddresses(v => !v)}>
                                                {showAllSavedAddresses ? "Show fewer" : "View all addresses"}
                                            </button>}
                                        </div>
                                    )}
                                    <div className="grid gap-3 text-sm font-semibold sm:grid-cols-2">
                                        <label className="min-w-0">Full name
                                            <input id="name" autoComplete="name" required value={name} className={field} placeholder="Your name"
                                                onChange={e => {setName(e.target.value); updateAndSaveProfile({name:e.target.value});}} />
                                        </label>
                                        <label className="min-w-0">Mobile number
                                            <input readOnly={phoneRequired && !!user?.verifiedMobile} id="phone" type="tel" inputMode="numeric" autoComplete="tel-national" required
                                                value={phone} className={field} placeholder="10-digit mobile number"
                                                onChange={e => {if (!isSubscription && appliedDiscount) handleRemoveDiscount(); const digits = e.target.value.replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'').slice(0,10); setPhone(digits); updateAndSaveProfile({phone:digits});}} />
                                        </label>
                                        <label className="min-w-0 sm:col-span-2">Area or campus
                                            <select className={field} id="area" value={area || "Nims"} onChange={e => {
                                                const val = e.target.value;
                                                setArea(val);
                                                setSelectedAddressId("");
                                                setIsCustomAddressMode(true);
                                                resetMap();
                                                updateAndSaveProfile({area:val,locationLink:""});
                                            }}>
                                                {AREAS.map(a => <option key={a}>{a}</option>)}
                                            </select>
                                        </label>
                                        <label className="min-w-0 sm:col-span-2">Delivery address
                                            <textarea id="address" value={address} autoComplete="street-address" required rows={2}
                                                className={field} placeholder="House or hostel, room number and landmark"
                                                onChange={e => {
                                                    const val = e.target.value;
                                                    resetMap();
                                                    setSelectedAddressId("");
                                                    setAddress(val);
                                                    const detected = detectAreaFromText(val);
                                                    if (detected) setArea(detected);
                                                    updateAndSaveProfile({address:val,area:detected || area || "Nims",locationLink:""});
                                                }} />
                                        </label>
                                    </div>
                                    <button type="button" onClick={handleDetectLocation} disabled={isDetectingLocation}
                                        className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-orange-200 px-2 text-sm font-semibold text-orange-800">
                                        {isDetectingLocation ? <><Loader2 size={16} className="animate-spin" /> Detecting location…</>
                                            : locationLink ? <><CheckCircle2 size={16} /> GPS location attached</>
                                            : <><Navigation size={16} /> Add GPS location (optional)</>}
                                    </button>
                                    {editing && deliveryReady && <button className="min-h-11 w-full cursor-pointer rounded-xl bg-stone-100 font-semibold" onClick={() => setEditing(false)}>Done</button>}
                                </div>
                            )}
                            {verifyFirst && <PhoneLogin phone={phone} name={name} link={!!user}
                                beforeLogin={account => {
                                    if (!user) {
                                        const key = 'verified-checkout:' + (account._id || account.id);
                                        sessionStorage.setItem(key,JSON.stringify({name,phone,area,address,locationLink,paymentMethod}));
                                        saveCheckout({...orderDetails,specialInstructions});
                                    }
                                }}
                                onSuccess={() => toast.success("Mobile verified. Review your order before payment.")} />}
                            {phoneRequired && user?.verifiedMobile && <p className="flex items-center gap-1 text-sm font-semibold text-green-800">
                                <ShieldCheck size={16}/> Mobile verified</p>}
                        </section>
                    </div>
                    <div className="min-w-0 space-y-4 lg:sticky lg:top-5">
                        <section className={panel}>
                            <h2 className={heading}><CreditCard size={19} className="text-orange-700" />Payment method</h2>
                            <div role="group" aria-label="Payment method" className="mt-4 space-y-2">
                                {(["online", "cod"] as const).map(method => {
                                    const Icon = method === "online" ? Smartphone : Banknote;
                                    return (
                                        <button key={method} type="button" disabled={isSubmitting} aria-pressed={paymentMethod === method}
                                            onClick={() => { setPaymentMethod(method); updateAndSaveProfile({paymentMethod:method}); }}
                                            className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl border border-stone-200 px-3 py-2.5 text-left text-sm font-semibold aria-pressed:border-orange-600 aria-pressed:bg-orange-50">
                                            <Icon size={20} className="shrink-0 text-orange-800" />
                                            <span>{method === "online" ? "Pay online" : "Cash on delivery"}
                                                {method === "online" && <span className="block text-xs font-normal text-stone-600">UPI, cards or net banking</span>}
                                            </span>
                                            <span className={`ml-auto size-5 shrink-0 rounded-full border ${paymentMethod === method ? "border-[6px] border-orange-700" : "border-stone-400"}`} />
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                        <section className={panel}>
                            <h2 className={heading}>Bill summary</h2>
                            {discount > 0 ? (
                                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-green-50 px-3 text-sm font-semibold text-green-800">
                                    <span className="min-w-0 wrap-anywhere">{useTokens ? "Tokens" : couponCode} applied</span>
                                    <button disabled={isSubmitting} onClick={() => useTokens ? setUseTokens(false) : handleRemoveDiscount()}
                                        className="min-h-12 cursor-pointer underline">Remove</button>
                                </div>
                            ) : (
                                <button disabled={isSubmitting} onClick={() => {
                                    setManualCouponInput(isSubscription ? couponCode : "");
                                    setIsOffersModalOpen(true);
                                }} className="mt-4 flex min-h-12 w-full cursor-pointer items-center gap-2 rounded-xl bg-orange-50 px-3 text-left text-sm font-semibold text-orange-900 hover:bg-orange-100">
                                    <Tag size={17} /> {renewing ? "Redeem tokens" : isSubscription ? "Referral code or tokens" : "Coupons & tokens"} <ChevronRight size={17} className="ml-auto" />
                                </button>
                            )}
                            <dl className="mt-4 space-y-2 text-sm text-stone-600">
                                <div className="flex justify-between gap-2"><dt>{isSubscription ? "Plan price" : "Items"}</dt><dd>{money(itemsTotal)}</dd></div>
                                {!isSubscription && <div className="flex justify-between gap-2"><dt>Delivery</dt>
                                    <dd className={deliveryCharge ? "" : "font-semibold text-green-800"}>{deliveryCharge ? money(deliveryCharge) : "Free"}</dd>
                                </div>}
                                {discount > 0 && <div className="flex justify-between gap-2 font-semibold text-green-800">
                                    <dt>{useTokens ? "Token discount" : isSubscription ? "Referral discount" : "Coupon discount"}</dt><dd>−{money(discount)}</dd>
                                </div>}
                                <div className="flex justify-between gap-2 border-t border-dashed border-stone-300 pt-3 text-base font-bold text-stone-900">
                                    <dt>Total</dt><dd>{money(finalAmountToPay)}</dd>
                                </div>
                            </dl>
                            <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-stone-200 bg-white px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-6px_16px_#301b1008] lg:static lg:mt-5 lg:border-0 lg:p-0 lg:shadow-none">
                                <div aria-live="polite" className="shrink-0 lg:hidden">
                                    <p className="text-xs font-semibold text-stone-600">{online ? "Pay online" : finalAmountToPay ? "On delivery" : "Total"}</p>
                                    <strong className="text-xl tabular-nums">{money(finalAmountToPay)}</strong>
                                </div>
                                <button type="button" disabled={!!closed || isSubmitting || isApplyingCoupon || phoneConfig.isLoading} onClick={handleConfirm}
                                    className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#c94208] px-3 py-2 font-bold text-white hover:bg-orange-800 disabled:opacity-60">
                                    {closed ? closed : isSubmitting ? <><Loader2 size={17} className="animate-spin" /> Processing…</>
                                        : <>{action}<span className="hidden lg:inline">· {money(finalAmountToPay)}</span><ChevronRight size={18} /></>}
                                </button>
                            </div>
                            {online && <p className="mt-3 flex items-center justify-center gap-1 text-xs text-stone-600">
                                <ShieldCheck size={15} className="text-green-800" /> Payments secured by Razorpay
                            </p>}
                        </section>
                        <p className="text-center text-xs text-stone-500">Tommalu Kitchen · FSSAI 22226043000221</p>
                    </div>
                </div>
            </div>
            <Dialog open={isOffersModalOpen} onOpenChange={setIsOffersModalOpen}>
                <DialogContent className="flex max-h-[85dvh] w-[94vw] flex-col gap-0 overflow-hidden rounded-2xl bg-white p-0 sm:max-w-md">
                    <div className="border-b border-stone-100 p-5">
                        <DialogTitle className="pr-6 text-lg font-bold">{renewing ? "Redeem tokens" : isSubscription ? "Referral & tokens" : "Coupons & tokens"}</DialogTitle>
                        <DialogDescription className="text-sm text-stone-600">{renewing ? "Referral codes apply only to first subscriptions." : "Use one code or redeem your tokens."}</DialogDescription>
                    </div>
                    <div className="min-h-0 space-y-4 overflow-y-auto p-4">
                        {!renewing && <>
                        <label htmlFor="offer-code" className="block text-sm font-semibold">{offerLabel}</label>
                        <div className="-mt-2 flex items-end gap-2">
                            <input id="offer-code" className={field} value={manualCouponInput} placeholder="Enter code"
                                disabled={isApplyingCoupon} onChange={e => setManualCouponInput(e.target.value.toUpperCase())} />
                            <button type="button" disabled={!manualCouponInput.trim() || isApplyingCoupon}
                                className="min-h-12 cursor-pointer rounded-xl bg-orange-700 px-5 font-semibold text-white disabled:opacity-50"
                                onClick={() => handleApplySpecificCoupon(manualCouponInput)}>
                                {isApplyingCoupon ? "Checking…" : "Apply"}
                            </button>
                        </div>
                        </>}
                        <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 p-3">
                            <div>
                                <p className="flex items-center gap-1 text-sm font-bold"><Coins size={16} />{availableTokens} tokens</p>
                                <p className="text-xs text-stone-700">Worth {money(availableTokens / 10)}</p>
                            </div>
                            <button type="button" disabled={!availableTokens || isApplyingCoupon} className="min-h-11 cursor-pointer text-sm font-bold text-orange-800 disabled:text-stone-500"
                                onClick={() => {
                                    setUseTokens(true);
                                    setCouponCode("");
                                    setAppliedDiscount(0);
                                    setIsOffersModalOpen(false);
                                }}>Redeem</button>
                        </div>
                        {!isSubscription && offersMessage && <p role="status">{offersMessage}</p>}
                        {!isSubscription && availableOffersList.map(offer => (
                            <div key={offer.code} className="flex items-start justify-between gap-2 border-t border-stone-100 pt-3">
                                <div className="min-w-0 text-sm">
                                    <p className="font-bold text-orange-800">{offer.code}</p>
                                    <p>{offer.title}</p>
                                    <p className="mt-1 text-xs text-stone-600">{offer.isEligible ? offer.desc : offer.ineligibleHint}</p>
                                </div>
                                <button type="button" disabled={!offer.isEligible || isApplyingCoupon} aria-label={'Apply ' + offer.code}
                                    className="min-h-11 cursor-pointer px-2 text-sm font-bold text-orange-800 disabled:text-stone-400"
                                    onClick={() => handleApplySpecificCoupon(offer.code)}>Apply</button>
                            </div>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>
        </main>
    );
}
