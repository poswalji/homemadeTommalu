import { WhatsAppChannel } from "@/components/whatsapp-channel";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronRight, MessageCircle, Phone, Star } from "lucide-react";
import { appConfig } from "@/config/app.config";

export function Footer() {
  const { phone, whatsapp, email, address } = appConfig.contact;
  const action = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors focus-visible:outline-offset-4";

  return (
    <footer data-site-footer className="border-t border-orange-100 bg-[#fff7e9] px-4 text-[#301b10]">
      <div className="mx-auto max-w-5xl pt-6 sm:pt-9">
        <div className="grid items-start gap-5 md:grid-cols-2 md:gap-12">
          <div>
            <Link href="/" aria-label="Tommalu home" className="relative block h-[76px] w-32 overflow-hidden rounded-lg">
              <Image src="/logo.png" alt="Tommalu" width={128} height={128} className="absolute -top-6 left-0" />
            </Link>
            <p className="mt-1 text-sm font-medium text-stone-700">Ghar jaisa swad, har roz.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <a href={`tel:${phone.replace(/\s/g, "")}`} className={action + " bg-[#b83b08] text-white hover:bg-orange-900"}>
                <Phone size={17} aria-hidden="true" /> Call us
              </a>
              <a href={`https://wa.me/91${whatsapp}`} target="_blank" rel="noopener noreferrer"
                className={action + " border border-emerald-800/25 bg-white text-emerald-900 hover:bg-emerald-50"}>
                <MessageCircle size={18} aria-hidden="true" /> WhatsApp
              </a>
            </div>
            <WhatsAppChannel placement="footer" />
          </div>
          <div className="md:pt-3">
            <Link href="/customer/orders" className="flex items-center gap-3 rounded-2xl border border-orange-200 bg-white p-4 hover:border-orange-400">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-orange-800">
                <Star size={20} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Review your meal</span>
                <span className="mt-0.5 block text-sm text-stone-600">Choose a delivered order in My Orders.</span>
              </span>
              <ChevronRight className="shrink-0 text-orange-800" size={18} aria-hidden="true" />
            </Link>
            <details className="group mt-2 text-sm">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-semibold [&::-webkit-details-marker]:hidden">
                Kitchen address &amp; contact
                <ChevronDown size={18} className="transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <address className="break-words pb-3 not-italic text-stone-700">
                <p>{address}</p>
                <a href={`mailto:${email}`} className="inline-flex min-h-11 items-center underline underline-offset-4">{email}</a>
                <p>{phone}</p>
              </address>
            </details>
          </div>
        </div>
        <div className="mt-3 flex flex-col items-center border-t border-orange-200/80 pb-5 text-xs text-stone-600 md:mt-7 md:flex-row md:justify-between md:py-3">
          <nav aria-label="Policies" className="flex flex-wrap justify-center gap-x-5 font-semibold md:order-last">
            <Link className="inline-flex min-h-11 items-center hover:underline" href="/privacy-policy">Privacy</Link>
            <Link className="inline-flex min-h-11 items-center hover:underline" href="/terms-of-service">Terms</Link>
            <Link className="inline-flex min-h-11 items-center hover:underline" href="/cookie-policy">Cookies</Link>
          </nav>
          <p className="text-center leading-5">© {new Date().getFullYear()} Tommalu · FSSAI {appConfig.fssaiNumber}</p>
        </div>
      </div>
    </footer>
  );
}
