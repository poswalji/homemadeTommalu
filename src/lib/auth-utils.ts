import { useRouter } from 'next/navigation';
import type { UserRole } from '@/services/api/auth.api';

/**
 * Get the dashboard route based on user role
 */
export function getDashboardRoute(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin';
    case 'customer':
      return '/customer';
    default:
      return '/';
  }
}

/**
 * Check if user has access to a route based on their role
 */
export function canAccessRoute(userRole: UserRole | undefined, route: string): boolean {
  if (!userRole) return false;

  if (route.startsWith('/admin')) {
    return userRole === 'admin';
  }

 

  if (route.startsWith('/customer')) {
    return userRole === 'customer';
  }

  // Public routes
  return true;
}

/**
 * Hook to redirect user to their dashboard based on role
 */
export function useRoleBasedRedirect(role: UserRole | undefined) {
  const router = useRouter();

  const redirectToDashboard = () => {
    if (!role) {
      router.push('/login');
      return;
    }

    const dashboardRoute = getDashboardRoute(role);
    router.push(dashboardRoute);
  };

  return { redirectToDashboard };
}


// Use the same destination for fresh sign-ins and restored sessions.
export function loginDestination(role: UserRole, returnUrl: string | null) {
  if (returnUrl?.startsWith('/') && !returnUrl.startsWith('//') && !/[\\\x00-\x1f]/.test(returnUrl)) {
    const dest = new URL(returnUrl, 'https://tommalu.com');
    if (!dest.pathname.startsWith('//') && !/^\/(login|register|verify-email)\/?$/.test(dest.pathname)) {
      return dest.pathname + dest.search + dest.hash;
    }
  }
  return getDashboardRoute(role);
}
