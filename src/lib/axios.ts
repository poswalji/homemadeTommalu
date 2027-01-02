import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { cookieService } from '@/utills/cookies';

// API Base URL from environment or config
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://tommalubackendservice.vercel.app/api';

// Create axios instance
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

let pending: Promise<string> | undefined;
async function getAccess() {
  if (pending) return pending;
  const renew = async () => {
    if (!cookieService.isAuthenticated()) throw new Error('Session closed');
    const response = await axios.post('/api/session?action=refresh', {}, {timeout:15000});
    const token = response.data?.token;
    if (!token || !cookieService.isAuthenticated()) throw new Error('Session closed');
    cookieService.setAuthData(token);
    return token as string;
  };
  pending = Promise.resolve(typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request('tommalu-session', renew) : renew())
    .catch(error => {
      if ([401,403].includes(error.response?.status)) cookieService.clearAuthData();
      throw error;
    }).finally(() => { pending = undefined; });
  return pending;
}

function due(token: string) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    return payload.sid && payload.exp * 1000 < Date.now() + 60000;
  } catch { return false; }
}

// Request interceptor - Add auth token to requests
apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const action = config.url?.match(/^\/auth\/(login|google|verify-email|reset-password|logout)$/)?.[1];
    if (action) {
      config.baseURL = '';
      config.url = '/api/session?action=' + action;
      config.data ??= {};
      const current = cookieService.getCurrentToken();
      if (current && action === 'logout') config.headers.Authorization = 'Bearer ' + current;
      return config;
    }
    const publicRead = config.method?.toLowerCase() === 'get' &&
      ['/homemade/today', '/homemade/plans'].includes(config.url ?? '');
    if (publicRead) {
      config.withCredentials = false;
      config.headers.delete('Authorization');
      config.headers.delete('Content-Type');
      return config;
    }
    let token = cookieService.getCurrentToken();
    if (!config.url?.startsWith('/auth/forgot-password') && cookieService.get('sessionActive') &&
        (!token || due(token))) token = await getAccess();

    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  }
);

// Response interceptor - Handle errors globally
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    // Never replay writes, checkout, or payment requests.
    if (error.response?.status === 401 && originalRequest?.method === 'get' &&
        !originalRequest._retry && originalRequest.headers.Authorization &&
        !/payments?|create-order|checkout/i.test(originalRequest.url || '') &&
        cookieService.get('sessionActive')) {
      originalRequest._retry = true;
      const current = cookieService.getCurrentToken();
      if (!current || originalRequest.headers.Authorization === 'Bearer ' + current) await getAccess();
      return apiClient(originalRequest);
    }

    // Handle 403 Forbidden
    if (error.response?.status === 403) {
      // Handle unauthorized access
      if (typeof window !== 'undefined') {
        // Redirect to home or show error
        console.error('Access forbidden');
      }
    }

    // Handle network errors
    if (!error.response) {
      console.error('Network error:', error.message);
    }

    return Promise.reject(error);
  }
);

// Helper function for handling API errors
export const handleApiError = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{
      success?: boolean;
      error?: {
        message?: string;
        type?: string;
        path?: string;
        method?: string;
        stack?: string;
      };
      message?: string;
    }>;

    if (axiosError.response?.data) {
      const data = axiosError.response.data;

      // Handle backend error format: { success: false, error: { message: ... } }
      if (data.error?.message) {
        return data.error.message;
      }

      // Fallback to direct message property
      if (data.message) {
        return data.message;
      }

      // Fallback to axios error message
      if (axiosError.message) {
        return axiosError.message;
      }
    }

    if (axiosError.request) {
      return 'Network error. Please check your connection.';
    }

    return 'An error occurred';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred';
};

export default apiClient;
