import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reviewsApi, type AdminReviewFilters, type CreateReviewData, type UpdateReviewData, type StoreResponseData } from '@/services/api/reviews.api';
import { useAuth } from '@/providers/auth-provider';
import { reviewKeys, ordersKeys } from '@/config/query.config';

// Get store reviews
export const useStoreReviews = (storeId: string, params?: {
  status?: string;
  page?: number;
  limit?: number;
  sortBy?: 'newest' | 'oldest' | 'highest' | 'lowest' | 'helpful';
}) => {
  return useQuery({
    queryKey: [...reviewKeys.store(storeId), params],
    queryFn: () => reviewsApi.getStoreReviews(storeId, params),
    enabled: !!storeId,
  });
};

// Get user reviews
export const useMyReviews = (params?: {orderId?: string; reviewId?: string; page?: number; limit?: number}, enabled=true) => {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: [...reviewKeys.user(), user?._id || user?.id, params],
    queryFn: () => reviewsApi.getMyReviews(params),
    ...(!params?.orderId && { staleTime: 0, refetchOnWindowFocus: true }),
    enabled: enabled && isAuthenticated && !!user,
  });
};

// Create review mutation
export const useCreateReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateReviewData) => reviewsApi.createReview(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.all });
      // Invalidate orders to update review status
      queryClient.invalidateQueries({ queryKey: ordersKeys.my() });
      queryClient.invalidateQueries({ queryKey: ordersKeys.detail(variables.orderId) });
    },
  });
};

// Update review mutation
export const useUpdateReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateReviewData }) =>
      reviewsApi.updateReview(id, data),
    onSuccess: (response, variables) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
};

// Add store response mutation
export const useAddStoreResponse = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: StoreResponseData }) =>
      reviewsApi.addStoreResponse(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.detail(variables.id) });
    },
  });
};

// Mark helpful mutation
export const useMarkHelpful = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => reviewsApi.markHelpful(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.detail(id) });
    },
  });
};

// Report review mutation
export const useReportReview = () => {
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: 'spam' | 'fake' | 'inappropriate' | 'other' }) =>
      reviewsApi.reportReview(id, reason),
  });
};

// Admin: Get all reviews
export const useAllReviews = (params?: AdminReviewFilters) => {
  const { user } = useAuth();
  return useQuery({
    queryKey: [...reviewKeys.admin(), user?._id || user?.id, params],
    queryFn: () => reviewsApi.getAllReviews(params),
    enabled: user?.role === 'admin',
    staleTime: 0,
    refetchOnWindowFocus: true,
    gcTime: 0,
  });
};

export const useAdminReply = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, text, previousReplyAt }: { id: string; text: string; previousReplyAt?: string }) =>
      reviewsApi.replyAsAdmin(id, text, previousReplyAt),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: reviewKeys.admin() }),
        client.invalidateQueries({ queryKey: reviewKeys.user() }),
      ]);
    },
  });
};

// Admin: Moderate review mutation
export const useModerateReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: {
      id: string;
      data: { status: 'active' | 'reported' | 'hidden' | 'deleted'; moderationNotes?: string };
    }) => reviewsApi.moderateReview(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: reviewKeys.admin() });
    },
  });
};



