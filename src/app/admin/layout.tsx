'use client';

import { AdminSidebar } from '@/components/layout/admin-sidebar';
import Link from 'next/link';
import { Menu } from 'lucide-react';
import { useAuthMe } from '@/hooks/api';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';

import { AdminRealtimeListener } from '@/components/admin/admin-realtime-listener';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: authData, isLoading } = useAuthMe();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeMenu = useCallback(() => setSidebarOpen(false), []);
  useEffect(closeMenu, [pathname, closeMenu]);

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    // Don't redirect if we are on the admin login page
    if (pathname === '/admin/login') return;

    if (!isLoading && (!authData?.user || authData.user.role !== 'admin')) {
      router.push('/admin/login'); // Redirect to ADMIN login, not generic login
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
      <AdminSidebar isOpen={sidebarOpen} onClose={closeMenu} />
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-stone-200 bg-white px-2 md:hidden">
        <button
          type="button"
          aria-label="Open admin menu"
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen(true)}
          className="grid size-11 place-items-center rounded-xl hover:bg-stone-100"
        >
          <Menu size={21} />
        </button>
        <Link href="/admin" aria-label="Back to dashboard" className="text-lg font-black tracking-tight text-orange-700">
          Tommalu <span className="text-sm font-semibold text-stone-600">Admin</span>
        </Link>
      </header>
      <main className="relative min-w-0 px-3 py-4 sm:p-5 md:ml-64 lg:p-7">
        <AdminRealtimeListener />
        {children}
      </main>
    </div>
  );
}
