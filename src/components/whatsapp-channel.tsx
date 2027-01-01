import { ArrowUpRight, Radio } from "lucide-react";

const channel = "https://whatsapp.com/channel/0029VbAtOhUBVJl3zg8A7E3i";

export function WhatsAppChannel({ placement }: { placement: "menu" | "footer" | "order" }) {
  const compact = placement === "footer";
  return (
    <a
      href={channel}
      target="_blank"
      rel="noopener noreferrer"
      data-channel={placement}
      className={"flex items-center gap-3 text-left text-emerald-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 " +
        (compact
          ? "mt-2 min-h-12 justify-center rounded-xl text-sm hover:bg-emerald-50"
          : "rounded-2xl border border-emerald-200 bg-emerald-50 p-3 hover:bg-emerald-100 sm:gap-4 sm:p-4 " +
            (placement === "menu" ? "mt-5" : "mb-4"))}
    >
      <span className={compact ? "text-emerald-800" : "grid size-10 shrink-0 place-items-center rounded-full bg-emerald-800 text-white"}>
        <Radio size={compact ? 18 : 21} aria-hidden />
      </span>
      <span className={compact ? "font-bold" : "min-w-0 flex-1"}>
        <span className="block text-sm font-bold sm:text-base">Follow our WhatsApp channel</span>
        {!compact && (
          <span className="mt-0.5 block text-xs leading-5 text-emerald-900 sm:text-sm">
            Daily lunch &amp; dinner menus, Sunday specials and offers.
          </span>
        )}
      </span>
      <ArrowUpRight size={18} className="shrink-0" aria-hidden />
    </a>
  );
}
