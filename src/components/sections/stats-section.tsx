"use client";

import { ArrowRight, Moon, Sun } from "lucide-react";
import { useHomemade } from "@/context/homemade-context";

export function StatsSection() {
  const { state, loading, refreshMenu, setSelectedSlot } = useHomemade();
  const meals = [
    { name: "Lunch", time: "11:30 AM – 2 PM", icon: Sun, open: state.lunchSlotAvailable, special: state.sundayLunch },
    { name: "Dinner", time: "7:30 – 10 PM", icon: Moon, open: state.dinnerSlotAvailable, special: state.sundayDinner },
  ] as const;
  const regularMenu = Object.values(state.thalis).some(item => item.isAvailable && item.price > 0);

  return (
    <section aria-labelledby="meal-times" className="min-w-0 rounded-3xl bg-[#301b10] px-4 py-5 text-white sm:p-7">
      <h2 id="meal-times" className="text-xl font-bold tracking-tight sm:text-2xl">Today’s deliveries</h2>
      <p className="mt-1 text-sm text-orange-100">Live order status · Delivery times in IST</p>
      {!loading && (state.isServiceOff || !state.isAvailable) ? (
        <div role="status" className="mt-5 rounded-2xl bg-white/10 p-4 text-sm">
          {state.isServiceOff ? "Meal service is paused today." : (
            <>
              <p>We couldn’t load today’s menu.</p>
              <button type="button" onClick={refreshMenu} className="mt-2 min-h-11 rounded-xl bg-orange-100 px-4 font-bold text-orange-950">
                Try again
              </button>
            </>
          )}
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-white/15" aria-busy={loading}>
          {meals.map(({ name, time, icon: Icon, open, special }) => {
            const available = !loading && open && (state.isSunday ? !!special?.price : regularMenu);
            const content = (
              <>
                <span className="hidden size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-orange-200 min-[360px]:flex">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold">{name}</span>
                  <span className="block text-sm text-orange-100">{time}</span>
                </span>
                <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold ${available ? "bg-emerald-100 text-emerald-950" : "bg-white/10 text-stone-100"}`}>
                  {loading ? "Checking" : available ? "Open" : "Closed"}
                  {available && <ArrowRight size={14} aria-hidden="true" />}
                </span>
              </>
            );
            const row = "flex items-center gap-3 py-4";
            return (
              <li key={name}>
                {available ? (
                  <a href="#homemadefood" onClick={() => setSelectedSlot(name)}
                    aria-label={`${name} orders open. Delivery ${time}. View ${name} menu`}
                    className={row + " rounded-lg focus-visible:outline focus-visible:outline-orange-200"}>
                    {content}
                  </a>
                ) : <div className={row}>{content}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
