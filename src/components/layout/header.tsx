'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
   ShoppingCart,
   Menu,
   X,
   LogOut,
   Home,
   ShoppingBag,
   User,
   LayoutDashboard,
   CalendarDays,
   ChevronRight,
   Smartphone,
   Utensils,
} from 'lucide-react';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/providers/auth-provider';

import { useLogout } from '@/hooks/api/use-auth';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';
import { useApp } from '@/context/app-context';
import { CartDrawer } from '@/components/cart/cart-drawer';
import { NotificationBell } from './notification-bell';

const customerNavItems = [
   { name: 'Dashboard', href: '/customer', icon: LayoutDashboard },
   { name: 'Orders', href: '/customer/orders', icon: ShoppingBag },
   { name: 'Subscriptions', href: '/customer/subscriptions', icon: CalendarDays },
   { name: 'Profile', href: '/customer/profile', icon: User },
];

export function Header() {
   const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

   const [isCartOpen, setIsCartOpen] = useState(false);
   const menu = useRef<HTMLDialogElement>(null);
   const pathname = usePathname();
   const { isAuthenticated, user } = useAuth();
   const { cartCount } = useApp();
   const logout = useLogout();

   // Check if we're on a customer page
   const isCustomerPage = pathname?.startsWith('/customer');

   const customer = isAuthenticated && user?.role === 'customer';
   const showBar = isCustomerPage || (customer && (pathname === '/' || pathname === '/homemade'));
   const isCurrent = (href: string) => pathname === href ||
      (href !== '/customer' && href !== '/' && pathname?.startsWith(href + '/'));
   const closeMenu = () => menu.current?.close();
   useEffect(() => { menu.current?.close(); }, [pathname]);
   const accountLinks = [
      { name: 'My Orders', href: '/customer/orders', icon: ShoppingBag },
      { name: 'My Profile', href: '/customer/profile', icon: User },
      { name: 'My Subscriptions', href: '/customer/subscriptions', icon: CalendarDays },
      { name: 'Account Overview', href: '/customer', icon: LayoutDashboard },
   ];
   const shopLinks = [
      { name: 'Place Order', href: '/homemade', icon: Utensils },
      { name: 'Browse Plans', href: '/#subscription-plans', icon: CalendarDays },
      { name: 'Home', href: '/', icon: Home },
   ];
   const renderLink = ({name, href, icon: Icon}: (typeof shopLinks)[number]) => {
      const requiresLogin = !isAuthenticated && href.startsWith('/customer');
      const active = !requiresLogin && isCurrent(href);
      return (
         <Link key={href} href={requiresLogin ? '/login?returnUrl=' + encodeURIComponent(href) : href}
            prefetch={false} onClick={closeMenu} aria-current={active ? 'page' : undefined}
            className={cn('flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-orange-50 focus-visible:outline-orange-700',
               active ? 'bg-orange-50 text-orange-900' : 'text-stone-800')}>
            <Icon size={20} className="shrink-0 text-orange-700" aria-hidden="true" />
            {name}
            <ChevronRight size={17} className="ml-auto text-stone-400" aria-hidden="true" />
         </Link>
      );
   };

   return (
      <>
         <header className='sticky top-0 z-50 w-full border-b bg-white/85 backdrop-blur'>
            <div className='container flex h-16 items-center justify-between px-4 mx-auto'>
               <Link
                  href='/'
                  className='flex items-center  space-x-2'
                  aria-label='Tommalu Home'>
                  <Image
                     src='/logo.png'
                     alt='Tommalu'
                     className='w-24 object-contain pt-3 sm:w-[120px]'
                     width={120}
                     height={32}
                     priority
                  />
               </Link>

               {/* Desktop Navigation */}
               <nav className='hidden md:flex items-center gap-2 text-xs lg:gap-6 lg:text-base'>
                  {!isCustomerPage ? (
                     <>
                        <Link
                           href='/'
                           className='font-medium text-gray-900'>
                           Home
                        </Link>
                        <Link
                           href='/homemade'
                           className='font-medium text-gray-900'>
                           Place Order
                        </Link>
                        <Link
                           href='/#subscription-plans'
                           className='font-medium text-gray-900'>
                           Subscription Plans
                        </Link>
                        {user?.role === 'admin' && (
                           <Link
                              href='/admin'
                              className='font-medium text-gray-900'>
                              Dashboard
                           </Link>
                        )}
                       
                        {customer && (
                           <>
                              <Link href='/customer/orders' className='rounded-xl bg-orange-50 px-3 py-2 font-bold text-orange-800'>Orders</Link>
                              <Link href='/customer/profile' className='font-medium text-stone-800'>My Profile</Link>
                           </>
                        )}
                     </>
                  ) : null}
               </nav>

               <div className='flex items-center gap-1 lg:gap-3'>
                  {/* Notification Bell (Swiggy / Zomato style) */}
                   <NotificationBell />

                   {/* Cart Button with Count Badge */}
                  <button
                     type='button'
                     onClick={() => setIsCartOpen(true)}
                     className='relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition-all cursor-pointer shadow-2xs group'
                     title='View Cart'
                     aria-label='View Food Cart'>
                     <ShoppingCart className='w-4 h-4 text-orange-600 transition-transform group-hover:scale-110' />
                     <span className='hidden sm:inline text-xs font-black text-orange-950'>Cart</span>
                     {cartCount > 0 && (
                        <span className='ml-0.5 bg-orange-600 text-white font-black text-[10px] min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center shadow-xs animate-in zoom-in-75 duration-200'>
                           {cartCount}
                        </span>
                     )}
                  </button>
                 
                  {!isAuthenticated && (
                     <Link href="/login" className="hidden min-h-11 items-center rounded-xl bg-orange-700 px-4 text-sm font-bold text-white md:inline-flex">
                        Sign in
                     </Link>
                  )}
                  <button type="button" aria-label="Open menu" aria-controls="tommalu-menu"
                     aria-haspopup="dialog" aria-expanded={mobileMenuOpen}
                     onClick={() => { menu.current?.showModal(); setMobileMenuOpen(true); }}
                     className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-900 hover:bg-orange-50">
                     <Menu size={23} />
                  </button>
               </div>
            </div>
         </header>

         <dialog ref={menu} id="tommalu-menu" aria-labelledby="menu-title"
            onClose={() => setMobileMenuOpen(false)}
            onClick={e => { if (e.target === e.currentTarget) closeMenu(); }}
            className="fixed inset-0 m-0 ml-auto h-[100dvh] max-h-none w-[min(92vw,23rem)] max-w-none overflow-y-auto overscroll-contain border-0 bg-white p-0 text-stone-900 shadow-2xl backdrop:bg-stone-950/40">
            <div className="min-h-full pb-[calc(1rem+env(safe-area-inset-bottom))]">
               <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-100 bg-white px-4 py-2">
                  <h2 id="menu-title" className="text-xl font-bold tracking-tight">Tommalu</h2>
                  <button type="button" aria-label="Close menu" onClick={closeMenu}
                     className="flex size-11 items-center justify-center rounded-full bg-stone-100">
                     <X size={20} />
                  </button>
               </div>
               <nav aria-label="Main menu" className="px-3">
                  {!isAuthenticated && (
                     <div className="grid grid-cols-2 gap-2 pt-4 text-center text-sm font-bold">
                        <Link href="/login" onClick={closeMenu} className="rounded-xl bg-orange-700 px-2 py-3 text-white">Sign in</Link>
                        <Link href="/register" onClick={closeMenu} className="rounded-xl border border-orange-200 px-2 py-3 text-orange-800">Sign up</Link>
                     </div>
                  )}
                  <div className="border-b border-stone-100 py-3">
                     {user?.role === 'admin'
                        ? renderLink({ name: 'Admin Dashboard', href: '/admin', icon: LayoutDashboard })
                        : <>
                           <h3 className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-stone-500">My account</h3>
                           {accountLinks.map(renderLink)}
                        </>}
                  </div>
                  <div className="border-b border-stone-100 py-3">
                     <h3 className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-stone-500">Order food</h3>
                     {shopLinks.map(renderLink)}
                  </div>
                  <button type="button" onClick={() => {
                     closeMenu();
                     window.dispatchEvent(new CustomEvent('open-pwa-install'));
                  }} className="mt-3 hidden [.tommalu-install-ready_&]:flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-stone-50">
                     <Smartphone size={20} /> Install Tommalu App
                  </button>
                  {isAuthenticated && (
                     <button type="button" disabled={logout.isPending} onClick={() => { closeMenu(); logout.mutate(); }}
                        className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-red-700 hover:bg-red-50">
                        <LogOut size={20} /> Logout
                     </button>
                  )}
               </nav>
            </div>
         </dialog>

         {/* Customer Sidebar - Desktop */}
         {
            isCustomerPage && (
               <aside className='hidden md:flex fixed left-0 top-16 h-[calc(100vh-4rem)] w-64 bg-white border-r border-gray-200 flex-col z-30'>
                  

                  <nav className='flex-1 p-4 space-y-2 overflow-y-auto'>
                     {customerNavItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = isCurrent(item.href);

                        return (
                           <Link
                              key={item.href}
                              href={item.href}
                              aria-current={isActive ? 'page' : undefined}
                              className={cn(
                                 'flex items-center gap-3 px-4 py-3 rounded-lg transition-colors',
                                 isActive
                                    ? 'bg-orange-50 text-orange-800'
                                    : 'text-gray-700 hover:bg-gray-100'
                              )}>
                              <Icon className='w-5 h-5 shrink-0' />
                              <span className='font-medium'>{item.name}</span>
                           </Link>
                        );
                     })}
                  </nav>

                  {isAuthenticated && <div className='p-4 border-t border-gray-200 bg-white mt-auto'>
                     <Button
                        variant='ghost'
                        className='w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50'
                        onClick={() => logout.mutate()}
                        disabled={logout.isPending}>
                        {logout.isPending ? (
                           <>
                              <Spinner
                                 size='sm'
                                 className='mr-3'
                              />
                              Logging out...
                           </>
                        ) : (
                           <>
                              <LogOut className='w-5 h-5 mr-3' />
                              Logout
                           </>
                        )}
                     </Button>
                  </div>}
               </aside>
            )
         }

         {showBar && (
            <nav aria-label="Customer navigation" data-customer-bar
               className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_#301b100a] md:hidden">
               <div className="grid grid-cols-5 px-1 py-1.5">
                  {[{ name: 'Home', href: '/', icon: Home }, ...customerNavItems].map(({ name, href, icon: Icon }) => {
                     const active = isCurrent(href);
                     const label = name === 'Subscriptions' ? 'Plans' : name === 'Dashboard' ? 'Overview' : name;
                     return (
                        <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                           onClick={() => setMobileMenuOpen(false)}
                           className={cn('flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-semibold transition-colors active:bg-orange-100 sm:text-xs',
                              active ? 'bg-orange-50 text-orange-800' : 'text-stone-600')}>
                           <Icon size={22} strokeWidth={active ? 2.5 : 1.8} aria-hidden="true" />
                           {label}
                        </Link>
                     );
                  })}
               </div>
            </nav>
         )}

      {/* Slide-over Cart Drawer */}
          <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />
       </>
   );
}

