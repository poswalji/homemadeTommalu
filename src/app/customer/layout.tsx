'use client';

import { Header } from '@/components/layout/header';
import { useAuth } from '@/providers/auth-provider';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated } = useAuth();
  const pathname = usePathname() || '/customer';
  const search = useSearchParams();
  const returnUrl = (pathname === '/customer/reviews' || pathname.startsWith('/customer/disputes/')) && search
    ? pathname + '?' + search.toString() : pathname;
  return (
    <Suspense>
      <div className="min-h-screen flex flex-col bg-[#faf9f6]">
        <Header />
        <div className="flex-1 flex relative">
          {/* Main Content */}
          <main className="min-w-0 flex-1 md:ml-64 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8 min-h-[calc(100vh-4rem)]">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
              {isLoading ? <p role="status">Loading account…</p> : isAuthenticated ? children : (
                <section className="mx-auto mt-10 max-w-sm rounded-3xl border border-stone-200 bg-white p-6 text-center">
                  <h1 className="text-xl font-bold">Sign in to view your account</h1>
                  <Link href={'/login?returnUrl=' + encodeURIComponent(returnUrl)}
                    className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-orange-700 px-6 font-bold text-white">Sign in</Link>
                </section>
              )}
            </div>
          </main>
        </div>
      </div>
    </Suspense>
  );
}
