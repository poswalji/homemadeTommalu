"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useResolveDispute } from "@/hooks/api";
import { handleApiError } from "@/lib/axios";
import { orderReference } from "@/lib/order-reference";
import type { Dispute, ResolveDisputeData } from "@/services/api/disputes.api";
import { Sheet, control, action, primary } from "./toolkit";

import { money, partialAmount, toPaise } from "@/lib/refund-amount";

function announce(ticket: Dispute) {
  const refund = ticket.refund;
  if (refund?.state === "pending") return toast.info("Refund pending. Check the status before taking further action.");
  if (refund?.state === "failed") return toast.error("Refund failed. Check the payment before retrying.");
  if (refund?.state !== "completed") return toast.warning("Refund unconfirmed. Refresh the dispute.");
  toast.success(money(toPaise(refund.amount)) + (refund.channel === "manual" ? " return recorded" : " refund processed"));
}

export function RefundStatus({ ticket, close }: { ticket: Dispute; close?: () => void }) {
  const resolve = useResolveDispute();
  const refund = ticket.refund;
  if (!refund) return null;
  const amount = money(toPaise(refund.amount));
  const pending = refund.state === "pending";
  const color = pending ? "bg-amber-50 text-amber-950" : refund.state === "failed"
    ? "bg-red-50 text-red-900" : "bg-emerald-50 text-emerald-900";
  return <div className={"mt-3 space-y-2 rounded-xl p-3 text-sm [overflow-wrap:anywhere] " + color}>
    <p className="font-semibold">{amount} · {refund.channel === "manual" ? "Manual return recorded" : "Refund " + refund.state}</p>
    {refund.reference && <p>Razorpay · {refund.reference}</p>}
    {pending && <>
      {!refund.reference && <p>Check Razorpay first. Resume uses the same request and may send the refund if it was interrupted.</p>}
      <button type="button" className={action} disabled={resolve.isPending} onClick={() =>
        resolve.mutate({ id: ticket.id || ticket._id || "", data: { action: "refund_status" } }, {
          onSuccess: response => { announce(response.data); close?.(); },
          onError: error => toast.error(handleApiError(error)),
        })}>{resolve.isPending ? "Checking…" : refund.reference ? "Check refund" : "Resume " + amount + " refund"}</button>
    </>}
  </div>;
}

export function ResolveTicket({ ticket, close }: { ticket: Dispute; close: () => void }) {
  const resolve = useResolveDispute();
  const submitting = useRef(false);
  const [decision, setDecision] = useState<ResolveDisputeData["action"] | "">("");
  const [input, setInput] = useState("");
  const [notes, setNotes] = useState("");
  const [review, setReview] = useState(false);
  const [returned, setReturned] = useState(false);
  const order = typeof ticket.orderId === "object" ? ticket.orderId : null;
  const total = toPaise(order?.finalPrice);
  const partial = decision === "refund_partial";
  const refund = partial || decision === "refund_full";
  const amount = partial ? partialAmount(input, total) : total;
  const manual = ["cash_on_delivery", "whatsapp_upi"].includes(order?.paymentMethod ?? "");
  const eligible = total > 0 && !order?.refundAmount && !["failed", "refunded"].includes(order?.paymentStatus ?? "") &&
    (manual ? order?.status?.toLowerCase() === "delivered" : order?.paymentMethod === "online" && order.paymentStatus === "paid");
  const ready = !!decision && !!notes.trim() && !resolve.isPending && ticket.refund?.state !== "pending" &&
    (!refund || (eligible && amount > 0 && (!review || !manual || returned)));

  function save() {
    if (!ready || !decision || submitting.current || (refund && !review)) return;
    submitting.current = true;
    const data: ResolveDisputeData = { action: decision, notes: notes.trim() };
    if (refund) {
      data.amount = amount / 100;
      data.refundMode = manual ? "manual" : "razorpay";
      if (manual) data.returned = returned;
    }
    resolve.mutate({ id: ticket.id || ticket._id || "", data }, {
      onSuccess: response => {
        if (refund) announce(response.data);
        else toast.success("Resolution saved");
        close();
      },
      onError: error => {
        submitting.current = false;
        toast.error(handleApiError(error));
        if (refund) { setReview(false); setReturned(false); }
      },
    });
  }

  return <Sheet title="Resolve dispute" close={() => { if (!submitting.current) close(); }}>
    <div className="space-y-4 p-5">
      <div>
        <h2 className="text-xl font-bold">{review ? partial ? "Confirm partial refund" : "Confirm full refund" : "Resolve dispute"}</h2>
        <p className="mt-1 text-sm text-stone-600">Order #{orderReference(ticket.orderId)} · {ticket.title}</p>
      </div>
      {!review && <label className="block text-sm font-semibold">Resolution
        <select required value={decision} className={control + " mt-1 block w-full font-normal"}
          onChange={event => { setDecision(event.target.value as typeof decision); setInput(""); }}>
          <option value="" disabled>Choose an action</option>
          <option value="refund_partial">Partial refund</option>
          <option value="refund_full">Full refund</option>
          <option value="store_action">Kitchen follow-up</option>
          <option value="no_action">No adjustment</option>
          <option value="other">Other</option>
        </select>
      </label>}
      {refund && (!eligible ? <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        Refund unavailable. Check payment, delivery status and previous refunds.
      </p> : <>
        {partial && !review && <div>
          <label className="block text-sm font-semibold" htmlFor="refund-amount">Refund amount (₹)</label>
          <input className={control + " mt-1 block w-full font-semibold"} id="refund-amount" inputMode="decimal"
            autoComplete="off" placeholder="0.00" value={input} onChange={e => setInput(e.target.value)}
            aria-invalid={!!input && !amount} aria-describedby="amount-help" />
          <p id="amount-help" className={"mt-1 text-xs " + (input && !amount ? "text-red-800" : "text-stone-600")}>
            Enter more than ₹0 and less than {money(total)}, up to 2 decimal places.
          </p>
        </div>}
        <div className="space-y-2 rounded-2xl bg-stone-50 p-4 text-sm tabular-nums" aria-live="polite">
          <p className="flex justify-between">Order total <span>{money(total)}</span></p>
          <p className="flex justify-between font-bold text-orange-800">Refund <span>{amount ? money(amount) : "—"}</span></p>
          <p className="flex justify-between border-t border-stone-200 pt-2">After refund <span>{amount ? money(total - amount) : "—"}</span></p>
        </div>
        <p className="text-sm text-stone-700">{manual ? "Manual return only. This records money you already returned. No transfer will be made."
          : "Razorpay will refund the original payment method."} Only one refund per order.</p>
      </>)}
      {review ? <>
        <p className="whitespace-pre-wrap text-sm text-stone-700">{notes}</p>
        {manual && <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="size-5 shrink-0 accent-orange-700" checked={returned}
            onChange={e => setReturned(e.target.checked)} />
          I already returned {money(amount)} to the customer.
        </label>}
      </> : <label className="block text-sm font-semibold">Resolution notes
        <textarea required maxLength={1000} className={control + " mt-1 block w-full py-2 font-normal"} rows={2}
          value={notes} onChange={event => setNotes(event.target.value)} placeholder="Reason for this decision" />
      </label>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={action} disabled={resolve.isPending}
          onClick={() => { if (review) { setReturned(false); setReview(false); } else close(); }}>{review ? "Edit" : "Cancel"}</button>
        <button key={String(review)} type="button" className={primary} disabled={!ready}
          onClick={() => { if (refund && !review) setReview(true); else save(); }}>
          {resolve.isPending ? "Saving…" : !refund ? "Save resolution" : !review ? "Review refund" :
            manual ? "Record " + money(amount) + " returned" : "Refund " + money(amount)}
        </button>
      </div>
    </div>
  </Sheet>;
}
