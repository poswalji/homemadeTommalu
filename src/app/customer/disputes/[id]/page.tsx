'use client';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useDisputeById } from '@/hooks/api/use-disputes';
import { DisputeUpdates } from '@/components/customer/dispute-updates';
import { orderReference } from '@/lib/order-reference';

export default function CustomerDispute() {
  const id = String(useParams()?.id || '');
  const { data, isLoading, isError, refetch } = useDisputeById(id);
  const d = data?.data;
  return (
    <div className="mx-auto max-w-xl space-y-3 text-stone-900">
      <Link
        className="inline-flex min-h-11 items-center text-sm font-bold text-orange-800"
        href="/customer/disputes"
      >
        ← My disputes
      </Link>
      {isLoading ? (
        <p>Loading dispute…</p>
      ) : isError || !d ? (
        <button onClick={() => refetch()}>Dispute unavailable · Retry</button>
      ) : (
        <article className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 wrap-anywhere">
          <div className="flex flex-wrap justify-between gap-2 text-sm font-bold">
            <span>Dispute #{id.slice(-6).toUpperCase()}</span>
            <span className="capitalize text-orange-800">
              {d.status.replaceAll('_', ' ')}
            </span>
          </div>
          <div>
            <h1 className="text-xl font-bold">{d.title}</h1>
            <p className="text-sm text-stone-500">
              Order #{orderReference(d.orderId)} ·{' '}
              {new Date(d.createdAt).toLocaleDateString('en-IN')}
            </p>
          </div>
          <p className="whitespace-pre-wrap text-sm">{d.description}</p>
          <DisputeUpdates ticket={d} />
        </article>
      )}
    </div>
  );
}
