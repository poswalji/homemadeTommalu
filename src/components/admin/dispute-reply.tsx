'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api from '@/lib/axios';
import { disputeKeys } from '@/config/query.config';
import type { Dispute } from '@/services/api/disputes.api';
import { toast } from 'sonner';

export function DisputeReply({
  ticket,
  onSent,
}: {
  ticket: Dispute;
  onSent?: (ticket: Dispute) => void;
}) {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  if (!['open', 'under_review', 'escalated'].includes(ticket.status))
    return null;
  return (
    <form
      className="rounded-2xl border border-orange-200 bg-orange-50 p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || !reply.trim()) return;
        setBusy(true);
        try {
          const result = await api.post<{ data: Dispute }>(
            '/admin/disputes/' + (ticket._id || ticket.id) + '/reply',
            { reply: reply.trim() },
          );
          onSent?.({ ...ticket, timeline: result.data.data.timeline });
          setReply('');
          toast.success('Reply sent');
          void client.invalidateQueries({ queryKey: disputeKeys.all });
        } catch {
          toast.error('Could not send. Refresh the dispute before retrying.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block text-sm font-bold text-stone-900">
        Reply to customer
        <textarea
          required
          rows={3}
          maxLength={500}
          disabled={busy}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Write a reply…"
          className="mt-2 block w-full rounded-xl border border-stone-300 bg-white p-3 text-base font-normal"
        />
      </label>
      <p className="my-2 text-xs text-stone-600">
        The customer will be notified. This dispute will stay open.
      </p>
      <button
        disabled={busy || !reply.trim()}
        className="min-h-11 w-full rounded-xl bg-orange-700 px-4 text-sm font-bold text-white disabled:opacity-50"
      >
        {busy ? 'Sending…' : 'Send reply'}
      </button>
    </form>
  );
}
