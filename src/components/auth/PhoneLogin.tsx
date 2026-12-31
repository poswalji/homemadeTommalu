'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Auth, ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import Link from 'next/link';
import { apiClient } from '@/lib/axios';
import { cookieService } from '@/utills/cookies';
import { authKeys } from '@/hooks/api/use-auth';
import type { AuthResponse } from '@/services/api/auth.api';

export function usePhoneConfig() {
  return useQuery({
    queryKey: ['phone-login-config'],
    queryFn: async () => (await apiClient.get<{enabled:boolean}>('/auth/phone/config', {timeout:5000})).data.enabled,
    staleTime: 60000, retry: 1,
  });
}

type Props = {
  phone?: string;
  name?: string;
  link?: boolean;
  beforeLogin?: (user: AuthResponse['user']) => void;
  onSuccess?: (user: AuthResponse['user']) => void;
};

export function PhoneLogin({phone, name, link, beforeLogin, onSuccess}: Props) {
  const client = useQueryClient();
  const [number,setNumber] = useState('');
  const mobile = (phone ?? number).replace(/[^0-9]/g,'').replace(/^91(?=\d{10}$)/,'');
  const [sent,setSent] = useState('');
  const [code,setCode] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [wait,setWait] = useState(0);
  const captcha = useRef<HTMLDivElement>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const authRef = useRef<Auth | null>(null);
  const confirmation = useRef<ConfirmationResult | null>(null);
  const current = useRef(mobile);
  const working = useRef(false);

  useEffect(() => {
    current.current = mobile;
    setSent(''); setCode(''); setError('');
    confirmation.current = null;
    return () => { current.current = ''; verifier.current?.clear(); verifier.current = null; };
  }, [mobile]);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(wait-1),1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function send() {
    if (working.current || wait || !captcha.current) return;
    if (!/^[6-9]\d{9}$/.test(mobile)) return setError('Enter a valid 10-digit Indian mobile number.');
    working.current = true; setBusy(true); setError('');
    try {
      const [{app}, sdk] = await Promise.all([import('@/config/firebase.config'), import('firebase/auth')]);
      const auth = sdk.getAuth(app);
      authRef.current = auth;
      await sdk.setPersistence(auth, sdk.inMemoryPersistence);
      if (!captcha.current || current.current !== mobile) return;
      verifier.current?.clear();
      verifier.current = new sdk.RecaptchaVerifier(auth,captcha.current,{size:'invisible'});
      const result = await sdk.signInWithPhoneNumber(auth,'+91'+mobile,verifier.current);
      if (current.current !== mobile) return;
      confirmation.current = result;
      setSent(mobile); setCode(''); setWait(60);
    } catch (e: any) {
      if (current.current !== mobile) return;
      if (e.code === 'auth/too-many-requests') setWait(60);
      setError(e.code === 'auth/too-many-requests' ? 'Too many requests. Please wait before trying again.' :
        'Could not send the SMS. Check your number and try again.');
    } finally {
      working.current = false; setBusy(false);
    }
  }

  async function verify() {
    if (working.current || !confirmation.current || sent !== mobile || !/^\d{6}$/.test(code)) return;
    working.current = true; setBusy(true); setError('');
    try {
      const credential = await confirmation.current.confirm(code);
      let idToken: string;
      try { idToken = await credential.user.getIdToken(); }
      finally { await authRef.current?.signOut(); }
      if (current.current !== mobile) return;
      const response = await apiClient.post<AuthResponse>(link ? '/auth/phone/link' : '/auth/phone/login',
        { idToken, phone:mobile, name:name?.trim(), rememberMe:true });
      const data = response.data;
      if (!data.success || !data.token || data.user?.verifiedMobile !== mobile) throw Error('Verification failed');
      if (current.current !== mobile) return;
      await client.cancelQueries({queryKey:authKeys.me()});
      if (current.current !== mobile) return;
      beforeLogin?.(data.user);
      cookieService.setAuthData(data.token);
      cookieService.setUser(data.user);
      client.setQueryData(authKeys.me(), { success:true, user:data.user });
      onSuccess?.(data.user);
    } catch (e:any) {
      if (current.current !== mobile) return;
      if (e.code === 'auth/invalid-verification-code') setError('Incorrect OTP. Check the SMS and try again.');
      else {
        confirmation.current = null; setSent(''); setCode('');
        setError(e.response?.data?.error?.message || e.response?.data?.message || 'Verification expired or failed. Request a new OTP.');
      }
    } finally { working.current = false; setBusy(false); }
  }

  const button = 'mt-3 flex min-h-12 w-full items-center justify-center rounded-xl bg-orange-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-60';
  return <section id="phone-login" className="scroll-mt-24 rounded-2xl border border-orange-200 bg-orange-50 p-3 text-sm text-stone-900">
    <h3 className="font-bold">{link ? 'Verify your mobile' : 'Sign in with mobile'}</h3>
    {phone === undefined && <label className="mt-2 flex min-h-12 items-center gap-2 rounded-xl border bg-white px-3">
      <span>+91</span>
      <input aria-label="Mobile number" type="tel" inputMode="numeric" autoComplete="tel-national"
        className="min-w-0 flex-1 text-base" placeholder="10-digit number" value={number} disabled={busy}
        onChange={e=>setNumber(e.target.value.replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'').slice(0,10))}/>
    </label>}
    <div ref={captcha}/>
    {sent === mobile && sent ? <>
      <label className="mt-2 block">Enter the SMS code sent to +91 {sent}
        <input aria-label="6-digit OTP" inputMode="numeric" maxLength={6} autoComplete="one-time-code"
          className="mt-2 h-12 w-full rounded-xl border bg-white text-center text-xl tracking-[0.3em]"
          value={code} disabled={busy} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void verify();}}}/>
      </label>
      <button type="button" className={button} disabled={busy || code.length !== 6} onClick={verify}>{busy ? 'Please wait…' : 'Verify OTP'}</button>
      <button type="button" className="min-h-11 w-full font-bold text-orange-800" disabled={busy || wait>0} onClick={send}>{wait ? 'Resend in '+wait+'s' : 'Resend OTP'}</button>
    </> : <>
      <p className="mt-2 text-xs leading-5 text-stone-700">{link ? 'This number will become your sign-in number.' : 'New number? Verification creates your Tommalu account.'} Google processes your number for SMS verification and abuse prevention. SMS rates may apply.</p>
      <button type="button" className={button} disabled={busy || wait>0} onClick={send}>{busy ? 'Sending…' : wait ? 'Retry in '+wait+'s' : 'Send OTP'}</button>
    </>}
    {error && <p role="alert" className="mt-2 text-sm font-medium text-red-800">{error}</p>}
    {!link && phone !== undefined && <Link href="/login?returnUrl=%2Fcheckout" className="mt-1 flex min-h-11 items-center justify-center font-semibold text-orange-900">Use email or Google</Link>}
  </section>;
}
