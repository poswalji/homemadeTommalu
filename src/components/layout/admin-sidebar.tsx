'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  MessageSquareText,
  Users,
  ShoppingBag,
  LogOut,
  Ticket,
  ChartBar,
  ChefHat,
  Bike,
  CreditCard,
  Tag,
  Bell,
  Boxes,
  ChevronDown,
  Gift,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useLogout } from '@/hooks/api';
import { useEffect, useRef } from 'react';

const adminNavItems = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Orders', href: '/admin/orders', icon: ShoppingBag },
  { name: 'Daily menu', href: '/admin/homemade-food', icon: ChefHat },
  { name: 'Subscriptions', href: '/admin/subscriptions', icon: CreditCard },
  { name: 'Deliveries', href: '/admin/delivery-boys', icon: Bike },
  { name: 'Reviews', href: '/admin/reviews', icon: MessageSquareText },
  { name: 'Sales & collections', href: '/admin/analytics', icon: ChartBar },
];
const extraItems = [
  { name: 'Kitchen stock', href: '/admin/inventory', icon: Boxes },
  { name: 'Users', href: '/admin/users', icon: Users },
  { name: 'Coupons', href: '/admin/promotions', icon: Tag },
  { name: 'Referrals', href: '/admin/referrals', icon: Gift },
  { name: 'Notifications', href: '/admin/notifications', icon: Bell },
  { name: 'Disputes', href: '/admin/disputes', icon: Ticket },
];

interface AdminSidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminSidebar({ isOpen, onClose }: AdminSidebarProps) {
  const pathname = usePathname();
  const logout = useLogout();

  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const drawer = dialog.current!;
    const desktop = window.matchMedia('(min-width: 768px)');
    const close = () => onClose();
    drawer.showModal();
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    desktop.addEventListener('change', close);
    return () => {
      drawer.close();
      document.body.style.overflow = scroll;
      desktop.removeEventListener('change', close);
    };
  }, [isOpen, onClose]);

  const active = (href: string) => pathname === href || (href !== '/admin' && !!pathname?.startsWith(href + '/'));
  const renderLink = ({ name, href, icon: Icon }: (typeof adminNavItems)[number]) => {
          const current = active(href);
          return (
            <Link
              key={href}
              href={href} prefetch={false}
              onClick={onClose}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold',
                current ? 'bg-orange-50 text-orange-800' : 'text-stone-600 hover:bg-stone-100',
              )}
            >
              <Icon size={18} />
              {name}
            </Link>
          );
        };

  const menu = (
    <div className="flex min-h-full flex-col bg-white">
      <div className="flex items-center justify-between gap-2 px-5 py-4">
        <Link onClick={onClose} href="/admin" className="text-xl font-black tracking-tight text-orange-700">
          Tommalu <span className="text-sm font-semibold text-stone-600">Admin</span>
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="grid size-11 place-items-center rounded-full bg-stone-100 md:hidden"
        >
          <X size={19} />
        </button>
      </div>
      <nav aria-label="Admin" className="flex-1 space-y-1 px-3 pb-4">
        {adminNavItems.map(renderLink)}
        <details key={pathname} open={extraItems.some(item => active(item.href))} className="group mt-4 border-t pt-2">
          <summary className="flex min-h-12 list-none cursor-pointer items-center justify-between rounded-xl px-3 text-sm font-bold text-stone-700 hover:bg-stone-50 [&::-webkit-details-marker]:hidden">
            More tools <ChevronDown size={17} className="group-open:rotate-180" />
          </summary>
          <div className="space-y-1">{extraItems.map(renderLink)}</div>
        </details>
      </nav>
      <div className="border-t border-stone-100 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <Button
          variant="ghost"
          className="min-h-11 w-full justify-start gap-3 text-red-700"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {logout.isPending ? <Spinner size="sm" /> : <LogOut size={18} />} Logout
        </Button>
      </div>
    </div>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto border-r border-stone-200 md:block">
        {menu}
      </aside>
      <dialog
        ref={dialog}
        aria-label="Admin navigation"
        onCancel={onClose}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-72 max-w-[90vw] overflow-y-auto overscroll-contain p-0 backdrop:bg-black/45"
      >
        {isOpen && menu}
      </dialog>
    </>
  );
}
