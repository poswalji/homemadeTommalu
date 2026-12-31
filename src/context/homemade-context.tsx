"use client";

import {usePathname} from "next/navigation";
import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { getTodayMenu } from "@/services/homemadeService";

export interface ThaliOption {
    id: "regular" | "desiSpecial" | "paneerSpecial";
    name: string;
    price: number;
    isAvailable: boolean;
    badge?: string;
    image?: string;
    dinnerImage?: string;
    items: string[];
}

interface HomemadeState {
    dailySabji: string;
    price: number;
    isAvailable: boolean;
    lunchSlotAvailable: boolean;
    dinnerSlotAvailable: boolean;
    lunchDeliveryCharge?: number;
    dinnerDeliveryCharge?: number;
    menuDate?: string;
    isSunday?: boolean;
    isServiceOff?: boolean;
    sundayItem?: string;
    items: string[]; // Legacy/General items
    lunchItems: string[]; // Explicit Lunch Items
    dinnerItems: string[]; // Explicit Dinner Items
    lunchSabji?: string;
    dinnerSabji?: string;
    paneerSabji?: string;
    availableRotis?: Array<{ type: string; priceExtra: number; isDefault: boolean }>;
    extraRotiPrice?: number;
    sundayLunch?: {
        name: string;
        price: number;
        parathas: string;
        accompaniments: string;
        image: string;
        includes: string[];
    };
    sundayDinner?: {
        name: string;
        price: number;
        image: string;
        includes: string[];
    };
    thalis: {
        regular: ThaliOption;
        desiSpecial: ThaliOption;
        paneerSpecial: ThaliOption;
    };
}

interface HomemadeContextType {
    state: HomemadeState;
    refreshMenu: () => void;
    loading: boolean;
    selectedSlot: 'Lunch' | 'Dinner';
    setSelectedSlot: (slot:'Lunch'|'Dinner')=>void;
}

const HomemadeContext = createContext<HomemadeContextType | undefined>(undefined);

const defaultThalis: {
    regular: ThaliOption;
    desiSpecial: ThaliOption;
    paneerSpecial: ThaliOption;
} = {
    regular: {
        id: "regular",
        name: "Regular Thali",
        price: 99,
        isAvailable: true,
        badge: "Everyday Value",
        image: "/thali-regular.jpg",
        items: ["1 Seasonal Sabji", "4 Roti, Dal", "Rice", "Salad"]
    },
    desiSpecial: {
        id: "desiSpecial",
        name: "Desi Special Thali",
        price: 119,
        isAvailable: false,
        badge: "Desi Ghee & Raita",
        image: "/thali-desi.jpg",
        items: ["1 Seasonal Sabji", "Dal", "6 Ghee Roti / Chawal", "Boondi Raita", "Lahsun Chutney", "Salad"]
    },
    paneerSpecial: {
        id: "paneerSpecial",
        name: "Paneer Special Thali",
        price: 199,
        isAvailable: false,
        badge: "Royal Paneer Feast",
        image: "/thali-paneer.jpg",
        items: ["1 Paneer Sabji", "Dal", "4 Ghee Roti", "Jeera Rice", "Boondi Raita", "Salad", "1 Gulab Jamun"]
    }
};

const defaultState: HomemadeState = {
    dailySabji: "Loading...",
    price: 0,
    isAvailable: false,
    lunchSlotAvailable: false,
    dinnerSlotAvailable: false,
    lunchDeliveryCharge: 0,
    dinnerDeliveryCharge: 0,
    items: [],
    lunchItems: [],
    dinnerItems: [],
    lunchSabji: "",
    dinnerSabji: "",
    availableRotis: [],
    extraRotiPrice: 10,
    isServiceOff: false,
    paneerSabji: "Paneer Butter Masala",
    thalis: defaultThalis
};

export function HomemadeProvider({ children }: { children: ReactNode }) {
    const [state, setState] = useState<HomemadeState>(defaultState);
    const [loading, setLoading] = useState(true);

    const [selectedSlot,setSelectedSlot]=useState<'Lunch'|'Dinner'>('Lunch');
    const generation=React.useRef(0);
    const fetchMenu = async (background=false) => {
        const request=++generation.current;
        try {
            if (!background) setLoading(true);
            const res = await getTodayMenu();
            if (request!==generation.current) return;
            if (!res.success) throw new Error('Menu unavailable');
            if (res.success) {
                const data = res.data;
                const isSunday = data.isSunday;

                // Construct display string for Sabji (fallback)
                let sabjiDisplay = "";
                let price = 0;
                let lunchSabji = "";
                let dinnerSabji = "";
                let lunchItems: string[] = [];
                let dinnerItems: string[] = [];

                let sundayLunchData = undefined;
                let sundayDinnerData = undefined;

                if (isSunday) {
                    const sm = data.sundayMenu || {};
                    const lp = data.product?.lunchProduct;
                    const dp = data.product?.dinnerProduct;

                    sundayLunchData = {
                        name: lp?.name || sm.lunchItemName || "Sunday Special Paratha Menu",
                        price: lp?.price || sm.lunchPrice || 99,
                        parathas: lp?.parathas || sm.parathaTypes || "Aloo Paratha, Paneer Paratha, Pyaj Paratha",
                        accompaniments: lp?.accompaniments || sm.lunchAccompaniments || "Fresh Dahi, Amul Butter, Hari Chutney, Achar",
                        image: lp?.image || sm.lunchImage || "/thali-enhanced.jpg",
                        includes: lp?.includes || ["Special Parathas", "Fresh Dahi", "Butter & Chutney"]
                    };

                    sundayDinnerData = {
                        name: dp?.name || sm.specialItemName || "Sunday Special Feast",
                        price: dp?.price || sm.price || 149,
                        image: dp?.image || sm.image || "/thali-enhanced.jpg",
                        includes: dp?.includes || ["Special Sabzi", "Dal", "Rice", "Roti / Puri", "Dessert"]
                    };

                    sabjiDisplay = `Lunch: ${sundayLunchData.name} | Dinner: ${sundayDinnerData.name}`;
                    price = sundayDinnerData.price;
                    lunchSabji = sundayLunchData.parathas;
                    dinnerSabji = sundayDinnerData.name;
                    lunchItems = sundayLunchData.includes;
                    dinnerItems = sundayDinnerData.includes;
                } else {
                    lunchSabji = data.product.lunchSabji || "Sabji 1";
                    dinnerSabji = data.product.dinnerSabji || "Sabji 2";
                    sabjiDisplay = `Lunch: ${lunchSabji} | Dinner: ${dinnerSabji}`;
                    price = data.product.price;

                    lunchItems = data.product.lunchItems || data.product.includes || [];
                    dinnerItems = data.product.dinnerItems || data.product.includes || [];
                }

                setState({
                    dailySabji: sabjiDisplay,
                    price: price,
                    isAvailable: true,
                    lunchSlotAvailable: data.slots.lunch.isOpen,
                    dinnerSlotAvailable: data.slots.dinner.isOpen,
                    lunchDeliveryCharge: data.slots?.lunch?.deliveryCharge ?? 0,
                    dinnerDeliveryCharge: data.slots?.dinner?.deliveryCharge ?? 0,
                    menuDate: data.date,
                    isSunday: isSunday,
                    sundayItem: isSunday ? (data.product?.dinnerProduct?.name || data.product?.itemName) : undefined,
                    sundayLunch: sundayLunchData,
                    sundayDinner: sundayDinnerData,
                    items: data.product.includes || [],
                    lunchItems: lunchItems,
                    dinnerItems: dinnerItems,
                    lunchSabji,
                    dinnerSabji,
                    paneerSabji: data.paneerSabji || data.product?.paneerSabji || "Paneer Butter Masala",
                    availableRotis: data.weekdayMenu?.availableRotis || [],
                    extraRotiPrice: data.product.extraRotiPrice || 10,
                    isServiceOff: data.isServiceOff || false,
                    thalis: data.thalis ? {
                        regular: {
                            id: "regular",
                            name: data.thalis.regular?.name || "Regular Thali",
                            price: data.thalis.regular?.price ?? price ?? 99,
                            isAvailable: data.thalis.regular?.isAvailable !== false,
                            badge: data.thalis.regular?.badge || "Everyday Value",
                            dinnerImage: data.thalis.regular?.dinnerImage,
                            image: data.thalis.regular?.image || "/thali-regular.jpg",
                            items: data.thalis.regular?.items || ["1 Seasonal Sabji", "4 Roti, Dal", "Rice", "Salad"]
                        },
                        desiSpecial: {
                            id: "desiSpecial",
                            name: data.thalis.desiSpecial?.name || "Desi Special Thali",
                            price: data.thalis.desiSpecial?.price ?? 119,
                            isAvailable: Boolean(data.thalis.desiSpecial?.isAvailable),
                            badge: data.thalis.desiSpecial?.badge || "Desi Ghee & Raita",
                            dinnerImage: data.thalis.desiSpecial?.dinnerImage,
                            image: data.thalis.desiSpecial?.image || "/thali-desi.jpg",
                            items: data.thalis.desiSpecial?.items || ["1 Seasonal Sabji", "Dal", "6 Ghee Roti / Chawal", "Boondi Raita", "Lahsun Chutney", "Salad"]
                        },
                        paneerSpecial: {
                            id: "paneerSpecial",
                            name: data.thalis.paneerSpecial?.name || "Paneer Special Thali",
                            price: data.thalis.paneerSpecial?.price ?? 199,
                            isAvailable: Boolean(data.thalis.paneerSpecial?.isAvailable),
                            badge: data.thalis.paneerSpecial?.badge || "Royal Paneer Feast",
                            dinnerImage: data.thalis.paneerSpecial?.dinnerImage,
                            image: data.thalis.paneerSpecial?.image || "/thali-paneer.jpg",
                            items: data.thalis.paneerSpecial?.items || ["1 Paneer Sabji", "Dal", "4 Ghee Roti", "Jeera Rice", "Boondi Raita", "Salad", "1 Gulab Jamun"]
                        }
                    } : defaultThalis
                });
            }
        } catch (error) {
            console.error("Failed to fetch homemade menu", error);
            if (request!==generation.current) return;
            setState(prev => ({ ...prev, dailySabji: "Unavailable", isAvailable: false, lunchSlotAvailable:false,dinnerSlotAvailable:false }));
        } finally {
            if (request===generation.current) setLoading(false);
        }
    };

    const path=usePathname() || '/';
    const needsMenu=!['/admin','/delivery'].some(p=>path===p||path.startsWith(p+'/'));
    useEffect(() => {
        if(!needsMenu)return;
        void fetchMenu();
        let last=Date.now();
        const refresh=()=>{
            if (document.hidden) return;
            const now=Date.now();
            // Recheck server-controlled closures and fees on the IST hour.
            if (now-last>=300000 || Math.floor((now+19800000)/3600000)!==Math.floor((last+19800000)/3600000)) {
                last=now;
                void fetchMenu(true);
            }
        };
        const timer=window.setInterval(refresh,15000);
        document.addEventListener('visibilitychange',refresh);
        return ()=>{
            generation.current++;
            clearInterval(timer);
            document.removeEventListener('visibilitychange',refresh);
        };
    }, [needsMenu]);

    const hourIST=new Date(Date.now()+19800000).getUTCHours();
    const preferDinner=hourIST>=15;
    useEffect(()=>{
        const dinner=state.dinnerSlotAvailable && (!state.lunchSlotAvailable || preferDinner);
        setSelectedSlot(dinner ? 'Dinner' : 'Lunch');
    },[state.lunchSlotAvailable,state.dinnerSlotAvailable,preferDinner]);

    return (
        <HomemadeContext.Provider
            value={{
                state,
                refreshMenu: () => void fetchMenu(),
                selectedSlot,setSelectedSlot,
                loading
            }}
        >
            {children}
        </HomemadeContext.Provider>
    );
}

export function useHomemade() {
    const context = useContext(HomemadeContext);
    if (context === undefined) {
        throw new Error("useHomemade must be used within a HomemadeProvider");
    }
    return context;
}


export function useMealDisplay() {
    const {state,loading,selectedSlot}=useHomemade();
    const lunch=selectedSlot==='Lunch';
    const available=Object.values(state.thalis).filter(t=>t.isAvailable);
    const price=state.isSunday
        ? (lunch ? state.sundayLunch?.price : state.sundayDinner?.price)
        : available.length ? Math.min(...available.map(t=>t.price)) : undefined;
    const ready=!loading && state.isAvailable && !state.isServiceOff && !!price;
    const lunchOpen=ready && state.lunchSlotAvailable;
    const dinnerOpen=ready && state.dinnerSlotAvailable;
    const open=lunch ? lunchOpen : dinnerOpen;
    return {selectedSlot,open,lunchOpen,dinnerOpen,loading,
        priceLabel:open ? '₹'+price : '—',
        status:loading ? 'Checking' : open ? 'Open' : !state.isAvailable ? 'Unavailable' : 'Closed',
        delivery:lunch ? '11:30 AM–2 PM' : '7:30–10 PM'};
}
