'use client';
import { orderReference } from "@/lib/order-reference";

import { useAuth } from '@/providers/auth-provider';
import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { ref, onValue, off, query, orderByChild, limitToLast, Query } from 'firebase/database';
import { db } from '@/config/firebase.config';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/query.config';
import { showDisputeAlert } from '@/lib/dispute-alert';
import { showReviewAlert } from '@/lib/review-alert';
import { showOrderAlert } from '@/lib/order-alert';
import { toast } from 'sonner';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

interface SocketContextType {
  socket: null; // Kept for backward compatibility, but always null now
  isConnected: boolean;
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Notification) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  stopNotificationSound: (orderId: string) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};

interface SocketProviderProps {
  children: React.ReactNode;
}

export const SocketProvider: React.FC<SocketProviderProps> = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user, isAuthenticated } = useAuth();
  const QueryClient = useQueryClient();
  const userNotificationRef = useRef<Query | null>(null);
  const roleNotificationRef = useRef<Query | null>(null);
  // Track active audio elements for each order
  const activeAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  // Track pending sounds that couldn't play due to autoplay restrictions
  const pendingSounds = useRef<Set<string>>(new Set());
  // Track if user has interacted with the page
  const hasUserInteracted = useRef(false);
  // Track seen notifications to prevent duplicate sounds/toasts (4x notification bug fix)
  const seenNotificationKeys = useRef<Map<string, number>>(new Map());

  // Function to play notification sound for a specific order
  const playNotificationSound = useCallback((orderId: string, forcePlay = false) => {
    // Stop any existing sound for this order
    const existingAudio = activeAudioRefs.current.get(orderId);
    if (existingAudio) {
      existingAudio.pause();
      existingAudio.currentTime = 0;
      activeAudioRefs.current.delete(orderId);
    }

    try {
      // Use the audio file from assets folder
      const audio = new Audio('/notification-ring.wav');
      audio.loop = true; // Loop until stopped
      audio.volume = 0.7; // Set volume to 70%

      // Store the audio element for this order
      activeAudioRefs.current.set(orderId, audio);

      // Try to play the sound
      const playPromise = audio.play();

      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            // Sound started playing successfully
            pendingSounds.current.delete(orderId);
          })
          .catch((error) => {
            // Autoplay was prevented
            if (error.name === 'NotAllowedError' || error.name === 'NotSupportedError') {
              if (forcePlay) {
                // We're forcing play after user interaction - if it still fails, log error
                console.error('Error playing notification sound after user interaction:', error);
              } else {
                // Normal autoplay attempt that was blocked - queue it for later
                pendingSounds.current.add(orderId);
                console.log('Audio autoplay blocked. Sound will play on next user interaction.');
              }
            } else {
              // Other error
              console.error('Error playing notification sound:', error);
            }
          });
      }
    } catch (error) {
      console.error('Error creating audio element:', error);
    }
  }, []);

  // Function to play all pending sounds (called after user interaction)
  const playPendingSounds = useCallback(() => {
    if (pendingSounds.current.size > 0) {
      const orderIds = Array.from(pendingSounds.current);
      orderIds.forEach((orderId) => {
        playNotificationSound(orderId, true);
      });
    }
  }, [playNotificationSound]);

  // Function to stop notification sound for a specific order
  const stopNotificationSound = useCallback((orderId: string) => {
    const audio = activeAudioRefs.current.get(orderId);
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      activeAudioRefs.current.delete(orderId);
    }
    // Also remove from pending sounds
    pendingSounds.current.delete(orderId);
  }, []);

  // Process notification from Firebase
  const processNotification = useCallback((snapshot: any, userId: string, userRole: string) => {
    if (!snapshot.exists()) return;

    const data = snapshot.val();
    const notificationKey = snapshot.key;

    // Handle both single notification and object of notifications
    let notificationsToProcess: any[] = [];

    if (data.event && data.data) {
      // Single notification object
      notificationsToProcess = [{
        key: notificationKey,
        event: data.event,
        data: data.data,
        timestamp: data.timestamp
      }];
    } else {
      // Object of notifications (multiple)
      notificationsToProcess = Object.entries(data).map(([key, value]: [string, any]) => ({
        key,
        event: value.event || 'new_notification',
        data: value.data || value,
        timestamp: value.timestamp
      }));
    }

    notificationsToProcess.forEach((notif) => {
      if (['dispute_created','dispute_replied','dispute_resolved'].includes(notif.data?.type)) {
        const data = notif.data;
        if (Number(notif.timestamp) >= Date.now()-120000 && !data.read &&
            (data.type==='dispute_created' ? userRole==='admin' : userRole==='customer'))
          showDisputeAlert(data,data.title,data.message);
        return;
      }
      if (['review_created', 'review_replied'].includes(notif.data?.type)) {
        const data = notif.data;
        if (Number(notif.timestamp) >= Date.now() - 120000 && !data.read &&
            (data.type === 'review_created' ? userRole === 'admin' : userRole === 'customer')) {
          showReviewAlert(data, data.title, data.message);
        }
        return;
      }
      // onValue sends the entire last page again after every write.
      if (userRole === 'customer') {
        const key = 'customer:' + userId + ':' + notif.key;
        if (seenNotificationKeys.current.has(key)) return;
        seenNotificationKeys.current.set(key, Date.now());
        if (Number(notif.timestamp) < Date.now() - 120000) return;
        const data = notif.data || notif;
        const id = data.orderId || data.relatedId;
        const eventType = notif.event === 'new_notification' ? data.type : notif.event;
        if (id && /^order_/.test(eventType || '')) {
          showOrderAlert(String(id), data.title || 'Order updated', data.message || 'View order details');
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
          QueryClient.invalidateQueries({ queryKey: ['homemade-food'] });
          return;
        }
        window.dispatchEvent(new Event('tommalu-notifications'));
      }
      if (!notif.data) return;
      const { event, data: notificationData } = notif;

      // Convert Firebase notification to app notification format
      let notification: Notification;

      if (event === 'new_notification') {
        // Direct notification format
        notification = {
          id: notificationData.id || notif.key,
          title: notificationData.title || 'Notification',
          message: notificationData.message || '',
          type: notificationData.type || 'general',
          relatedId: notificationData.relatedId,
          read: notificationData.read || false,
          createdAt: notificationData.createdAt || new Date().toISOString()
        };
      } else if (event === 'new_order' || event === 'NEW_ORDER' || event === 'order_created') {
        const orderNum = String(notificationData.orderNumber || (notificationData.orderId ? String(notificationData.orderId).slice(-6) : 'Order')).toUpperCase();
        notification = {
          id: `order-${notificationData.orderId || notif.key}`,
          title: notificationData.title || (userRole === 'customer' ? '🎉 Order Placed Successfully!' : '🔔 New Order Received'),
          message: notificationData.message || (userRole === 'customer'
            ? `Your order #${orderNum} has been placed successfully!`
            : `New order #${orderNum} for ₹${notificationData.finalPrice || notificationData.amount || ''}`),
          type: 'order_created',
          relatedId: notificationData.orderId,
          read: false,
          createdAt: notificationData.createdAt || new Date().toISOString()
        };
      } else if (event === 'order_status_update') {
        notification = {
          id: `order-update-${notificationData.orderId}`,
          title: 'Order Status Updated',
          message: notificationData.message || `Order #${orderReference(notificationData.orderId)} status updated to ${notificationData.status}`,
          type: 'order_status_updated',
          relatedId: notificationData.orderId,
          read: false,
          createdAt: new Date().toISOString()
        };
      } else if (event === 'delivery_assigned') {
        notification = {
          id: `delivery-assigned-${notificationData.orderId}`,
          title: '🚚 New Delivery Assignment',
          message: `Order #${orderReference(notificationData.orderId)} assigned for delivery. Customer: ${notificationData.customerName || 'N/A'}`,
          type: 'delivery_assigned',
          relatedId: notificationData.orderId,
          read: false,
          createdAt: new Date().toISOString()
        };
      } else {
        // Generic notification
        notification = {
          id: notif.key,
          title: notificationData.title || 'Notification',
          message: notificationData.message || '',
          type: event,
          relatedId: notificationData.relatedId || notificationData.orderId,
          read: false,
          createdAt: new Date(notif.timestamp).toISOString()
        };
      }

      const notifDedupeKey = String(notification.relatedId || notification.id || notif.key);
      const now = Date.now();
      const lastAlertTime = seenNotificationKeys.current.get(notifDedupeKey);

      // Add notification to state
      let isNew = false;
      setNotifications((prev) => {
        // Check if notification already exists
        const exists = prev.some(n => n.id === notification.id);
        if (exists) return prev;
        isNew = true;
        return [notification, ...prev];
      });

      if (isNew) {
        setUnreadCount((prev) => prev + 1);
      }

      // If this exact notification was already processed in the last 2 minutes, skip duplicate sound & toast!
      if (lastAlertTime && (now - lastAlertTime < 120000)) {
        return;
      }
      seenNotificationKeys.current.set(notifDedupeKey, now);

      // Check if user is on admin dashboard (where AdminRealtimeListener owns order ringing and toast)
      const isOnAdminPage = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');

      // If user is on admin page and this is an order alert, AdminRealtimeListener handles ringing, modal, and toast
      const isOrderEvent = notification.type === 'order_created' || notification.type === 'new_order' || notification.type === 'NEW_ORDER' || event === 'new_order';
      if (isOnAdminPage && isOrderEvent) {
        return;
      }

      // Show browser notification if permission granted (with dedupe tag to collapse duplicates)
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(notification.title, {
          body: notification.message,
          icon: '/logo.png',
          tag: `order-${notifDedupeKey}`
        });
      }

      // Handle notifications for all user types
      if (notification.relatedId) {
        const orderId = String(notification.relatedId);

        // Play notification sound for admin on new order notifications (only if not on admin dashboard)
        if ((userRole === 'admin') && !isOnAdminPage && (notification.type === 'order_created' || notification.type === 'new_order' || notification.type === 'delivery_assigned')) {
          playNotificationSound(orderId);
        }

        // Handle different notification types for all user roles
        if (notification.type === 'order_created' || notification.type === 'new_order' || notification.type === 'NEW_ORDER') {
          if (userRole === 'customer') {
            toast.success(notification.title || '🎉 Order Placed Successfully!', {
              id: `customer-order-${orderId}`,
              description: notification.message || 'We have received your order and started preparing!',
              duration: 7000,
            });
            try {
              const audio = new Audio('/notification-ring.wav');
              audio.volume = 0.5;
              audio.play().catch(() => {});
            } catch (e) {}
          } else if ((userRole === 'admin') && !isOnAdminPage) {
            toast.success(notification.title || '🔔 New Order Received!', {
              id: `admin-order-${orderId}`,
              description: notification.message || 'A new order has been placed on Tommalu.',
              duration: 8000,
            });
          }

          QueryClient.invalidateQueries({ queryKey: queryKeys.payouts.earnings() });

          // Customer queries
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.my() });
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(orderId) });
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.public(orderId) });

          // Admin queries
          QueryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics.dashboard() });
          QueryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics.orders() });
          QueryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics.revenue() });

          // General orders queries
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
          QueryClient.invalidateQueries({ queryKey: ['homemadeFoodOrders'] });
          QueryClient.invalidateQueries({ queryKey: ['adminHomemadeFoodOrders'] });
        } else if (notification.type === 'delivery_assigned' && userRole === 'admin') {
          // Admin delivery assignment notifications
          QueryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics.dashboard() });
          QueryClient.invalidateQueries({ queryKey: queryKeys.admin.analytics.orders() });
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
        } else if (notification.type === 'order_status_updated') {
          // Real-time toast on customer screen
          toast.success(notification.title || 'Order Confirmed! 🎉', {
            description: notification.message || 'Your order status has been updated.',
            duration: 6000,
          });

          if (userRole === 'customer') {
            QueryClient.invalidateQueries({ queryKey: ['reviews', 'prompt'] });
          }
          // Order status update notifications for all users
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.my() });
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.detail(orderId) });
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.public(orderId) });
          QueryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
          QueryClient.invalidateQueries({ queryKey: ['orders'] });
          QueryClient.invalidateQueries({ queryKey: ['homemade-food'] });

          // Stop notification sound for admin on any status update
          if (userRole === 'admin') {
            stopNotificationSound(orderId);
          }

          // Update earnings/payouts if order status affects them
          const finalStatuses = ['Confirmed', 'Rejected', 'Cancelled', 'Delivered'];
          if (finalStatuses.includes(notificationData.status)) {
            QueryClient.invalidateQueries({ queryKey: queryKeys.payouts.earnings() });
            QueryClient.invalidateQueries({ queryKey: queryKeys.payouts.admin() });
          }
        }
      }
    });
  }, [QueryClient, playNotificationSound, stopNotificationSound]);

  useEffect(() => {
    if (!isAuthenticated || !user || typeof window === 'undefined' || !db) {
      // Disconnect if not authenticated or on server
      if (userNotificationRef.current) {
        off(userNotificationRef.current);
        userNotificationRef.current = null;
      }
      if (roleNotificationRef.current) {
        off(roleNotificationRef.current);
        roleNotificationRef.current = null;
      }
      setIsConnected(false);
      return;
    }

    const userId = user.id || user._id;
    const userRole = user.role;

    if (!userId) {
      return;
    }

    try {
      // Listen to user-specific notifications
      const userNotificationsPath = `notifications/${userId}`;
      userNotificationRef.current = query(
        ref(db, userNotificationsPath),
        orderByChild('timestamp'),
        limitToLast(50)
      );

      const userUnsubscribe = onValue(
        userNotificationRef.current,
        (snapshot) => {
          setIsConnected(true);
          processNotification(snapshot, userId, userRole);
        },
        (error) => {
          if (error.message.includes('permission_denied')) {
            // Silently ignore permission errors to prevent console spam
            setIsConnected(false);
          } else {
            console.error('Firebase user notification error:', error);
            setIsConnected(false);
          }
        }
      );

      // Listen to role-specific notifications
      const roleNotificationsPath = `notifications/role:${userRole}`;
      roleNotificationRef.current = query(
        ref(db, roleNotificationsPath),
        orderByChild('timestamp'),
        limitToLast(50)
      );

      const roleUnsubscribe = onValue(
        roleNotificationRef.current,
        (snapshot) => {
          setIsConnected(true);
          processNotification(snapshot, userId, userRole);
        },
        (error) => {
          if (error.message.includes('permission_denied')) {
            // Silently ignore permission errors
            setIsConnected(false);
          } else {
            console.error('Firebase role notification error:', error);
            setIsConnected(false);
          }
        }
      );

      // Request notification permission on mount
      if (userRole !== 'customer' && 'Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }

      // Set up user interaction listeners to enable audio playback
      const handleUserInteraction = () => {
        if (!hasUserInteracted.current) {
          hasUserInteracted.current = true;
          // Try to play any pending sounds
          playPendingSounds();
        }
      };

      // Listen for various user interactions
      const events = ['click', 'keydown', 'touchstart', 'mousedown'];
      events.forEach((event) => {
        document.addEventListener(event, handleUserInteraction, { once: true, passive: true });
      });

      // Cleanup on unmount or dependency change
      return () => {
        // Cleanup interaction listeners
        events.forEach((event) => {
          document.removeEventListener(event, handleUserInteraction);
        });

        // Unsubscribe from Firebase listeners
        if (userNotificationRef.current) {
          off(userNotificationRef.current);
          userNotificationRef.current = null;
        }
        if (roleNotificationRef.current) {
          off(roleNotificationRef.current);
          roleNotificationRef.current = null;
        }

        // Stop all playing sounds
        const audioRefs = activeAudioRefs.current;
        const pendingSoundsRef = pendingSounds.current;
        audioRefs.forEach((audio) => {
          audio.pause();
          audio.currentTime = 0;
        });
        audioRefs.clear();
        pendingSoundsRef.clear();
        setIsConnected(false);
      };
    } catch (error) {
      console.error('Error setting up Firebase listeners:', error);
      setIsConnected(false);
    }
  }, [isAuthenticated, user, processNotification, playPendingSounds]);

  const addNotification = (notification: Notification) => {
    setNotifications((prev) => [notification, ...prev]);
    setUnreadCount((prev) => prev + 1);
  };

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((notif) =>
        notif.id === id ? { ...notif, read: true } : notif
      )
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const markAllAsRead = () => {
    setNotifications((prev) =>
      prev.map((notif) => ({ ...notif, read: true }))
    );
    setUnreadCount(0);
  };

  const clearNotifications = () => {
    setNotifications([]);
    setUnreadCount(0);
  };

  return (
    <SocketContext.Provider
      value={{
        socket: null, // Kept for backward compatibility
        isConnected,
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllAsRead,
        clearNotifications,
        stopNotificationSound
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
