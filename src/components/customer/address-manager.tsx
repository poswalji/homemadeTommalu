'use client';
import { useState } from 'react';
import {
  Home,
  BriefcaseBusiness,
  MapPin,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useAuthMe, useUpdateProfile } from '@/hooks/api';
import type { Address } from '@/services/api/auth.api';
import { areas, labels, savedPlaces } from '@/lib/address-book';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { LocationPicker } from '@/components/maps/location-picker';
import { toast } from 'sonner';
const btn = 'min-h-11 rounded-xl px-3 text-sm font-bold disabled:opacity-50';
const input =
  'mt-1 block w-full rounded-xl border border-stone-300 p-3 text-base font-normal';
export function AddressManager() {
  const { data, isLoading, isError, refetch } = useAuthMe();
  const mutation = useUpdateProfile();
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState<Address>({
    street: '',
    city: 'Jaipur',
    pincode: '303002',
  });
  const [map, setMap] = useState(false);
  const [message, setMessage] = useState('');
  const rows = savedPlaces(data?.user?.addresses);
  const primary = labels.map((l) => rows.findIndex((a) => a.label === l));
  const extras = rows.map((_, i) => i).filter((i) => !primary.includes(i));
  const busy = mutation.isPending;
  if (isLoading) return <p>Loading addresses…</p>;
  if (isError || !data?.user)
    return <button onClick={() => refetch()}>Retry loading addresses</button>;
  function open(i: number, label: Address['label']) {
    setMessage('');
    setMap(false);
    setEditing(i);
    setForm(
      rows[i] || {
        label,
        street: '',
        city: 'Jaipur',
        area: '',
        pincode: '303002',
        phone: data?.user?.phone || '',
        isDefault: !rows.length,
      },
    );
  }
  async function save(list: Address[], selected = -1) {
    if (busy) return;
    const index =
      selected >= 0
        ? selected
        : Math.max(
            0,
            list.findIndex((a) => a.isDefault),
          );
    try {
      await mutation.mutateAsync({
        addresses: list.map((a, i) => ({ ...a, isDefault: i === index })),
      });
      setEditing(null);
      toast.success('Addresses updated');
    } catch {
      toast.error('Could not save your addresses. Please retry.');
    }
  }
  function card(label: (typeof labels)[number], i: number) {
    const a = rows[i],
      Icon = { Home, Work: BriefcaseBusiness, Other: MapPin }[label];
    return (
      <article
        key={i < 0 ? label : i}
        className="rounded-2xl border border-stone-200 bg-white p-4"
      >
        <div className="flex gap-3 items-center">
          <span className="rounded-xl bg-orange-50 p-2.5 text-orange-800">
            <Icon size={19} />
          </span>
          <strong>{label}</strong>
          {a?.isDefault && (
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-900">
              Default
            </span>
          )}
          <button
            disabled={busy}
            aria-label={(a ? 'Edit ' : 'Add ') + label}
            className={btn + ' ml-auto flex items-center gap-1 text-orange-800'}
            onClick={() => open(i, label)}
          >
            {a ? <Pencil size={15} /> : <Plus size={17} />}
            {a ? 'Edit' : 'Add'}
          </button>
        </div>
        {a && (
          <>
            <p className="mt-3 wrap-anywhere">
              {a.street}, {a.area || a.city} · {a.pincode}
            </p>
            <p className="text-sm text-stone-600">
              {a.phone || 'Add delivery phone'}
            </p>
            <div className="mt-2 flex items-center justify-between border-t border-stone-100 pt-1">
              {!a.isDefault && (
                <button
                  disabled={busy}
                  className={btn + ' text-orange-800'}
                  onClick={() => save(rows, i)}
                >
                  Set default
                </button>
              )}
              <button
                disabled={busy}
                className={
                  btn + ' ml-auto flex items-center gap-1 text-red-700'
                }
                onClick={() => {
                  if (
                    window.confirm(
                      'Remove ' + a.street + ' from saved addresses?',
                    )
                  )
                    void save(rows.filter((_, j) => j !== i));
                }}
              >
                <Trash2 size={15} />
                Remove
              </button>
            </div>
          </>
        )}
      </article>
    );
  }
  return (
    <section className="space-y-3 text-stone-900">
      <div>
        <h2 className="text-xl font-bold">Delivery addresses</h2>
        <p className="text-sm text-stone-600">
          Your default address and phone appear first at checkout.
        </p>
      </div>
      {labels.map((l, i) => card(l, primary[i]))}
      {!!extras.length && (
        <details>
          <summary className="cursor-pointer py-3 font-bold">
            More saved addresses ({extras.length})
          </summary>
          {extras.map((i) => card(rows[i].label, i))}
        </details>
      )}
      <Dialog
        open={editing !== null}
        onOpenChange={(v) => {
          if (!v && !busy) setEditing(null);
        }}
      >
        <DialogContent className="w-[calc(100%-1rem)] max-w-md rounded-2xl p-4">
          <DialogTitle className="font-bold">
            {editing === -1 ? 'Add' : 'Edit'} address
          </DialogTitle>
          <DialogDescription>
            Use a separate delivery number for each place.
          </DialogDescription>
          <form
            className="grid min-w-0 gap-3 text-sm font-semibold"
            onSubmit={(e) => {
              e.preventDefault();
              if (editing === null || busy) return;
              const clean = {
                ...form,
                street: form.street.trim(),
                phone: form.phone?.trim(),
              };
              if (!clean.street) return setMessage('Enter a delivery address.');
              const next: Address[] = [...rows];
              const idx = editing < 0 ? rows.length : editing;
              next[idx] = clean;
              if (savedPlaces(next).length < next.length)
                return setMessage('Already saved. Edit the existing address.');
              void save(next, clean.isDefault ? idx : -1);
            }}
          >
            <div className="grid grid-cols-3 gap-1">
              {labels.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={form.label === l}
                  disabled={
                    rows.some((a, i) => i !== editing && a.label === l) &&
                    rows[editing ?? -1]?.label !== l
                  }
                  className={
                    btn +
                    ' border border-stone-200 aria-pressed:bg-orange-100 aria-pressed:text-orange-900'
                  }
                  onClick={() => setForm({ ...form, label: l })}
                >
                  {l}
                </button>
              ))}
            </div>
            <label>
              Delivery phone
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                pattern="[0-9]{10}"
                maxLength={10}
                placeholder="10-digit number"
                className={input}
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </label>
            <label>
              Area
              <select
                className={input}
                required
                value={form.area || ''}
                onChange={(e) =>
                  setForm({
                    ...form,
                    area: e.target.value,
                    locationLink: '',
                    coordinates: undefined,
                  })
                }
              >
                <option value="">Choose area</option>
                {areas.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            </label>
            <label>
              Delivery address
              <textarea
                required
                className={input}
                value={form.street}
                placeholder="House, hostel, room and landmark"
                onChange={(e) =>
                  setForm({
                    ...form,
                    street: e.target.value,
                    coordinates: undefined,
                    locationLink: '',
                  })
                }
              />
            </label>
            <details>
              <summary className="py-2 text-orange-800">
                City, PIN &amp; map
              </summary>
              <label>
                City
                <input
                  className={input}
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </label>
              <label>
                PIN code
                <input
                  className={input}
                  required
                  pattern="[0-9]{6}"
                  inputMode="numeric"
                  value={form.pincode}
                  onChange={(e) =>
                    setForm({ ...form, pincode: e.target.value })
                  }
                />
              </label>
              <button
                type="button"
                className={btn}
                onClick={() => setMap(!map)}
              >
                Choose on map
              </button>
              {map && (
                <LocationPicker
                  height="210px"
                  initialLocation={form.coordinates}
                  onLocationSelect={(l) =>
                    setForm({
                      ...form,
                      street: l.address,
                      city: l.city || form.city,
                      state: l.state || form.state,
                      pincode: l.pincode || form.pincode,
                      coordinates: { lat: l.lat, lng: l.lng },
                      locationLink:
                        'https://www.google.com/maps?q=' + l.lat + ',' + l.lng,
                    })
                  }
                />
              )}
            </details>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={!!form.isDefault}
                disabled={!rows.length || !!rows[editing ?? -1]?.isDefault}
                onChange={(e) =>
                  setForm({ ...form, isDefault: e.target.checked })
                }
              />
              Use as default
            </label>
            {message && (
              <p role="alert" className="text-red-700">
                {message}
              </p>
            )}
            <button
              disabled={busy}
              className={btn + ' bg-orange-700 text-white'}
            >
              {busy ? 'Saving…' : 'Save address'}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
