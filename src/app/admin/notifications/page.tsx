"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight, Bell, Bike, CheckCircle2, CircleAlert, CookingPot,
  Gift, LoaderCircle, Megaphone, Moon, PencilLine, RefreshCw, Send,
  Sun, Utensils, X, type LucideIcon,
} from "lucide-react";
import { notificationsApi } from "@/services/api/notifications.api";
import { destinations, notificationPath, templates, type Draft, type Template } from "@/lib/notification-composer";

const icons: Record<Template, LucideIcon> = {
  Custom: PencilLine, Menu: CookingPot, Lunch: Sun, Dinner: Moon,
  Offer: Gift, Tiffin: Utensils, Delivery: Bike, Update: Megaphone,
};
const audiences = { customer: "Customers only", all: "Customers + staff" };
type Audience = keyof typeof audiences;
type Result = Awaited<ReturnType<typeof notificationsApi.broadcast>>["data"];
const field = "block w-full scroll-mb-20 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base leading-6 focus:border-orange-600 focus:outline-2 focus:outline-orange-100";
const primary = "flex scroll-mb-20 min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-3 text-sm font-bold text-white hover:bg-orange-800 disabled:bg-stone-200 disabled:text-stone-500";
const card = "min-w-0 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5";
const number = (count?: number) => count === undefined ? "—" : count.toLocaleString("en-IN");

function Preview({ title, message }: Pick<Draft, "title" | "message">) {
  return (
    <div className="rounded-2xl border border-orange-100 bg-orange-50 p-3.5 [overflow-wrap:anywhere]">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
        <span className="grid size-6 place-items-center rounded-lg bg-orange-700 text-white"><Bell size={14} /></span>
        Tommalu <span className="ml-auto font-normal text-stone-500">now</span>
      </div>
      <p dir="auto" className="font-bold leading-snug">{title.trim() || "Your title"}</p>
      <p dir="auto" className="mt-1 whitespace-pre-wrap text-sm leading-5 text-stone-700">{message.trim() || "Your message will appear here."}</p>
    </div>
  );
}

export default function AdminPushNotificationsPage() {
  const [type, setType] = useState<Template>("Custom");
  const [drafts, setDrafts] = useState<Partial<Record<Template, Draft>>>({});
  const draft = drafts[type] ?? { ...templates[type], link: "" };
  const change = (patch: Partial<Draft>) => setDrafts(prev => ({ ...prev, [type]: { ...draft, ...patch } }));
  const [role, setRole] = useState<Audience>("customer");
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const [result, setResult] = useState<Result | null>(null);
  const [failed, setFailed] = useState(false);

  const stats = useQuery({
    queryKey: ["admin", "broadcast-audience"],
    queryFn: async () => {
      const response = await notificationsApi.getStats();
      if (!response.success || !response.data) throw new Error("Counts unavailable");
      return response.data;
    },
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const counts = stats.isError ? undefined : stats.data;
  const total = role === "customer" ? counts?.totalCustomers : counts?.totalUsers;
  const custom = draft.destination === "custom";
  const path = custom ? notificationPath(draft.link, window.location.origin) : draft.destination;
  const page = destinations.find(([value]) => value === path)?.[1];
  const ready = !!draft.title.trim() && !!draft.message.trim() && !!path && !!total && !stats.isFetching;

  function close() {
    if (lock.current) return;
    if (result?.targetedUsers) {
      setDrafts(prev => ({ ...prev, [type]: undefined }));
      setType("Custom");
      setRole("customer");
    }
    setOpen(false);
    setFailed(false);
    setResult(null);
  }

  async function send() {
    if (!open || lock.current || !ready || !path || result || failed) return;
    lock.current = true;
    setSending(true);
    try {
      const response = await notificationsApi.broadcast({
        title: draft.title.trim(), message: draft.message.trim(), targetRole: role, url: path,
      });
      if (!response.success || !response.data) throw new Error("Broadcast not confirmed");
      setResult(response.data);
      void stats.refetch();
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl pb-16 text-stone-900">
      <header className="mb-4 flex items-center gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-orange-100 text-orange-800"><Bell size={22} /></div>
        <div>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Push notifications</h1>
          <p className="text-sm text-stone-600">In-app inbox and device alerts.</p>
        </div>
      </header>

      <form className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(295px,1fr)]"
        onSubmit={event => { event.preventDefault(); if (ready && !open) setOpen(true); }}>
        <section className={card + " space-y-4"}>
          <fieldset className="min-w-0">
            <legend className="mb-2 font-bold">Message type</legend>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {(Object.keys(templates) as Template[]).map(key => {
                const Icon = icons[key];
                return (
                  <button key={key} type="button" aria-pressed={key === type} onClick={() => setType(key)}
                    className="flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 aria-pressed:border-orange-600 aria-pressed:bg-orange-50 aria-pressed:text-orange-900 sm:text-sm">
                    <Icon size={19} aria-hidden />{key}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="title" className="text-sm font-semibold">Title</label>
              <span className="text-xs tabular-nums text-stone-500">{draft.title.length}/80</span>
            </div>
            <input id="title" className={field} value={draft.title} onChange={event => change({ title: event.target.value })}
              maxLength={80} required placeholder="Write a short headline" />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="message" className="text-sm font-semibold">Message</label>
              <span className="text-xs tabular-nums text-stone-500">{draft.message.length}/200</span>
            </div>
            <textarea id="message" className={field} value={draft.message} onChange={event => change({ message: event.target.value })}
              rows={4} required maxLength={200} placeholder={type === "Offer" ? "Enter your active offer, code and expiry" : "What should people know?"} />
          </div>
          <div>
            <label htmlFor="destination" className="mb-1.5 block text-sm font-semibold">Open on tap</label>
            <select id="destination" value={draft.destination} onChange={event => change({ destination: event.target.value })} className={field}>
              {destinations.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              <option value="custom">Custom Tommalu link</option>
            </select>
            {custom && (
              <div className="mt-2">
                <input aria-label="Tommalu link" className={field} required placeholder="/customer/orders" autoCapitalize="none"
                  value={draft.link} onChange={event => change({ link: event.target.value })} />
                {draft.link && !path && <p role="alert" className="mt-1 text-sm text-red-700">Use a Tommalu page starting with / or a link on this site.</p>}
              </div>
            )}
          </div>
        </section>

        <aside className={card + " space-y-4 lg:sticky lg:top-6"}>
          <div>
            <div className="-mt-2 -mr-2 flex items-center justify-between">
              <h2 className="font-bold" id="audience">Send to</h2>
              <button type="button" className="flex min-h-11 items-center gap-1.5 px-2 text-xs font-semibold text-stone-600"
                disabled={stats.isFetching} onClick={() => void stats.refetch()}>
                <RefreshCw size={14} className={stats.isFetching ? "animate-spin" : ""} /> Refresh
              </button>
            </div>
            <div role="radiogroup" aria-labelledby="audience" className="space-y-2">
              {(["customer", "all"] as const).map(key => (
                <label key={key} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-stone-200 px-3 text-sm has-checked:border-orange-500 has-checked:bg-orange-50">
                  <input type="radio" name="audience" checked={role === key} onChange={() => setRole(key)}
                    value={key} className="size-4 shrink-0 accent-orange-700" />
                  {audiences[key]}
                  <strong className="ml-auto tabular-nums">{number(key === "customer" ? counts?.totalCustomers : counts?.totalUsers)}</strong>
                </label>
              ))}
            </div>
            <div aria-live="polite" className="mt-2 text-xs leading-5 text-stone-600">
              {stats.isError ? <span className="text-red-700">Couldn’t load counts. Tap Refresh to try again.</span>
                : !counts ? "Loading audience…"
                : !total ? "No accounts in this audience."
                : role === "customer" ? number(counts.usersWithPush) + " customers have registered for push."
                : "Includes admins and delivery staff."}
            </div>
          </div>
          <section className="hidden lg:block">
            <h2 className="mb-2 font-bold">Preview</h2>
            <Preview {...draft} />
          </section>
          <button type="submit" disabled={!ready} className={primary}>
            Review &amp; send <ArrowRight size={18} />
          </button>
        </aside>
      </form>

      <Dialog.Root open={open} onOpenChange={value => { if (!value) close(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[10000] bg-stone-950/45" />
          <Dialog.Content className="fixed inset-x-0 bottom-0 z-[10001] mx-auto max-h-[94dvh] w-full max-w-md space-y-4 overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-stone-900 outline-none sm:bottom-1/2 sm:translate-y-1/2 sm:rounded-3xl">
            <Dialog.Close disabled={sending} aria-label="Close" className="absolute top-2 right-2 grid size-11 place-items-center rounded-full hover:bg-stone-100"><X size={20} /></Dialog.Close>
            <Dialog.Title className="pr-8 text-xl font-bold" aria-live="polite">
              {result ? (result.targetedUsers ? "Sent to inboxes" : "No recipients") : failed ? "Send status unknown" : "Review notification"}
            </Dialog.Title>
            <Dialog.Description className="text-sm text-stone-700">
              {result ? audiences[role] : failed ? "Check whether the notification arrived before sending again. Your draft is saved on this page."
                : <><strong>{audiences[role]}</strong> · {number(total)} accounts. This will send immediately.</>}
            </Dialog.Description>
            {result ? (
              <>
                <div role="status" className="space-y-3 rounded-xl bg-stone-50 p-4 text-sm">
                  <p className="flex items-center gap-2"><CheckCircle2 size={18} className="text-emerald-700" /> Inboxes <b className="ml-auto">{number(result.targetedUsers)}</b></p>
                  <p className="flex items-center gap-2"><Bell size={18} /> Push accepted <b className="ml-auto">{number(result.pushDelivered)}</b></p>
                  <p className="flex items-center gap-2"><CircleAlert size={18} /> Push failed <b className="ml-auto">{number(result.pushFailed ?? 0)}</b></p>
                </div>
                {(result.pushFailed ?? 0) > 0 && <p className="text-sm text-amber-900">Some devices missed the push. Sending again will duplicate inbox messages.</p>}
                <Dialog.Close className={primary}>Done</Dialog.Close>
              </>
            ) : (
              <>
                <Preview {...draft} />
                <div className="text-sm [overflow-wrap:anywhere]">
                  <span className="text-stone-600">Opens </span><b>{page ?? path}</b>
                  {page && <p className="mt-0.5 text-xs text-stone-500">{path}</p>}
                </div>
                {!failed && (
                  <button type="button" disabled={sending || !ready} onClick={send} className={primary}>
                    {sending ? <><LoaderCircle size={18} className="animate-spin" /> Sending…</> : <><Send size={17} /> Send now</>}
                  </button>
                )}
                <Dialog.Close disabled={sending} className="min-h-11 w-full rounded-xl border border-stone-200 text-sm font-semibold">Back to edit</Dialog.Close>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
