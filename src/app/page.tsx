import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";

import { StoreCategoriesSection } from "@/components/sections/store-categories-section";
import { StatsSection } from "@/components/sections/stats-section";
import { HowItWorksSection } from "@/components/sections/how-it-works-section";
import { HeroSection } from "@/components/sections/hero-section";
import { HomemadeSection } from "@/components/sections/homemade-section";
import { SubscriptionPlansSection } from "@/components/sections/subscription-plans-section";

import { WhatsAppButton } from "@/components/ui/whatsapp-button";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col w-full overflow-x-hidden">
      <Header />
      <main className="w-full overflow-x-hidden">
        <HeroSection />
        <section id="homemadefood" className="pt-8 md:pt-14 pb-20 bg-stone-50 w-full overflow-hidden">
          <HomemadeSection />
        </section>
        <SubscriptionPlansSection />
        <StatsSection />
        <HowItWorksSection />
        <WhatsAppButton />
      </main>
      <Footer />
    </div>
  );
}
