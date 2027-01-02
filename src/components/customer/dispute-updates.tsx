import type { Dispute } from '@/services/api/disputes.api';
export function DisputeUpdates({ ticket: d }: { ticket: Dispute }) {
  return (
    <>
      {d.timeline
        ?.filter((e) => e.action === 'Admin reply')
        .map((e, i) => (
          <div key={i} className="rounded-xl bg-orange-50 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b>Tommalu reply</b>
              <span className="text-xs text-stone-600">
                {new Date(e.timestamp).toLocaleString('en-IN', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'Asia/Kolkata',
                })}
              </span>
            </div>
            <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{e.notes}</p>
          </div>
        ))}
      {d.refund?.state && (
        <p className="rounded-xl bg-stone-100 p-3 text-sm font-bold capitalize">
          Refund · ₹{d.refund.amount} · {d.refund.state}
        </p>
      )}
      {d.resolution?.action && (
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950">
          <b>Resolution</b>
          <p className="whitespace-pre-wrap wrap-anywhere">
            {d.resolution.notes || d.resolution.action.replaceAll('_', ' ')}
          </p>
          {!d.refund && !!d.resolution.amount && <p>₹{d.resolution.amount}</p>}
        </div>
      )}
    </>
  );
}
