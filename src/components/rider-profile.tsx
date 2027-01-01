"use client";

import { Payroll } from '@/components/rider-payroll';
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";

type Profile = {
  name: string; phone: string; employmentStatus: string;
  joiningDate?: string; monthlySalary?: number; shift?: string;
};

function Details({base}: {base:string}) {
  const [profile,setProfile] = useState<Profile>();
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem('deliveryToken');
    const timer = setTimeout(()=>controller.abort(),15000);
    let current = true;
    void fetch(base+'/delivery-boys/me', {
      headers:{Authorization:'Bearer '+token}, cache:'no-store', signal:controller.signal,
    }).then(async response=>{
      const result = await response.json();
      if (!response.ok || !result.success || !result.data || token !== localStorage.getItem('deliveryToken')) throw Error();
      if (current) setProfile(result.data);
    }).catch(()=>{ if(current) setFailed(true); }).finally(()=>clearTimeout(timer));
    return ()=>{ current=false; controller.abort(); clearTimeout(timer); };
  },[base]);
  if (failed) return <p role="alert">Couldn’t load your profile. Close and reopen to retry.</p>;
  if (!profile) return <p role="status">Loading profile…</p>;
  const rows = [
    ['Phone',profile.phone],
    ['Joining date',profile.joiningDate && new Date(profile.joiningDate+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})],
    ['Shift',profile.shift === 'Both' ? 'Lunch & dinner' : profile.shift],
    ['Status',profile.employmentStatus],
  ];
  return <div className="space-y-4 [overflow-wrap:anywhere]">
    <h3 className="text-xl font-bold">{profile.name}</h3>
    <dl className="divide-y divide-stone-100 text-sm">
      {rows.map(([label,value])=><div key={label} className="flex justify-between gap-3 py-3">
        <dt className="text-stone-600">{label}</dt><dd className="text-right font-semibold">{value || 'Not set'}</dd>
      </div>)}
    </dl>
    <div className="rounded-2xl bg-orange-50 p-4 text-orange-950">
      <p className="text-sm">Monthly salary</p>
      <strong className="text-2xl">{profile.monthlySalary == null ? 'Not set' : '₹'+profile.monthlySalary.toLocaleString('en-IN')}</strong>
    </div>
  </div>;
}

export function RiderProfileButton({base}: {base:string}) {
  return <Dialog>
    <DialogTrigger className="min-h-11 rounded-xl bg-orange-50 px-2 text-sm font-bold text-orange-800">Profile</DialogTrigger>
    <DialogContent className="w-[calc(100%-1.5rem)] max-w-md rounded-2xl bg-white p-5 text-stone-900">
      <DialogTitle>My profile</DialogTitle>
      <DialogDescription>Contact your admin to update these details.</DialogDescription>
      <Details base={base} />
      <Payroll base={base} />
    </DialogContent>
  </Dialog>;
}
