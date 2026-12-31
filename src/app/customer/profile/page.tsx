'use client';

import { PhoneLogin, usePhoneConfig } from '@/components/auth/PhoneLogin';
import { useState, useEffect } from 'react';
import { useAuthMe, useUpdateProfile, useChangePassword } from '@/hooks/api';
import { AddressManager } from '@/components/customer/address-manager';
import { DisputeManager } from '@/components/customer/dispute-manager';
import { ChevronDown, Coins, LockKeyhole, Save } from 'lucide-react';
import Link from 'next/link';

export default function CustomerProfilePage() {
  const [view, setView] = useState("Details");
  const { data: authData, isLoading, isError, refetch } = useAuthMe();
  const phoneConfig = usePhoneConfig();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();

  const [profileData, setProfileData] = useState({
    name: '',
    phone: '',
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [profileSuccess, setProfileSuccess] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Initialize form data when user data loads
  useEffect(() => {
    if (authData?.user && !profileData.name && !profileData.phone) {
      setProfileData({
        name: authData.user.name || '',
        phone: authData.user.phone || '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authData?.user]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSuccess(false);
    try {
      await updateProfile.mutateAsync(profileData);
      setProfileSuccess(true);
      setTimeout(() => setProfileSuccess(false), 3000);
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess(false);

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters');
      return;
    }

    try {
      await changePassword.mutateAsync({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      setPasswordSuccess(true);
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setTimeout(() => setPasswordSuccess(false), 3000);
    } catch (err: unknown) {
      const error = err as { message?: string };
      setPasswordError(error?.message || 'Failed to change password');
    }
  };

  const user = authData?.user;
  const panel = 'rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-6';
  const field = 'mt-1.5 min-h-12 w-full min-w-0 rounded-xl border border-stone-300 px-3 py-2 text-base font-normal outline-orange-700';
  const submit = 'flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#c94208] px-5 font-bold text-white hover:bg-orange-800 disabled:opacity-60 sm:w-auto';
  const passwords = [
    ['currentPassword', 'Current password'],
    ['newPassword', 'New password'],
    ['confirmPassword', 'Confirm new password'],
  ] as const;
  if (isLoading) return <p role="status">Loading profile…</p>;
  if (isError) return <button className={submit} onClick={() => refetch()}>Couldn’t load profile · Retry</button>;
  if (!user) return <Link className={submit} href="/login?returnUrl=%2Fcustomer%2Fprofile">Sign in to see your profile</Link>;

  return (
    <div className="mx-auto max-w-3xl space-y-4 pt-1 text-[#301b10] sm:pt-4">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My profile</h1>
      <section className="overflow-hidden rounded-3xl bg-[#402314] text-white">
        <div className="flex items-center gap-3 p-4 sm:p-6">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-[#ffb351] text-lg font-bold text-[#402314]">
            {user.name?.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase() || 'T'}
          </span>
          <div className="min-w-0 wrap-anywhere">
            <h2 className="text-lg font-bold">{user.name}</h2>
            <p className="text-sm text-orange-100">{user.email || user.verifiedMobile}</p>
          </div>
        </div>
        {user.tokens != null && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#fff0d7] px-4 py-3 text-sm font-bold text-orange-950 sm:px-6">
            <span className="flex items-center gap-2"><Coins size={18} />{user.tokens.toLocaleString('en-IN')} tokens</span>
            <span>Worth ₹{(user.tokens / 10).toFixed(2)}</span>
          </div>
        )}
      </section>
      <div role="group" aria-label="Profile sections" className="flex gap-1 rounded-2xl border border-stone-200 bg-white p-1">
        {['Details','Addresses','Disputes'].map(tab => (
          <button key={tab} onClick={() => {
            if (view !== tab) {
              setPasswordData({currentPassword:'', newPassword:'', confirmPassword:''});
              setPasswordError('');
              setView(tab);
            }
          }} aria-pressed={view === tab}
            className="min-h-11 flex-1 cursor-pointer rounded-xl text-sm font-bold aria-pressed:bg-[#402314] aria-pressed:text-white">{tab}</button>
        ))}
      </div>
      {view === 'Details' ? (
        <>
          <section className={panel}>
            <h2 className="mb-4 text-lg font-bold tracking-tight">Contact details</h2>
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="min-w-0 text-sm font-semibold">Full name
                  <input required id="name" autoComplete="name" className={field} value={profileData.name}
                    onChange={e => setProfileData({...profileData,name:e.target.value})} />
                </label>
                <label className="min-w-0 text-sm font-semibold">Mobile number
                  <input readOnly={!!user.verifiedMobile} id="phone" type="tel" autoComplete="tel" className={field} placeholder="Your phone number" value={profileData.phone}
                    onChange={e => setProfileData({...profileData,phone:e.target.value})} />
                </label>
              </div>
              {profileSuccess && <p role="status" className="text-sm text-green-800">Profile updated.</p>}
              {updateProfile.isError && <p role="alert" className="text-sm text-red-700">Couldn’t save your details. Please try again.</p>}
              <button type="submit" className={submit} disabled={updateProfile.isPending}>
                <Save size={17} /> {updateProfile.isPending ? 'Saving…' : 'Save changes'}
              </button>
            </form>
          </section>
          {phoneConfig.data && user.role === 'customer' && (user.verifiedMobile ?
            <p className="text-sm font-semibold text-green-800">Verified mobile · +91 {user.verifiedMobile}</p>
            : <PhoneLogin link phone={profileData.phone} name={profileData.name}/>)}
          {user.email && <details className={panel + ' group'}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold">
              <LockKeyhole size={18} className="text-orange-700" />Change password<ChevronDown size={16} className="ml-auto group-open:rotate-180" />
            </summary>
            <form onSubmit={handlePasswordSubmit} className="mt-3 space-y-4">
              {passwords.map(([key, label]) => (
                <label key={key} className="block text-sm font-semibold">{label}
                  <input id={key} className={field} type="password" required minLength={key === 'currentPassword' ? undefined : 6}
                    autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'}
                    value={passwordData[key]} onChange={e => setPasswordData({...passwordData,[key]:e.target.value})} />
                </label>
              ))}
              {passwordError && <p role="alert" className="text-sm text-red-700">{passwordError}</p>}
              {passwordSuccess && <p role="status" className="text-sm text-green-800">Password updated.</p>}
              <button type="submit" disabled={changePassword.isPending} className={submit}>{changePassword.isPending ? 'Updating…' : 'Update password'}</button>
            </form>
          </details>}
        </>
      ) : view === 'Addresses' ? <AddressManager /> : <DisputeManager />}
    </div>
  );
}
