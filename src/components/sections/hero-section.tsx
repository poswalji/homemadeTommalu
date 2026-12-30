'use client';

import Image from 'next/image';
import { ArrowRight, CalendarDays, Clock3 } from 'lucide-react';
import { useMealDisplay } from '@/context/homemade-context';
import { useSubscriptionPlans } from '@/hooks/api/use-homemade-food';
import styles from './hero-section.module.css';

export function HeroSection() {
   const { selectedSlot, open, loading, priceLabel, status, delivery } = useMealDisplay();
   const { data: plans } = useSubscriptionPlans();

   return (
      <section className={styles.hero} aria-labelledby="hero-heading">
         <div className={styles.layout}>
            <div className={styles.intro}>
               <p className={styles.kicker}>
                  <span className={styles.veg} aria-hidden="true" />
                  Pure veg · Homemade thalis
               </p>
               <h1 id="hero-heading">
                  Ghar jaisa swaad,<br />
                  <em>har roz.
                     <svg aria-hidden="true" viewBox="0 0 280 22" fill="currentColor">
                        <path d="M2 15Q114 -9 268 8Q287 13 266 14Q117 4 12 21Q0 22 2 15Z" />
                     </svg>
                  </em>
               </h1>
               <p className={styles.copy}>Freshly cooked lunch and dinner, delivered to your door. {plans?.data?.length ? 'Order a thali or choose a tiffin plan.' : 'Explore today’s menu.'}</p>
            </div>

            <div className={styles.art}>
               <div className={styles.plate}>
                  <Image src="/thali-regular.jpg" alt="Tommalu thali with roti, dal, sabji, rice and salad"
                     fill priority sizes="(max-width: 759px) 76vw, (max-width: 1200px) 46vw, 540px" />
               </div>
               <svg className={styles.rays} viewBox="0 0 92 84" aria-hidden="true" fill="none"
                  stroke="currentColor" strokeWidth="7" strokeLinecap="round">
                  <path d="M15 45 5 16M40 42 58 5M58 62 88 49" />
               </svg>
               {open && (
                  <div className={styles.price}>
                     <span>From</span>
                     <strong>{priceLabel}</strong>
                  </div>
               )}
            </div>

            <div className={styles.actions}>
               <div className={styles.info} role="status">
                  <span className={open ? styles.open : undefined}>
                     {loading ? 'Checking availability…' : selectedSlot + ' ' + status.toLowerCase()}
                  </span>
                  {open && <span><Clock3 size={16} aria-hidden="true" />{delivery}</span>}
               </div>
               <div className={styles.links}>
                  <a href="#homemadefood">
                     {open ? 'Order ' + selectedSlot : "View menu"}
                     <ArrowRight aria-hidden="true" size={19} />
                  </a>
                  {!!plans?.data?.length && (
                     <a href="#subscription-plans">
                        <CalendarDays aria-hidden="true" size={18} /> Tiffin plans
                     </a>
                  )}
               </div>
            </div>
         </div>
      </section>
   );
}
