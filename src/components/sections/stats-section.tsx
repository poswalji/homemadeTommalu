"use client";

import { useMealDisplay } from "@/context/homemade-context";
import { motion } from "framer-motion";
import { ShoppingBag, Flame, Clock } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

export function StatsSection() {
  const {lunchOpen,dinnerOpen,loading:isLoading}=useMealDisplay();
  const stats = [
    {icon:<ShoppingBag className="h-8 w-8"/>, value:lunchOpen?'Open':'Closed',label:'Lunch orders',highlight:false},
    {icon:<Clock className="h-8 w-8"/>,value:'11:30 AM–2 PM',label:'Lunch delivery',highlight:false},
    {icon:<Flame className="h-8 w-8"/>,value:dinnerOpen?'Open':'Closed',label:'Dinner orders',highlight:false},
    {icon:<Clock className="h-8 w-8"/>,value:'7:30–10 PM',label:'Dinner delivery',highlight:false}
  ];

  return (
    <section className="py-20 md:py-24 bg-gradient-to-b from-white to-orange-50/50">
      <div className="container px-4 md:px-8 mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <div className="inline-block px-3 py-1 mb-4 text-xs font-semibold tracking-wider text-orange-600 uppercase bg-orange-100 rounded-full">
            Live Status
          </div>
          <h2 className="text-3xl md:text-5xl font-bold mb-6 text-gray-900">
            Today on <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-red-600">Tommalu</span>
          </h2>
          <p className="text-gray-600 max-w-2xl mx-auto text-lg leading-relaxed">
            Delivery times are shown in Indian Standard Time.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className={`bg-white rounded-2xl p-8 text-center shadow-lg hover:shadow-xl transition-all duration-300 border ${
                stat.highlight ? "border-red-200 bg-red-50/30" : "border-gray-100"
              } group relative overflow-hidden`}
            >
              {stat.highlight && (
                <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-bl-full -mr-8 -mt-8 transition-transform duration-500 group-hover:scale-150" />
              )}
              
              <div className="flex justify-center mb-6 relative z-10">
                <div
                  className={`${
                    stat.highlight
                      ? "bg-red-100 group-hover:bg-red-200"
                      : "bg-orange-50 group-hover:bg-orange-100"
                  } rounded-2xl p-4 transition-colors duration-300`}
                >
                  <div className={stat.highlight ? "text-red-500" : "text-orange-600"}>
                    {stat.icon}
                  </div>
                </div>
              </div>
              
              {isLoading && !stat.highlight ? (
                <div className="relative z-10">
                  <Skeleton className="h-10 w-24 mx-auto mb-2" />
                  <Skeleton className="h-5 w-32 mx-auto" />
                </div>
              ) : (
                <div className="relative z-10">
                  <h3
                    className={`text-4xl lg:text-5xl font-bold mb-3 tracking-tight ${
                      stat.highlight ? "text-red-600" : "text-gray-900"
                    }`}
                  >
                    {stat.value}
                  </h3>
                  <p
                    className={`font-semibold ${
                      stat.highlight ? "text-red-500" : "text-gray-600"
                    }`}
                  >
                    {stat.label}
                  </p>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

