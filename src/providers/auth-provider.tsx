"use client";

import React, { createContext, useContext, useEffect, useState, ReactNode, SetStateAction, Dispatch } from 'react';
import { useAuthMe } from '@/hooks/api/use-auth';
import { cookieService } from '@/utills/cookies';
import type { User } from '@/services/api/auth.api';
import { getDashboardRoute, loginDestination } from '@/lib/auth-utils';
import { useRouter, usePathname } from 'next/navigation';
import { getGuestCart, saveGuestCart } from '@/lib/cart-storage';
import { cartApi } from '@/services/api/cart.api';
import { toast } from 'sonner';

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refetch: () => void;
  setUser: (Dispatch<SetStateAction<User | null>>) ;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Initialize user from cookie directly (only on client side)
  const [user, setUser] = useState<User | null>(() => {
    if (typeof window !== 'undefined') {
      return cookieService.getCurrentUser();
    }
    return null;
  });
  const [isInitialized, setIsInitialized] = useState(() => typeof window !== 'undefined');
  const router = useRouter();
  const pathname = usePathname();

  // Auto-login: Check for existing auth token
  const { data: authData, isLoading, refetch } = useAuthMe();

  const syncing = React.useRef(false);
  // Update user when auth data changes
  useEffect(() => {
    if (authData?.success && authData?.user) {
      setUser(authData.user);
      // Update cookie with latest user data
      const token = cookieService.getCurrentToken();
      if (token) {
        cookieService.setAuthData(token);
      }
      cookieService.setUser(authData.user);
      // After successful auth, try to sync any guest cart items
      if (syncing.current) return;
      syncing.current=true;
      const account=authData.user._id || authData.user.id;
      void (async () => {
        const items=getGuestCart().items;
        if (!items.length) return;
        let saved=0;
        for (const item of items) {
          const current=cookieService.getCurrentUser();
          if ((current?._id || current?.id)!==account) return;
          try {
            const result=await cartApi.addToCart(item);
            if (result?.success===false) continue;
          } catch { continue; }
          const cart=getGuestCart();
          cart.items=cart.items.map(row=>row.menuItemId===item.menuItemId
            ? {...row,quantity:row.quantity-item.quantity} : row).filter(row=>row.quantity>0);
          saveGuestCart(cart);
          saved++;
        }
        if (saved===items.length) toast.success('Your saved cart has been synced.');
        else toast.error('Some items could not sync. They are still saved on this device.');
      })().finally(()=>{syncing.current=false;});
    } else if (authData && !authData.success) {
      setUser(null);
      cookieService.clearAuthData();
    }
  }, [authData]);

  useEffect(() => {
    if (isInitialized && user && (pathname === '/login' || pathname === '/register' || pathname === '/verify-email')) {
      // Only redirect if email is verified
      if (user.emailVerified !== false) {
        const destination = pathname === '/login'
          ? loginDestination(user.role, new URLSearchParams(window.location.search).get('returnUrl'))
          : getDashboardRoute(user.role);
        router.replace(destination);
      }
    }
  }, [user, pathname, isInitialized, router]);

  const value: AuthContextType = {
    user,
    isLoading: isLoading || !isInitialized,
    isAuthenticated: !!user,
    setUser,
    refetch: async () => {
      await refetch();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}



