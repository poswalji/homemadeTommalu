"use client";

import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search, X, type LucideIcon } from "lucide-react";

export const frame = "mx-auto max-w-5xl space-y-4 pb-20 text-stone-900 [overflow-wrap:anywhere]";
export const panel = "min-w-0 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5";
export const filters = "flex flex-wrap gap-2";
export const control = "min-h-11 min-w-0 rounded-xl border border-stone-300 bg-white px-3 text-base text-stone-800 focus:border-orange-600 focus:outline-2 focus:outline-orange-100";
export const action = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold hover:bg-stone-50 disabled:opacity-50";
export const primary = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-orange-700 px-3 text-sm font-bold text-white hover:bg-orange-800 disabled:opacity-50";
export const secondary = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-orange-50 px-3 text-sm font-bold text-orange-900 hover:bg-orange-100 disabled:opacity-50";

export function Heading({ title, icon: Icon, count, refresh, busy, add, onAdd }: {
  title: string; icon: LucideIcon; count?: number; refresh: () => void; busy?: boolean; add?: string; onAdd?: () => void;
}) {
  return <header className="flex flex-wrap items-center justify-between gap-2">
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="hidden size-11 place-items-center rounded-2xl bg-orange-100 text-orange-800 min-[370px]:grid"><Icon size={21} /></span>
      <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
      {count !== undefined && <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-bold tabular-nums">{count.toLocaleString("en-IN")}</span>}
    </div>
    <div className="flex gap-2">
      <button type="button" className={action} onClick={refresh} disabled={busy} aria-label={"Refresh " + title.toLowerCase()}>
        <RefreshCw size={17} className={busy ? "animate-spin" : ""} />
      </button>
      {add && <button type="button" className={primary} onClick={onAdd}><Plus size={16} />{add}</button>}
    </div>
  </header>;
}

export function Find({ label, value, onChange }: { label: string; value: string; onChange: (_value: string) => void }) {
  return <div className="relative w-full min-w-0 sm:w-auto sm:flex-[2_1_260px]">
    <Search size={17} aria-hidden className="absolute top-3.5 left-3 text-stone-500" />
    <input aria-label={label} className={control + " w-full pr-10 pl-9"} placeholder={label} value={value}
      onChange={e => onChange(e.target.value)} />
    {value && <button type="button" aria-label="Clear search" className="absolute top-0 right-0 grid size-11 place-items-center" onClick={() => onChange("")}><X size={16} /></button>}
  </div>;
}

export function Choose({ label, value, options, onChange }: {
  label: string; value: string; options: Record<string, string>; onChange: (_value: string) => void;
}) {
  return <select aria-label={label} className={control + " flex-1 basis-28 truncate text-sm"} value={value}
    onChange={e => onChange(e.target.value)}>
    {Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
  </select>;
}

const tones = {
  green: "bg-emerald-50 text-emerald-800", red: "bg-red-50 text-red-800",
  amber: "bg-amber-50 text-amber-900", grey: "bg-stone-100 text-stone-700", blue: "bg-blue-50 text-blue-800",
};
export function Pill({ tone = "grey", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={"inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize " + tones[tone]}>{children}</span>;
}

export function Feedback({ loading, error, empty, retry }: {
  loading?: boolean; error?: unknown; empty?: string; retry: () => void;
}) {
  if (!loading && !error && !empty) return null;
  return <div role={error ? "alert" : "status"} className={panel + " text-center text-sm text-stone-600"}>
    {loading ? "Loading…" : error ? <>Couldn’t load data. <button className="min-h-11 font-semibold text-orange-800 underline" onClick={retry}>Retry</button></> : empty}
  </div>;
}

export function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (_value: number) => void }) {
  if (pages < 2 && page === 1) return null;
  return <nav aria-label="Pages" className="flex items-center justify-between gap-1 text-sm">
    <button className={action} disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} />Prev</button>
    <span>{page} {pages >= page && "of " + pages}</span>
    <button className={action} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next<ChevronRight size={16} /></button>
  </nav>;
}

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <Dialog.Root open onOpenChange={next => { if (!next) close(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[100] bg-stone-950/45" />
      <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={e => { e.preventDefault(); document.getElementById("admin-sheet-title")?.focus(); }}
        className="fixed inset-x-0 bottom-0 z-[101] mx-auto max-h-[94dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] text-stone-900 shadow-xl outline-none [overflow-wrap:anywhere] sm:bottom-1/2 sm:translate-y-1/2 sm:rounded-3xl [&_input:not([type=checkbox])]:min-h-11 [&_input]:text-base [&_select]:min-h-11 [&_select]:text-base [&_textarea]:text-base [&_button]:min-h-11 [&_label]:normal-case [&_label]:tracking-normal">
        <Dialog.Title id="admin-sheet-title" tabIndex={-1} className="sr-only">{title}</Dialog.Title>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
