"use client";

import { useState } from "react";
import { ArrowRight, Check, Clock3, Moon, Sun, SunMoon } from "lucide-react";
import { useAuthMe } from "@/hooks/api";
import { useRouter } from "next/navigation";
import { useSubscriptionPlans } from "@/hooks/api/use-homemade-food";
import type { SubscriptionPlan } from "@/services/api/homemade-food.api";
import { subscriptionDetails } from "@/lib/subscription-checkout";

const slots = [
    { type: "lunch", label: "Lunch", icon: Sun },
    { type: "dinner", label: "Dinner", icon: Moon },
    { type: "both", label: "Both", icon: SunMoon },
] as const;

function planStats(plan: SubscriptionPlan) {
    const days = plan.duration || 30;
    const meals = days * (plan.planType === "both" ? 2 : 1);
    const perMeal = Math.round(Math.round(plan.price * 100) / meals) / 100;
    return { days, meals, perMeal: perMeal.toFixed(2), price: plan.price.toLocaleString("en-IN") };
}

function Tiffin() {
    return (
        <svg aria-hidden="true" viewBox="0 0 150 158" className="w-full">
            <circle cx="78" cy="86" r="65" fill="#ffb049" />
            <ellipse cx="76" cy="138" rx="55" ry="7" fill="#aa4511" opacity=".45" />
            <g strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" stroke="#3d2015" transform="rotate(7 80 90)">
                <path d="M51 56V35q0-12 12-12h24q12 0 12 12v21" fill="none" stroke="#fff2d4" strokeWidth="7" />
                <path d="M32 51h86l-4 71q-1 15-39 15t-39-15z" fill="#ff742f" />
                <path d="M34 77q41 14 82 0l-1 23q-40 15-80 0z" fill="#fff4d5" />
                <path d="M31 49q0-12 44-12t44 12v7q-44 15-88 0z" fill="#fff4d5" />
                <path d="M32 49q43 14 86 0" fill="none" />
                <rect x="63" y="32" width="24" height="10" rx="5" fill="#ff742f" />
                <rect x="68" y="58" width="14" height="61" rx="5" fill="#ffd883" />
                <rect x="65" y="71" width="20" height="20" rx="5" fill="#fff4d5" />
                <path d="M72 81h6" />
                <path d="M45 68v5m1 14v9m1 15v9" stroke="#fff" opacity=".75" />
            </g>
            <path d="M19 34l-8-5m18-5-4-11m98 15 8-9m1 21 12-3" stroke="#ffe5aa" strokeWidth="4" strokeLinecap="round" />
        </svg>
    );
}

export function SubscriptionPlansSection() {
    const router = useRouter();
    const { data: authData } = useAuthMe();
    const { data, isLoading, isError, refetch } = useSubscriptionPlans();
    const [choice, setChoice] = useState<string>();
    const plans = (data?.data ?? []).filter(plan => plan.isActive !== false);
    const options = slots.filter(slot => plans.some(plan => plan.planType === slot.type));
    const selected = plans.find(plan => plan._id === choice) ?? plans[0];

    if (!selected) {
        return (
            <section id="subscription-plans" className="bg-orange-50 px-4 py-10 text-center">
                <h2 className="text-2xl font-bold text-[#301b10]">Tiffin plans</h2>
                <p className="mt-2 text-stone-600" role="status">
                    {isLoading ? "Loading plans…" : isError ? "Couldn’t load plans." : "No plans available right now."}
                </p>
                {isError && <button type="button" onClick={() => refetch()} className="min-h-11 font-bold text-orange-800 underline">Try again</button>}
            </section>
        );
    }

    const { days, meals, price, perMeal } = planStats(selected);
    const durations = plans.filter(p => p.planType === selected.planType)
        .sort((a, b) => (a.duration || 30) - (b.duration || 30));
    const features = (selected.features || []).map(line => line.trim()).filter(Boolean);
    // The public API includes a generated price line and one delivery window per slot.
    const isWindow = (line: string) => /^(Lunch|Dinner)\s+\d{1,2}:\d\d/i.test(line);
    const times = features.filter(isWindow);
    const benefits = features.filter(line => !isWindow(line) && !/^\d+ meals? · ₹[\d,.]+ per meal$/i.test(line))
        .map(line => line.replace(/^(?:🍛|🔁|⏳)\s*/u, "")).filter(Boolean);

    function choosePlan() {
        sessionStorage.setItem("checkoutOrderDetails", JSON.stringify(subscriptionDetails(selected)));
        router.push(authData?.user ? "/checkout" : "/login?returnUrl=%2Fcheckout");
    }

    return (
        <section id="subscription-plans" aria-labelledby="plans-title" className="bg-[#fff7e9] py-9 text-[#301b10] md:py-16">
            <div className="mx-auto max-w-5xl px-3 sm:px-6">
                <h2 id="plans-title" className="mb-5 text-2xl font-bold tracking-tight sm:text-4xl">Tiffin plans</h2>
                {options.length > 1 && (
                    <div role="group" aria-label="Meals per day" className="mb-4 flex gap-1 rounded-2xl border border-orange-100 bg-white p-1">
                        {options.map(({ type, label, icon: Icon }) => (
                            <button key={type} type="button" aria-pressed={selected.planType === type}
                                className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl text-sm font-bold aria-pressed:bg-[#422312] aria-pressed:text-white"
                                onClick={() => {
                                    const matching = plans.filter(plan => plan.planType === type);
                                    setChoice((matching.find(p => (p.duration || 30) === days) ?? matching[0])._id);
                                }}>
                                <Icon size={16} aria-hidden="true" /> {label}
                            </button>
                        ))}
                    </div>
                )}
                {durations.length > 1 && (
                    <div role="group" aria-label="Compare plans" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                        {durations.map(plan => {
                            const stats = planStats(plan);
                            const sameDays = durations.some(p => p._id !== plan._id && (p.duration || 30) === stats.days);
                            return (
                                <button key={plan._id} type="button" aria-pressed={selected._id === plan._id}
                                    onClick={() => setChoice(plan._id)}
                                    className="min-w-0 cursor-pointer rounded-xl border border-stone-200 bg-white p-3 text-left wrap-anywhere aria-pressed:border-orange-700 aria-pressed:ring-1 aria-pressed:ring-orange-700">
                                    {sameDays && <span className="block text-sm">{plan.title}</span>}
                                    <span className="block font-bold">{stats.days} days · ₹{stats.price}</span>
                                    <span className="text-sm text-stone-600">₹{stats.perMeal} / meal</span>
                                </button>
                            );
                        })}
                    </div>
                )}
                <article className="overflow-hidden rounded-3xl border border-[#eedac2] bg-white shadow-sm md:grid md:grid-cols-2">
                    <div className="relative flex items-center justify-between gap-1 overflow-hidden bg-[#402314] p-5 text-white sm:p-7">
                        <div className="min-w-0 wrap-anywhere" aria-live="polite">
                            <h3 className="text-lg font-bold leading-tight text-[#ffcf8c] sm:text-2xl">{selected.title}</h3>
                            <p className="mt-1 text-sm font-medium text-orange-50">{days} days · {meals} meals</p>
                            <p className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">₹{price}</p>
                            <p className="mt-1 text-sm font-semibold text-orange-100">₹{perMeal} per meal</p>
                        </div>
                        <div className="w-[35%] max-w-40 shrink-0"><Tiffin /></div>
                    </div>
                    <div className="flex min-w-0 flex-col gap-4 p-5 sm:p-7">
                        {times.length > 0 && (
                            <div className="flex items-center gap-3 border-b border-stone-100 pb-4">
                                <Clock3 size={19} className="shrink-0 text-orange-700" aria-hidden="true" />
                                <div className="text-sm font-bold sm:text-base">
                                    {times.map(line => <p key={line}>{line}</p>)}
                                </div>
                            </div>
                        )}
                        {benefits.length > 0 && (
                            <ul className="space-y-2.5 text-sm font-medium text-stone-700 sm:text-base">
                                {benefits.map((text, i) => (
                                    <li key={i} className="flex items-start gap-2.5 wrap-anywhere">
                                        <Check aria-hidden="true" size={18} className="mt-0.5 shrink-0 rounded-full bg-green-100 p-0.5 text-green-800" strokeWidth={3} />
                                        {text}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <button type="button" onClick={choosePlan}
                            className="mt-auto flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#c94208] px-3 font-bold text-white hover:bg-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2">
                            Choose plan · ₹{price} <ArrowRight size={18} aria-hidden="true" />
                        </button>
                    </div>
                </article>
            </div>
        </section>
    );
}
