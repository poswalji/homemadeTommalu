'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import apiClient from '@/lib/axios';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';

type Props = { rider?: { _id: string; name: string }; base?: string };
type Sheet = {
  today: string;
  start: string;
  end: string;
  month: string;
  current: string;
  automatic: string[];
  joiningDate?: string;
  revision: number;
  base: number | null;
  balance: number | null;
  present: number;
  bonus: number;
  bonusDates: string[];
  incentive: number;
  attendance: Record<string, string>;
  orders: Record<string, number>;
  totals: { Advance: number; Salary: number; Deduction: number };
  entries: {
    kind: string;
    id: string;
    date: string;
    note: string;
    amount: number;
    voided: boolean;
  }[];
};
const money = (n: number | null) =>
  n === null ? 'Not set' : '₹' + (n / 100).toLocaleString('en-IN');
const field =
  'block min-w-0 w-full mt-1 rounded-xl border border-stone-300 bg-white p-2.5 text-base';
const btn = 'rounded-xl min-h-11 px-2 font-semibold disabled:opacity-40';
const dayLabel = (day: string) =>
  new Date(day).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
function offset(month: string, n: number) {
  const date = new Date(month + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + n);
  return date.toISOString().slice(0, 7);
}

export function Payroll(props: Props) {
  return (
    <Dialog>
      <DialogTrigger
        className={btn + ' col-span-full bg-orange-50 text-orange-900 text-sm'}
      >
        Attendance & salary
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-1rem)] rounded-2xl max-w-md p-4 text-sm text-stone-900 grid-cols-1 gap-2">
        <DialogTitle className="pr-6 text-lg font-bold truncate">
          {props.rider?.name || 'My salary'}
        </DialogTitle>
        <DialogDescription>Attendance & salary · India time</DialogDescription>
        <Months {...props} />
      </DialogContent>
    </Dialog>
  );
}
function Months(props: Props) {
  const [month, setMonth] = useState('current');
  return <Statement {...props} key={month} month={month} setMonth={setMonth} />;
}
function Statement({
  rider,
  base,
  month,
  setMonth,
}: Props & { month: string; setMonth: (_month: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Sheet>();
  const [tab, setTab] = useState('Attendance');
  const [kind, setKind] = useState('Advance');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const path = '/delivery-boys/' + (rider?._id || 'me') + '/payroll/' + month;
  useEffect(() => {
    let active = true;
    async function read() {
      try {
        const token = localStorage.getItem('deliveryToken');
        const result = rider
          ? (await apiClient.get(path)).data
          : await fetch(base + path, {
              headers: { Authorization: 'Bearer ' + token },
              cache: 'no-store',
            }).then((r) => r.json());
        if (
          !result.success ||
          !result.data ||
          (!rider && token !== localStorage.getItem('deliveryToken'))
        )
          throw Error();
        if (active) setData(result.data);
      } catch {
        if (active) setError('Unable to load. Close and reopen to retry.');
      }
    }
    void read();
    return () => {
      active = false;
    };
  }, [base, path, rider]);
  async function save(action: Record<string, unknown>) {
    if (!data || busy || !rider) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const result = await apiClient.post(path, {
        ...action,
        revision: data.revision,
        cycleStart: data.start,
        baseSeen: data.base,
      });
      if (!result.data.success || !result.data.data) throw Error();
      setData(result.data.data);
      setMessage('Saved');
    } catch (e) {
      const detail = (e as { response?: { data?: { message?: string } } })
        .response?.data?.message;
      setError(detail || 'Save unconfirmed. Reopen and check before retrying.');
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <p role="status">{error || 'Loading salary…'}</p>;
  const {
    balance,
    attendance,
    present,
    orders,
    bonus,
    incentive,
    totals,
    entries,
    today,
    joiningDate,
  } = data;
  const last = today < data.end ? today : data.end;
  const days = Array.from(
    { length: 1 + (Date.parse(last) - Date.parse(data.start)) / 86400000 },
    (_, i) =>
      new Date(Date.parse(last) - i * 86400000).toISOString().slice(0, 10),
  ).filter((d) => !joiningDate || d >= joiningDate);
  const cycleLabel = (d: string) =>
    new Date(d).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  const period = cycleLabel(data.start) + ' – ' + cycleLabel(data.end);
  const lines = [
    ['Base salary', money(data.base)],
    ['Attendance bonus', money(bonus)],
    ['Order incentives', money(incentive)],
    [
      'Total salary',
      money(data.base === null ? null : data.base + bonus + incentive),
    ],
    ['Advance', money(totals.Advance)],
    ['Deductions', money(totals.Deduction)],
    ['Salary paid', money(totals.Salary)],
  ];
  return (
    <>
      <div className="flex items-center justify-between text-center">
        <button
          aria-label="Previous cycle"
          className={btn}
          disabled={
            busy ||
            data.month === '2000-01' ||
            (!!joiningDate && data.month <= joiningDate.slice(0, 7))
          }
          onClick={() => setMonth(offset(data.month, -1))}
        >
          <ChevronLeft />
        </button>
        <div>
          <p className="text-xs text-stone-500">Salary cycle</p>
          <strong className="text-xs sm:text-sm">{period}</strong>
        </div>
        <button
          aria-label="Next cycle"
          className={btn}
          disabled={busy || data.month >= data.current}
          onClick={() => setMonth(offset(data.month, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      {!joiningDate && (
        <p className="text-xs text-amber-800">
          Calendar month used until joining date is set.
        </p>
      )}
      <div className="bg-emerald-950 text-white rounded-2xl p-4">
        <p>{balance !== null && balance < 0 ? 'Extra paid' : 'Balance due'}</p>
        <strong className="text-2xl">
          {money(balance === null ? null : Math.abs(balance))}
        </strong>
        <p className="text-emerald-100 mt-1">
          {present} present · {money(bonus)} bonus · {money(incentive)}{' '}
          incentive
        </p>
      </div>
      <div className="flex rounded-xl bg-stone-100 p-1">
        {['Attendance', 'Salary', 'Entries'].map((t) => (
          <button
            key={t}
            disabled={busy}
            aria-pressed={tab === t}
            className={
              btn + ' flex-1 text-xs ' + (tab === t ? 'bg-white shadow-sm' : '')
            }
            onClick={() => {
              setTab(t);
              setMessage('');
              setError('');
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-emerald-800">
          {message}
        </p>
      )}
      {tab === 'Attendance' && (
        <>
          <p className="text-xs text-stone-600">
            First delivery marks Present. ₹500 every 30 consecutive present
            days, across cycles. ₹80 once per day with 41+ delivered orders.
          </p>
          {!days.length && <p>Before joining date</p>}
          {days.map((date) => (
            <div
              key={date}
              className="flex justify-between items-center py-2 gap-2 border-b border-stone-100"
            >
              <div>
                <b>{dayLabel(date)}</b> · {orders[date] || 0} delivered
                <div className="text-xs text-emerald-800">
                  {data.automatic.includes(date) && (
                    <span className="block">Auto · Delivery</span>
                  )}
                  {data.bonusDates.includes(date) && '+₹500 bonus '}
                  {orders[date] >= 41 && '+₹80 incentive'}
                </div>
              </div>
              {rider ? (
                <select
                  aria-label={'Attendance ' + date}
                  disabled={busy}
                  className={
                    btn +
                    ' max-w-[48%] border ' +
                    (attendance[date] === 'Present'
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'bg-white')
                  }
                  value={attendance[date] || 'Unmarked'}
                  onChange={(e) =>
                    void save({
                      kind: 'Attendance',
                      date,
                      status: e.target.value,
                    })
                  }
                >
                  {['Unmarked', 'Present', 'Absent', 'Leave'].map((s) => (
                    <option key={s} value={s}>
                      {s === 'Unmarked' && orders[date] ? 'Reset to auto' : s}
                    </option>
                  ))}
                </select>
              ) : (
                <strong>{attendance[date] || 'Unmarked'}</strong>
              )}
            </div>
          ))}
        </>
      )}
      {tab === 'Salary' && (
        <>
          {lines.map(([label, value]) => (
            <p
              key={label}
              className={
                'flex justify-between gap-2 py-1 ' +
                (label === 'Total salary'
                  ? 'border-y font-bold bg-orange-50 p-2'
                  : '')
              }
            >
              {label}
              <strong>{value}</strong>
            </p>
          ))}
          <p className="text-xs text-stone-600">
            {data.revision === 0 ? 'Estimate using profile salary. ' : ''}Fixed
            monthly salary. No automatic absence deduction.
          </p>
          {rider && days.length > 0 && (
            <button
              className={btn + ' bg-orange-600 text-white'}
              onClick={() => {
                setKind('Base');
                setTab('Entries');
                setMessage('');
              }}
            >
              Edit this cycle’s base
            </button>
          )}
        </>
      )}
      {tab === 'Entries' && (
        <>
          {rider && days.length > 0 && (
            <form
              key={kind + data.revision}
              className="space-y-3 min-w-0"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const amount = Math.round(Number(form.get('amount')) * 100);
                const date = form.get('date');
                if (
                  window.confirm(
                    kind +
                      ' · ' +
                      money(amount) +
                      ' · ' +
                      (date || period) +
                      '? This only updates records.',
                  )
                )
                  void save({
                    kind,
                    date,
                    amount,
                    note: form.get('note') || '',
                  });
              }}
            >
              <label className="block">
                Record type
                <select
                  className={field}
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value);
                    setMessage('');
                    setError('');
                  }}
                >
                  <option value="Advance">Advance paid</option>
                  <option value="Salary">Salary paid</option>
                  <option value="Deduction">Deduction</option>
                  <option value="Base">Cycle base</option>
                </select>
              </label>
              <label className="block">
                Amount (₹)
                <input
                  className={field}
                  required
                  type="number"
                  inputMode="decimal"
                  name="amount"
                  step="0.01"
                  min={kind === 'Base' ? 0 : 0.01}
                  max={
                    kind === 'Salary'
                      ? Math.max(0, balance ?? 0) / 100
                      : 9999999999.99
                  }
                  defaultValue={
                    kind === 'Base' && data.base !== null ? data.base / 100 : ''
                  }
                />
              </label>
              {kind !== 'Base' && (
                <>
                  <label className="block">
                    Date
                    <input
                      type="date"
                      name="date"
                      required
                      className={field}
                      min={days[days.length - 1]}
                      defaultValue={kind === 'Salary' ? today : last}
                      max={kind === 'Salary' ? today : last}
                    />
                  </label>
                  <label className="block">
                    Note (optional, visible to rider)
                    <input className={field} name="note" maxLength={120} />
                  </label>
                </>
              )}
              <button
                disabled={busy}
                className={btn + ' bg-orange-600 text-white w-full'}
              >
                {busy ? 'Saving…' : 'Save record'}
              </button>
              <p className="text-xs text-stone-600">
                No money is transferred. Payments reduce this cycle’s balance.
              </p>
            </form>
          )}
          <h3 className="font-bold mt-2">History</h3>
          {!entries.length && <p>No entries yet</p>}
          {entries
            .slice()
            .reverse()
            .map((e) => (
              <div className="border-t pt-2 break-words" key={e.id}>
                <div className="flex justify-between items-center gap-1">
                  <strong className={e.voided ? 'line-through' : ''}>
                    {e.kind} · {money(e.amount)}
                  </strong>
                  {e.voided
                    ? 'Cancelled'
                    : rider && (
                        <button
                          disabled={busy}
                          className={btn + ' text-red-700'}
                          onClick={() => {
                            if (
                              window.confirm(
                                'Cancel ' +
                                  e.kind +
                                  ' of ' +
                                  money(e.amount) +
                                  '?',
                              )
                            )
                              void save({ kind: 'Void', id: e.id });
                          }}
                        >
                          Cancel entry
                        </button>
                      )}
                </div>
                <p className="text-stone-600">
                  {e.date} {e.note}
                </p>
              </div>
            ))}
        </>
      )}
    </>
  );
}
