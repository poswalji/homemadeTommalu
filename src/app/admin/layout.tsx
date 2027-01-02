'use client';

import { NotificationBell } from '@/components/layout/notification-bell';
import { AdminSidebar } from '@/components/layout/admin-sidebar';
import Link from 'next/link';
import { Menu } from 'lucide-react';
import { useAuthMe } from '@/hooks/api';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState, useCallback, useSyncExternalStore } from 'react';

import { AdminRealtimeListener } from '@/components/admin/admin-realtime-listener';

const subscribe = () => () => {};

function AdminNavigation() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeMenu = useCallback(() => setSidebarOpen(false), []);
  return (
    <>
      <AdminSidebar isOpen={sidebarOpen} onClose={closeMenu} />
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-stone-200 bg-white px-2 md:fixed md:left-[12.5rem] md:top-1 md:z-40 md:h-auto md:border-0 md:p-0">
        <button
          type="button"
          aria-label="Open admin menu"
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen(true)}
          className="grid size-11 place-items-center rounded-xl hover:bg-stone-100 md:hidden"
        >
          <Menu size={21} />
        </button>
        <Link href="/admin" aria-label="Back to dashboard" className="text-lg font-black tracking-tight text-orange-700 md:hidden">
          Tommalu <span className="text-sm font-semibold text-stone-600">Admin</span>
        </Link>
        <div className="ml-auto"><NotificationBell /></div>
      </header>
    </>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: authData, isLoading } = useAuthMe();
  const router = useRouter();
  const pathname = usePathname();
  const isMounted = useSyncExternalStore(subscribe, () => true, () => false);

  useEffect(() => {
    // Don't redirect if we are on the admin login page
    if (pathname === '/admin/login') return;

    if (!isLoading && (!authData?.user || authData.user.role !== 'admin')) {
      const returnUrl = (pathname === '/admin/reviews' || pathname?.startsWith('/admin/disputes/')) ? '?returnUrl=' + encodeURIComponent(pathname + window.location.search) : '';
      router.replace('/admin/login' + returnUrl);
    }
  }, [authData, isLoading, router, pathname]);

  if (!isMounted) {
    return null;
  }

  // If accessing login page, just render it without layout
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  if (isLoading) {
    return (
      <p role="status" className="grid min-h-dvh place-items-center text-sm font-semibold text-stone-600">
        Loading admin…
      </p>
    );
  }

  // Extra protection: If not admin, don't show layout content (though useEffect should redirect)
  if (!authData?.user || authData.user.role !== 'admin') {
    return null;
  }

  return (
    <div className="min-h-dvh bg-[#f8f8f6] text-stone-900">
      <AdminNavigation key={pathname} />
      <main className="relative min-w-0 px-3 py-4 sm:p-5 md:ml-64 lg:p-7">
        <AdminRealtimeListener />
        {children}
      </main>
    </div>
  );
}
