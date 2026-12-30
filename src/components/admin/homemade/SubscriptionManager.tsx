import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  useAdminSubscriptionPlans,
  useCreateSubscriptionPlan,
  useUpdateSubscriptionPlan,
  useDeleteSubscriptionPlan,
} from '@/hooks/api/use-homemade-food';

import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Dialog, DialogTitle, DialogContent, DialogDescription } from '@/components/ui/dialog';
import { rupees } from '@/components/admin/DiscountBreakdown';
import { primary, secondary, field, panel, slots, dayLabel, isoDay } from './subscription-ui';
export function SubscriptionManager() {
  const { data: plansData, isLoading, isError, refetch } = useAdminSubscriptionPlans();
  const createPlan = useCreateSubscriptionPlan();
  const updatePlan = useUpdateSubscriptionPlan();
  const deletePlan = useDeleteSubscriptionPlan();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    planType: 'lunch',
    price: 0,
    duration: 30,
    isActive: true,
    startDate: '',
    endDate: '',
    description: '',
  });

  const handleOpen = (plan?: any) => {
    if (plan) {
      setEditingId(plan._id);
      setForm({
        title: plan.title,
        planType: plan.planType,
        price: plan.price,
        duration: plan.duration || 30,
        isActive: plan.isActive,
        startDate: plan.startDate ? isoDay(new Date(plan.startDate)) : '',
        endDate: plan.endDate ? isoDay(new Date(plan.endDate)) : '',
        description: plan.features?.join(', ') || '',
      });
    } else {
      setEditingId(null);
      setForm({
        title: '',
        planType: 'lunch',
        price: 0,
        duration: 30,
        isActive: true,
        startDate: '',
        endDate: '',
        description: '',
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!Number.isInteger(form.duration) || form.duration < 1 || form.duration > 365) {
      toast.error('Enter 1 to 365 whole days');
      return;
    }
    if (!form.title.trim() || !(form.price > 0)) {
      toast.error('Please fill in Title and Price');
      return;
    }

    try {
      const payload = {
        ...form,
        planType: form.planType as 'lunch' | 'dinner' | 'both',
        features: form.description
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };

      if (editingId) {
        await updatePlan.mutateAsync({ id: editingId, data: payload });
        toast.success('Plan updated');
      } else {
        await createPlan.mutateAsync(payload);
        toast.success('Plan created');
      }
      setIsDialogOpen(false);
      refetch();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save plan');
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm('Delete the plan “' + title + '”?')) return;
    try {
      await deletePlan.mutateAsync(id);
      toast.success('Plan deleted');
      refetch();
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  const plans = plansData?.data || [];
  const saving = createPlan.isPending || updatePlan.isPending;
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">Plan catalogue</h2>
        <button className={secondary} onClick={() => handleOpen()}>
          <Plus size={16} />
          New plan
        </button>
      </div>
      {isLoading ? (
        <p role="status">Loading plans…</p>
      ) : isError ? (
        <p role="alert" className={panel}>
          Couldn’t load plans.
          <button className={secondary} onClick={() => refetch()}>
            Retry
          </button>
        </p>
      ) : !plans.length ? (
        <p className={panel}>No plans yet. Select New plan to add one.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {plans.map((p: any) => {
            const meals = (p.duration || 30) * (p.planType === 'both' ? 2 : 1);
            return (
              <article className={panel} key={p._id}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-lg font-extrabold tracking-tight">{p.title}</h3>
                  <span
                    className={
                      'rounded-lg px-2 py-1 text-xs font-bold ' +
                      (p.isActive ? 'bg-green-50 text-green-800' : 'bg-stone-100 text-stone-700')
                    }
                  >
                    {p.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <p className="text-stone-600">
                  {slots(p.planType)} · {p.duration || 30} days · {meals} meals
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-orange-50 p-3 text-orange-900">
                  <strong className="text-xl">{rupees(p.price)}</strong>
                  <span className="font-semibold">{rupees(p.price / meals)} / meal</span>
                </div>
                {p.startDate && <p>Starts {dayLabel(p.startDate)}</p>}
                {p.endDate && <p>Ends {dayLabel(p.endDate)}</p>}
                {p.features?.length > 0 && <p className="text-sm text-stone-600">{p.features.join(' · ')}</p>}
                <div className="mt-auto flex gap-2">
                  <button className={secondary + ' grow'} onClick={() => handleOpen(p)}>
                    <Pencil size={15} />
                    Edit plan
                  </button>
                  <button
                    aria-label={'Delete ' + p.title}
                    className={secondary + ' text-red-700'}
                    disabled={deletePlan.isPending}
                    onClick={() => handleDelete(p._id, p.title)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <Dialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          if (!saving) setIsDialogOpen(open);
        }}
      >
        <DialogContent className="w-[calc(100%-1rem)] rounded-2xl p-4 sm:p-6">
          <DialogTitle className="pr-8">{editingId ? 'Edit plan' : 'New plan'}</DialogTitle>
          <DialogDescription>Set the price for the full plan and choose when it’s available.</DialogDescription>
          <form
            className="min-w-0 space-y-3 text-sm font-semibold"
            onSubmit={(e) => {
              e.preventDefault();
              handleSave();
            }}
          >
            <label className="block">
              Plan title
              <input
                required
                value={form.title}
                className={field + ' mt-1'}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <label className="block">
              Meals
              <select
                className={field + ' mt-1'}
                value={form.planType}
                onChange={(e) => setForm({ ...form, planType: e.target.value })}
              >
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="both">Lunch + Dinner</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                Price (₹)
                <input
                  className={field + ' mt-1'}
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={form.price || ''}
                  onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                />
              </label>
              <label>
                Days
                <input
                  className={field + ' mt-1'}
                  type="number"
                  min="1"
                  max="365"
                  required
                  value={form.duration || ''}
                  onChange={(e) => setForm({ ...form, duration: Number(e.target.value) })}
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="min-w-0">
                Start date
                <input
                  className={field + ' mt-1 block'}
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                />
              </label>
              <label className="min-w-0">
                End date
                <input
                  className={field + ' mt-1 block'}
                  type="date"
                  min={form.startDate || undefined}
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                />
              </label>
            </div>
            <label className="block">
              Features, separated by commas
              <textarea
                className={field + ' mt-1 py-2'}
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={form.isActive}
                className="size-5 accent-orange-700"
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active plan
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className={secondary} disabled={saving} onClick={() => setIsDialogOpen(false)}>
                Cancel
              </button>
              <button className={primary} disabled={saving}>
                {saving ? 'Saving…' : 'Save plan'}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
