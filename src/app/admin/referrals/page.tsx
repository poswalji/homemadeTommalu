"use client";

import { useState } from "react";
import { Gift } from "lucide-react";
import { toast } from "sonner";
import { useAdminCampaign, useUpdateCampaign, useAdminConversions } from "@/hooks/api";
import { Switch } from "@/components/ui/switch";
import { Heading, frame, panel, Choose, Feedback, Pill, Pager, primary, control } from "@/components/admin/toolkit";

type Campaign = { isActive: boolean; referrerReward: number; newSubscriberDiscount: number; minSubscriptionDuration: number };
type Conversion = {
  _id: string; referrerId?: {name?: string}; referredUserId?: {name?: string};
  referralCodeUsed: string; status: string; createdAt: string;
};

function Settings({ campaign }: { campaign: Campaign | null }) {
  const update = useUpdateCampaign();
  const [enabled, setEnabled] = useState(campaign?.isActive ?? false);
  const [reward, setReward] = useState(String(campaign?.referrerReward ?? 100));
  const [discount, setDiscount] = useState(String(campaign?.newSubscriberDiscount ?? 50));
  const changed = !campaign || enabled !== campaign.isActive || Number(reward) !== campaign.referrerReward ||
    Number(discount) !== campaign.newSubscriberDiscount;
  return <form className={panel + " space-y-4"} onSubmit={event => {
    event.preventDefault();
    if (!changed || update.isPending) return;
    update.mutate({
      isActive: enabled, referrerReward: Number(reward), newSubscriberDiscount: Number(discount),
      minSubscriptionDuration: campaign?.minSubscriptionDuration ?? 30,
    }, {
      onSuccess: () => toast.success("Referral settings saved"),
      onError: () => toast.error("Couldn’t save settings. Try again."),
    });
  }}>
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-bold">Reward settings</h2>
      <Pill tone={campaign?.isActive ? "green" : "grey"}>{campaign ? campaign.isActive ? "Active" : "Paused" : "New"}</Pill>
    </div>
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl bg-stone-50 px-3 text-sm font-semibold">
      Enable referrals
      <Switch aria-label="Enable referrals" checked={enabled} onCheckedChange={setEnabled}
        className="data-[state=checked]:bg-orange-700 data-[state=unchecked]:bg-stone-300 [&>span]:bg-white" />
    </label>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
      <label className="text-sm font-semibold">Referrer reward (₹)
        <input className={control + " mt-1 block w-full"} type="number" inputMode="decimal" required step="0.01" min={0}
          value={reward} onChange={event => setReward(event.target.value)} />
        <span className="mt-1 block text-xs font-normal text-stone-500">Credit for the person sharing the code.</span>
      </label>
      <label className="text-sm font-semibold">New subscriber discount (₹)
        <input className={control + " mt-1 block w-full"} type="number" inputMode="decimal" required step="0.01" min={0}
          value={discount} onChange={event => setDiscount(event.target.value)} />
        <span className="mt-1 block text-xs font-normal text-stone-500">Discount for the person using the code.</span>
      </label>
    </div>
    {changed && campaign && <p className="text-sm text-amber-800">Unsaved changes</p>}
    <button type="submit" className={primary + " w-full"} disabled={!changed || update.isPending}>
      {update.isPending ? "Saving…" : "Save settings"}
    </button>
  </form>;
}

export default function AdminReferralsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const campaign = useAdminCampaign();
  const history = useAdminConversions({ page, limit: 20, status: status || undefined });
  const values: Campaign | null | undefined = campaign.data?.data;
  const rows: Conversion[] = history.data?.data ?? [];
  return <div className={frame}>
    <Heading title="Referrals" icon={Gift} busy={history.isFetching || campaign.isFetching}
      refresh={() => { void history.refetch(); void campaign.refetch(); }} />
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(280px,1fr)_minmax(0,1.7fr)]">
      {campaign.isLoading || campaign.isError || values === undefined ?
        <Feedback loading={campaign.isLoading} error retry={() => campaign.refetch()} /> :
        <Settings key={JSON.stringify(values)} campaign={values} />}
      <section className={panel}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">Recent referrals {history.data?.pagination && <span className="text-sm text-stone-500">({history.data.pagination.total})</span>}</h2>
          <div className="flex max-w-full">
            <Choose label="Referral status" value={status} onChange={value => { setStatus(value); setPage(1); }}
              options={{ "": "All statuses", pending: "Pending", qualified: "Qualified", rewarded: "Rewarded", reversed: "Reversed" }} />
          </div>
        </div>
        <Feedback loading={history.isLoading} error={history.error} retry={() => history.refetch()} empty={!rows.length ? "No referrals in this view." : undefined} />
        {!history.isError && rows.map(row => <article key={row._id} className="space-y-2 border-t border-stone-100 py-4 last:pb-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="font-mono text-sm text-orange-900">{row.referralCodeUsed}</strong>
            <Pill tone={row.status === "rewarded" ? "green" : row.status === "reversed" ? "red" : row.status === "qualified" ? "blue" : "amber"}>{row.status}</Pill>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-stone-500">Referred by</dt><dd className="font-semibold">{row.referrerId?.name || "Unavailable"}</dd></div>
            <div><dt className="text-xs text-stone-500">Subscriber</dt><dd className="font-semibold">{row.referredUserId?.name || "Unavailable"}</dd></div>
          </dl>
          <p className="text-xs text-stone-500">{new Date(row.createdAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })}</p>
        </article>)}
        <Pager page={page} pages={history.data?.pagination?.pages ?? 1} setPage={setPage} />
      </section>
    </div>
  </div>;
}
