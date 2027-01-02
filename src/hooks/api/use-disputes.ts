import {useEffect} from 'react';
import {useSearchParams} from 'next/navigation';
import {notificationsApi} from '@/services/api/notifications.api';
import {useAuth} from '@/providers/auth-provider';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { disputesApi, type CreateDisputeData, type ResolveDisputeData } from '@/services/api/disputes.api';
import { disputeKeys } from '@/config/query.config';

// Customer: Get my disputes
export const useMyDisputes = (params?: {
  status?: string;
  type?: string;
  page?: number;
  limit?: number;
}) => {
  return useQuery({
    queryKey: [...disputeKeys.user(), params],
    queryFn: () => disputesApi.getMyDisputes(params),
  });
};

// Store Owner: Get store disputes
export const useStoreDisputes = (params?: {
  status?: string;
  type?: string;
  page?: number;
  limit?: number;
}) => {
  return useQuery({
    queryKey: [...disputeKeys.store(), params],
    queryFn: () => disputesApi.getStoreDisputes(params),
  });
};

// Get dispute by ID
export const useDisputeById = (id: string) => {
  const client=useQueryClient();
  const {user}=useAuth();
  const account=user?._id || user?.id;
  const notice=useSearchParams()?.get('notice');
  const result=useQuery({
    queryKey:[...disputeKeys.detail(id),account,notice],
    queryFn:()=>disputesApi.getDisputeById(id),
    enabled:!!account && /^[a-f0-9]{24}$/i.test(id),
    retry:false,
    staleTime:0,
  });
  const loaded=result.data?.data;
  useEffect(()=>{
    if(!notice || !/^[a-f0-9]{24}$/i.test(notice) || (loaded?._id||loaded?.id)!==id) return;
    void notificationsApi.markAsRead(notice).then(()=>client.invalidateQueries({queryKey:['notifications']})).catch(()=>{});
  },[client,notice,id,loaded?._id,loaded?.id]);
  return result;
};

// Create dispute mutation
export const useCreateDispute = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDisputeData) => disputesApi.createDispute(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: disputeKeys.user() });
      queryClient.invalidateQueries({ queryKey: disputeKeys.admin() });
    },
  });
};

// Admin: Get all disputes
export const useAllDisputes = (params?: {
  status?: string;
  priority?: string;
  type?: string;
  page?: number;
  limit?: number;
}) => {
  return useQuery({
    queryKey: [...disputeKeys.admin(), params],
    queryFn: () => disputesApi.getAllDisputes(params),
  });
};

// Admin: Resolve dispute mutation
export const useResolveDispute = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ResolveDisputeData }) =>
      disputesApi.resolveDispute(id, data),
    retry: false,
    onSettled: (_, _error, variables) => {
      queryClient.invalidateQueries({ queryKey: disputeKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: disputeKeys.admin() });
      queryClient.invalidateQueries({ queryKey: disputeKeys.user() });
      queryClient.invalidateQueries({ queryKey: disputeKeys.store() });
    },
  });
};

// Admin: Escalate dispute mutation
export const useEscalateDispute = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      disputesApi.escalateDispute(id, notes),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: disputeKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: disputeKeys.admin() });
    },
  });
};

// Admin: Close dispute mutation
export const useCloseDispute = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      disputesApi.closeDispute(id, notes),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: disputeKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: disputeKeys.admin() });
    },
  });
};



