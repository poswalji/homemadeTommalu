"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useResolveDispute } from "@/hooks/api";
import { handleApiError } from "@/lib/axios";
import { orderReference } from "@/lib/order-reference";
import type { Dispute, ResolveDisputeData } from "@/services/api/disputes.api";
import { Sheet, control, action, primary } from "./toolkit";

export function ResolveTicket({ ticket, close }: { ticket: Dispute; close: () => void }) {
  const resolve = useResolveDispute();
  const [decision, setDecision] = useState<ResolveDisputeData["action"] | "">("");
  const [notes, setNotes] = useState("");
  const order = typeof ticket.orderId === "object" ? ticket.orderId : null;
  const total = order?.finalPrice ?? order?.totalAmount;
  const full = decision === "refund_full";
  const partial = decision === "refund_partial";
  const ready = decision && !partial && (!full || (total ?? 0) > 0) && notes.trim() && !resolve.isPending;
  return <Sheet title="Resolve dispute" close={() => { if (!resolve.isPending) close(); }}>
    <form className="space-y-4 p-5" onSubmit={event => {
      event.preventDefault();
      if (!ready || !decision) return;
      resolve.mutate({
        id: ticket.id || ticket._id || "",
        data: { action: decision, amount: full ? total : undefined, notes: notes.trim() },
      }, {
        onSuccess: () => { toast.success("Resolution saved"); close(); },
        onError: error => toast.error(handleApiError(error)),
      });
    }}>
      <div>
        <h2 className="text-xl font-bold">Resolve dispute</h2>
        <p className="mt-1 text-sm text-stone-600">Order #{orderReference(ticket.orderId)} · {ticket.title}</p>
      </div>
      <label className="block text-sm font-semibold">Resolution
        <select required value={decision} className={control + " mt-1 block w-full font-normal"}
          onChange={event => setDecision(event.target.value as typeof decision)}>
          <option value="" disabled>Choose an action</option>
          <option value="refund_full">Full refund</option>
          <option value="refund_partial">Partial refund</option>
          <option value="store_action">Kitchen follow-up</option>
          <option value="no_action">No adjustment</option>
          <option value="other">Other</option>
        </select>
      </label>
      {partial && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        Partial refunds are unavailable. The payment system would record a full refund even for a smaller amount.
      </p>}
      {full && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        {total ? "This records a full refund for the ₹" + total + " order. Verify payment separately before confirming it to the customer." : "Order amount unavailable. Check the payment before resolving."}
      </p>}
      <label className="block text-sm font-semibold">Resolution notes
        <textarea required className={control + " mt-1 block w-full py-2 font-normal"} rows={3}
          value={notes} onChange={event => setNotes(event.target.value)} placeholder="How was this issue handled?" />
      </label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={action} disabled={resolve.isPending} onClick={close}>Cancel</button>
        <button type="submit" className={primary} disabled={!ready}>{resolve.isPending ? "Saving…" : full ? "Confirm full refund" : "Save resolution"}</button>
      </div>
    </form>
  </Sheet>;
}
