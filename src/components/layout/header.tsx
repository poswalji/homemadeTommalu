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

} from 'lucide-react';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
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
   const router = useRouter();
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
   useEffect(() => { setMobileMenuOpen(false); }, [pathname]);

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
                     className={showBar ? 'w-24 object-contain pt-3 sm:w-[120px]' : 'object-contain pt-3'}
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
                              <Link href='/customer' className='font-medium text-stone-800'>Dashboard</Link>
                           </>
                        )}
                     </>
                  ) : null}
               </nav>

               <div className={showBar ? 'flex items-center gap-1 sm:gap-3' : 'flex items-center space-x-3'}>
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
                 
                  {!isAuthenticated ? (
                     <>
                        <Button
                           onClick={() => router.push('/register')}
                           variant='default'
                           className='hidden md:inline-flex'>
                           Get Started
                        </Button>
                     </>
                  ) : (
                     <>
                        <Button
                           onClick={() => logout.mutate()}
                           variant='ghost'
                           className='hidden md:inline-flex'>
                           <LogOut className='h-4 w-4 mr-2' /> Logout
                        </Button>
                     </>
                  )}

                  {/* Mobile Menu Button */}
                  <Button
                     variant='ghost'
                     size='icon'
                     className='md:hidden'
                     aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                     aria-expanded={mobileMenuOpen}
                     onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
                     {mobileMenuOpen ? (
                        <X className='h-6 w-6' />
                     ) : (
                        <Menu className='h-6 w-6' />
                     )}
                  </Button>
               </div>
            </div>

            {/* Mobile Menu - All Pages */}
            {mobileMenuOpen && (
               <div className='md:hidden max-h-[calc(100dvh-9rem)] overflow-y-auto border-t bg-white'>
                  <nav className='flex flex-col px-4 py-4 space-y-1'>
                     {!showBar && customer && (
                        <Link href='/customer/orders' onClick={() => setMobileMenuOpen(false)}
                           className='flex items-center gap-3 rounded-xl bg-orange-50 p-3 font-bold text-orange-800'>
                           <ShoppingBag size={20} /> My orders
                        </Link>
                     )}
                     {!showBar && (<Link
                        href='/'
                        className='flex items-center gap-3 px-3 py-3 text-base font-medium text-gray-700 rounded-lg hover:bg-gray-50 hover:text-gray-900 transition-colors'
                        onClick={() => setMobileMenuOpen(false)}>
                        <Home className='w-5 h-5 text-gray-500' />
                        Home
                     </Link>)}
                     <Link
                        href='/homemade'
                        className='flex items-center gap-3 px-3 py-3 text-base font-medium text-gray-700 rounded-lg hover:bg-gray-50 hover:text-gray-900 transition-colors'
                        onClick={() => setMobileMenuOpen(false)}>
                        <div className='w-5 h-5 flex items-center justify-center text-xl'>🍽️</div>
                        Place Order
                     </Link>
                     <Link
                        href='/#subscription-plans'
                        className='flex items-center gap-3 px-3 py-3 text-base font-medium text-gray-700 rounded-lg hover:bg-gray-50 hover:text-gray-900 transition-colors'
                        onClick={() => setMobileMenuOpen(false)}>
                        <CalendarDays className='w-5 h-5 text-gray-500' />
                        Subscription Plans
                     </Link>
                     <button
                        type="button"
                        onClick={() => {
                           setMobileMenuOpen(false);
                           if (typeof window !== 'undefined') {
                              window.dispatchEvent(new CustomEvent('open-pwa-install'));
                           }
                        }}
                        className="w-full flex items-center gap-3 px-3 py-3 text-base font-bold text-orange-700 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors cursor-pointer text-left"
                     >
                        <div className="w-5 h-5 flex items-center justify-center text-lg">📲</div>
                        Install Tommalu App
                     </button>

                     <div className='pt-4 border-t space-y-2'>
                        {!isAuthenticated ? (
                           <>
                              <Button
                                 onClick={() => {
                                    router.push('/register');
                                    setMobileMenuOpen(false);
                                 }}
                                 variant='default'
                                 className='w-full'>
                                 Sign Up
                              </Button>
                             
                           </>
                        ) : (
                           <div className='flex justify-between space-x-2'>
                              {!showBar || user?.role !== 'customer' ? (
                                 <Link href={user?.role === 'admin' ? '/admin' : '/customer'}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className='flex min-h-11 flex-1 items-center justify-center rounded-xl border font-bold'>
                                    Dashboard
                                 </Link>
                              ) : null}
                              <Button
                                 onClick={() => {
                                    logout.mutate();
                                    setMobileMenuOpen(false);
                                 }}
                                 variant='ghost'
                                 className='flex-1'>
                                 Logout
                              </Button>
                           </div>
                        )}
                     </div>
                  </nav>
               </div>
            )}
         </header >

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
