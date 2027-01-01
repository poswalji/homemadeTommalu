'use client';

import { Payroll } from '@/components/rider-payroll';
import { useState, useMemo, useEffect } from 'react';
import { ArrangeRoute, mealRoutes, RouteFilter } from '@/components/MealRoutes';
import apiClient, { handleApiError } from '@/lib/axios';

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  Bike,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Search,
  MapPin,
  Phone,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
  Navigation,
  Sun,
  Moon,
  X,
  Plus,
  Copy,
  CalendarDays,
} from 'lucide-react';
import { toast } from 'sonner';
import { format, addDays } from 'date-fns';
import {
  dispatchApi,
  UnifiedDeliveryItem,
  AreaClusterItem,
  RiderPerformanceItem,
} from '@/services/api/dispatch.api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
interface DeliveryBoy {
  joiningDate?: string;
  monthlySalary?: number;
  employmentStatus?: string;
  shift?: string;
  _id: string;
  name: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
}

function staffData(form: HTMLFormElement) {
  const values = new FormData(form);
  const salary = values.get('salary');
  return {
    joiningDate: values.get('joiningDate') || null,
    monthlySalary: salary ? Number(salary) : null,
    shift: values.get('shift') || null,
    employmentStatus: values.get('employmentStatus'),
  };
}

const button =
  'inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-50 focus-visible:outline-orange-700';
const primary = button + ' bg-orange-700 text-white hover:bg-orange-800';
const outline = button + ' border border-stone-200 bg-white hover:bg-stone-50';
const field =
  'h-11 w-full min-w-0 rounded-xl bg-white border border-stone-200 px-3 text-base font-medium focus:outline-orange-700';
const panel =
  'min-w-0 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4 space-y-2 [overflow-wrap:anywhere]';
const grid = 'grid gap-3 lg:grid-cols-2 2xl:grid-cols-3';
const modal =
  'w-[calc(100%-1rem)] rounded-2xl p-4 max-h-[92dvh] bg-white gap-3 [overflow-wrap:anywhere] [&>*]:min-w-0';
const todayIST = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
const readable = (value?: string) => (value || '').replace(/_/g, ' ').toLowerCase();
const address = (d: UnifiedDeliveryItem) =>
  [d.deliveryAddress?.street, d.deliveryAddress?.landmark, d.deliveryAddress?.city, d.deliveryAddress?.pincode]
    .filter(Boolean)
    .join(', ');
function payment(d: UnifiedDeliveryItem) {
  if (d.deliveryType === 'tiffin') return 'Tiffin plan';
  const method = ['cash_on_delivery', 'cod'].includes(d.paymentMethod?.toLowerCase()) ? 'COD' : d.paymentMethod;
  return [method, readable(d.paymentStatus)].filter(Boolean).join(' · ') || 'Payment unknown';
}
function statusBadge(status: string) {
  const code = status?.toLowerCase();
  const color =
    code === 'delivered'
      ? 'bg-emerald-50 text-emerald-800'
      : ['failed', 'cancelled', 'rejected', 'payment_failed'].includes(code)
        ? 'bg-rose-50 text-rose-800'
        : ['picked_up', 'out_for_delivery', 'outfordelivery'].includes(code)
          ? 'bg-blue-50 text-blue-800'
          : 'bg-amber-50 text-amber-900';
  return (
    <span className={'rounded-lg px-2 py-1 text-xs font-bold capitalize ' + color}>
      {code === 'outfordelivery' ? 'Out for delivery' : readable(code)}
    </span>
  );
}
function call(phone?: string | null) {
  return (
    phone && (
      <a
        href={'tel:' + phone}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-800 min-h-10"
      >
        <Phone size={15} />
        {phone}
      </a>
    )
  );
}
function retry(action: () => void) {
  return (
    <div role="alert" className={panel}>
      Couldn’t load this list.{' '}
      <button className={outline} onClick={action}>
        Retry
      </button>
    </div>
  );
}
function segments(value: string, change: (next: string) => void, options: string[][]) {
  return (
    <div className="flex rounded-xl bg-stone-200/80 p-1">
      {options.map(([k, label]) => (
        <button
          key={k}
          aria-pressed={k === value}
          className="min-h-11 min-w-0 flex-1 rounded-lg px-1 text-xs font-bold text-stone-600 aria-pressed:bg-white aria-pressed:text-orange-800 aria-pressed:shadow-sm sm:text-sm"
          onClick={() => change(k)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
export default function DeliveryManagementPage() {
  const queryClient = useQueryClient();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [toggling, setToggling] = useState('');
  const [stopRevision, setStopRevision] = useState(0);
  const [routeSource, setRouteSource] = useState<UnifiedDeliveryItem[]>([]);
  const [stopDraft, setStopDraft] = useState<string[]>([]);
  const invalidateDispatch = () => queryClient.invalidateQueries({ queryKey: ['admin-unified-dispatch'] });

  // -------------------------------------------------------------
  // 1. FILTER & SEARCH STATES
  // -------------------------------------------------------------
  const [selectedTab, setSelectedTab] = useState('area_dispatch');
  const [selectedDate, setSelectedDate] = useState(() => todayIST());
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState('all');
  const [slotFilter, setSlotFilter] = useState('all');
  const [assignedFilter, setAssignedFilter] = useState('all');
  const [riderFilter, setRiderFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // -------------------------------------------------------------
  // 2. SELECTION STATE (BULK OPERATIONS)
  // -------------------------------------------------------------
  const [selectedDeliveryIds, setSelectedDeliveryIds] = useState<string[]>([]);
  const [isBulkAssignModalOpen, setIsBulkAssignModalOpen] = useState(false);
  const [selectedRiderForBulk, setSelectedRiderForBulk] = useState('');
  const [orderedDeliveries, setOrderedDeliveries] = useState<UnifiedDeliveryItem[]>([]);
  const [reassignWarningData, setReassignWarningData] = useState<{
    count: number;
    riderName: string;
  } | null>(null);

  // -------------------------------------------------------------
  // 3. DIALOG & FORM STATES
  // -------------------------------------------------------------
  // Delivery Boy Modals
  const [isAddBoyModalOpen, setIsAddBoyModalOpen] = useState(false);
  const [isEditBoyModalOpen, setIsEditBoyModalOpen] = useState(false);
  const [editingBoy, setEditingBoy] = useState<DeliveryBoy | null>(null);
  const [boyFormName, setBoyFormName] = useState('');
  const [boyFormPhone, setBoyFormPhone] = useState('');
  const [boyFormPassword, setBoyFormPassword] = useState('');
  const [isBoySubmitting, setIsBoySubmitting] = useState(false);

  // Area Management Modals
  const [isAddAreaModalOpen, setIsAddAreaModalOpen] = useState(false);
  const [isEditAreaModalOpen, setIsEditAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<AreaClusterItem | null>(null);
  const [areaFormName, setAreaFormName] = useState('');
  const [areaFormDisplayName, setAreaFormDisplayName] = useState('');
  const [areaFormLocations, setAreaFormLocations] = useState('');
  const [areaFormPincodes, setAreaFormPincodes] = useState('');
  const [areaFormDescription, setAreaFormDescription] = useState('');
  const [isAreaSubmitting, setIsAreaSubmitting] = useState(false);

  // Single Delivery Detail / Quick Action Modal
  const [viewingDelivery, setViewingDelivery] = useState<UnifiedDeliveryItem | null>(null);
  const [isChangeAreaModalOpen, setIsChangeAreaModalOpen] = useState(false);
  const [targetDeliveryForArea, setTargetDeliveryForArea] = useState<UnifiedDeliveryItem | null>(null);
  const [newAreaValue, setNewAreaValue] = useState('');

  // -------------------------------------------------------------
  // 4. REACT-QUERY API DATA FETCHING
  // -------------------------------------------------------------
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [savingArea, setSavingArea] = useState('');
  const eligible = (item: UnifiedDeliveryItem) =>
    ![
      'delivered',
      'rejected',
      'cancelled',
      'skipped',
      'payment_failed',
      'refund_initiated',
      'refund_completed',
    ].includes((item.status || '').toLowerCase());
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);
  useEffect(() => {
    setPage(1);
    setRouteName('');
  }, [selectedDate, areaFilter, slotFilter, assignedFilter, riderFilter, statusFilter, search, selectedTab]);
  useEffect(() => {
    setSelectedDeliveryIds([]);
  }, [selectedDate, areaFilter, slotFilter, assignedFilter, riderFilter, statusFilter, search, selectedTab, page]);

  // Unified Dispatch Query
  const {
    data: dispatchResponse,
    isError: dispatchError,
    isLoading: isDispatchLoading,
    isFetching: isDispatchFetching,
    refetch: refetchDispatch,
  } = useQuery({
    queryKey: [
      'admin-unified-dispatch',
      selectedDate,
      areaFilter,
      slotFilter,
      assignedFilter,
      riderFilter,
      statusFilter,
      search,
      page,
      selectedTab,
    ],
    queryFn: () =>
      dispatchApi.getUnifiedDispatch({
        date: selectedDate,
        area: areaFilter,
        slot: slotFilter,
        assigned: assignedFilter,
        riderId: riderFilter,
        status: statusFilter,
        search,
        page,
        type: selectedTab === 'daily_orders' ? 'daily' : selectedTab === 'tiffin_deliveries' ? 'tiffin' : 'all',
        limit: 200,
      }),
    enabled: !!selectedDate,
    refetchInterval: 30000, // Refresh every 30s for live delivery updates
  });

  // Registered Delivery Boys Query
  const {
    data: deliveryBoysResponse,
    isError: boysError,
    isLoading: isBoysLoading,
    refetch: refetchBoys,
  } = useQuery({
    queryKey: ['admin-delivery-boys'],
    queryFn: async () => {
      const res = await apiClient.get('/delivery-boys');
      return res.data;
    },
  });

  // Area Clusters Query
  const {
    data: areasResponse,
    isError: areasError,
    isLoading: isAreasLoading,
    refetch: refetchAreas,
  } = useQuery({
    queryKey: ['admin-area-clusters', selectedDate],
    queryFn: () => dispatchApi.getAreas(selectedDate),
  });

  // Rider Performance Query
  const {
    data: performanceResponse,
    isError: performanceError,
    isLoading: isPerformanceLoading,
    refetch: refetchPerformance,
  } = useQuery({
    queryKey: ['admin-rider-performance', selectedDate],
    queryFn: () => dispatchApi.getRiderPerformance(selectedDate),
    enabled: selectedTab === 'riders' && !!selectedDate,
  });

  // -------------------------------------------------------------
  // 5. EXTRACT & MEMOIZE DATA
  // -------------------------------------------------------------
  const rawDeliveries: UnifiedDeliveryItem[] = useMemo(() => {
    const list = [...(dispatchResponse?.data || [])];
    return list.sort((a, b) => {
      const seqA = a.deliverySequence || 0;
      const seqB = b.deliverySequence || 0;
      if (seqA > 0 && seqB > 0) return seqA - seqB;
      if (seqA > 0) return -1;
      if (seqB > 0) return 1;
      return 0;
    });
  }, [dispatchResponse]);

  useEffect(() => {
    const visible = new Set(rawDeliveries.filter(eligible).map((row) => row.id));
    setSelectedDeliveryIds((ids) =>
      ids.every((id) => visible.has(id)) ? ids : ids.filter((id) => visible.has(id)),
    );
  }, [rawDeliveries]);
  const stats = useMemo(() => {
    return (
      dispatchResponse?.statistics || {
        totalToday: 0,
        unassignedToday: 0,
        assignedToday: 0,
        outForDeliveryToday: 0,
        deliveredToday: 0,
        failedToday: 0,
        activeRidersCount: 0,
        dailyOrdersCount: 0,
        tiffinDeliveriesCount: 0,
      }
    );
  }, [dispatchResponse]);

  const deliveryBoys: DeliveryBoy[] = useMemo(() => {
    return deliveryBoysResponse?.data || [];
  }, [deliveryBoysResponse]);

  const activeRiders = useMemo(() => {
    return deliveryBoys.filter((b) => b.isActive !== false);
  }, [deliveryBoys]);

  const areaClusters: AreaClusterItem[] = useMemo(() => {
    return areasResponse?.data || [];
  }, [areasResponse]);

  const riderPerformance: RiderPerformanceItem[] = useMemo(() => {
    return performanceResponse?.data || [];
  }, [performanceResponse]);

  // Area-wise grouping for Area Dispatch Tab
  const [routeName, setRouteName] = useState('');
  const routes = mealRoutes(rawDeliveries);
  const currentRoute = routes.some(r=>r.name===routeName) ? routeName : '';
  const visibleRoutes = routes.filter(r=>!currentRoute || r.name===currentRoute);
  const visibleRows = selectedTab==='area_dispatch' ? visibleRoutes.flatMap(r=>r.rows) : rawDeliveries;
  const changeRoute = (name:string) => {
    setSelectedDeliveryIds([]);
    setRouteName(name);
  };

  // Selected delivery objects
  const selectedDeliveries = useMemo(() => {
    const idSet = new Set(selectedDeliveryIds);
    return rawDeliveries.filter((d) => idSet.has(d.id));
  }, [rawDeliveries, selectedDeliveryIds]);

  // Refresh all operations data
  const handleRefreshAll = () => {
    invalidateDispatch();
    refetchBoys();
    refetchAreas();
    queryClient.invalidateQueries({ queryKey: ['admin-rider-performance'] });
  };
  const generateTiffinsMutation = useMutation({
    mutationFn: (date: string) => dispatchApi.triggerTiffinGeneration(date),
    onSuccess: (data) => {
      toast.success(data.message || 'Tiffin deliveries generated!');
      invalidateDispatch();
      refetchAreas();
    },
    onError: (err) => {
      toast.error(handleApiError(err));
    },
  });

  // Bulk Assign Mutation with Stop Sequence
  const bulkAssignMutation = useMutation({
    mutationFn: ({
      boyId,
      items,
      confirmReassign,
    }: {
      boyId: string;
      items: UnifiedDeliveryItem[];
      confirmReassign?: boolean;
    }) =>
      dispatchApi.bulkAssign({
        deliveryBoyId: boyId,
        deliveries: items.map((d, index) => ({
          id: d.id,
          type: d.deliveryType,
          sourceModel: d.sourceModel,
          deliverySequence:
            d.deliverySequence !== undefined && d.deliverySequence > 0 ? d.deliverySequence : index + 1,
        })),
        confirmReassign,
      }),
    onSuccess: (data) => {
      if (data.requiresConfirmation) {
        setReassignWarningData({
          count: data.alreadyAssignedCount,
          riderName: data.targetRiderName,
        });
        return;
      }
      toast.success(data.message || 'Deliveries assigned with route sequence successfully!');
      setSelectedDeliveryIds([]);
      setIsBulkAssignModalOpen(false);
      setReassignWarningData(null);
      setSelectedRiderForBulk('');
      invalidateDispatch();
      refetchAreas();
      queryClient.invalidateQueries({ queryKey: ['admin-rider-performance'] });
    },
    onError: (err) => {
      toast.error(handleApiError(err));
    },
  });

  // Update Delivery Stop Sequence Mutation (Admin instant sequence edit)
  const updateSequenceMutation = useMutation({
    mutationFn: (
      sequences: Array<{ id: string; sourceModel: UnifiedDeliveryItem['sourceModel']; deliverySequence: number }>,
    ) => dispatchApi.updateDeliverySequence(sequences),
    onSuccess: (data) => {
      toast.success(data.message || 'Route stop sequence updated!');
      invalidateDispatch();
    },
    onError: (err) => {
      setStopRevision((n) => n + 1);
      toast.error(handleApiError(err));
    },
  });

  // Helper: Open Bulk Assign Modal with initialized sequence
  const handleOpenBulkAssignModal = (itemsToAssign?: UnifiedDeliveryItem[]) => {
    const items = (itemsToAssign || selectedDeliveries).filter(eligible);
    if (items.length === 0) return;
    setSelectedRiderForBulk('');
    // Sort items by existing sequence if available
    const sorted = [...items].sort((a, b) => {
      const seqA = a.deliverySequence || 0;
      const seqB = b.deliverySequence || 0;
      if (seqA > 0 && seqB > 0) return seqA - seqB;
      if (seqA > 0) return -1;
      if (seqB > 0) return 1;
      return 0;
    });
    const indexed = sorted.map((item) => ({
      ...item,
      deliverySequence: item.deliverySequence || 0,
    }));
    const used = new Set<number>();
    let next = 1;
    indexed.forEach((d) => {
      if (d.deliverySequence > 0 && !used.has(d.deliverySequence)) used.add(d.deliverySequence);
      else d.deliverySequence = 0;
    });
    for (const item of indexed) {
      if (!item.deliverySequence) {
        while (used.has(next)) next++;
        item.deliverySequence = next;
        used.add(next++);
      }
    }
    indexed.sort((a, b) => a.deliverySequence - b.deliverySequence);
    setStopDraft(indexed.map((d) => String(d.deliverySequence)));
    setRouteSource(items);
    setOrderedDeliveries(indexed);
    setReassignWarningData(null);
    setIsBulkAssignModalOpen(true);
  };

  // Helper: Move stop up or down in sequence
  const handleMoveDelivery = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= orderedDeliveries.length) return;
    const newArr = [...orderedDeliveries];
    const [moved] = newArr.splice(index, 1);
    newArr.splice(targetIndex, 0, moved);
    const reindexed = newArr.map((item, idx) => ({
      ...item,
      deliverySequence: idx + 1,
    }));
    setOrderedDeliveries(reindexed);
    setStopDraft(reindexed.map((d) => String(d.deliverySequence)));
  };

  // Helper: Update specific stop number manually in bulk assign modal
  const handleDirectSequenceChange = (delivery: UnifiedDeliveryItem, newSeq: number) => {
    const currentSeq = delivery.deliverySequence || 0;
    if (newSeq === currentSeq) return;
    updateSequenceMutation.mutate([
      {
        id: delivery.id,
        sourceModel: delivery.sourceModel,
        deliverySequence: newSeq,
      },
    ]);
  };

  // Bulk Unassign Mutation
  const bulkUnassignMutation = useMutation({
    mutationFn: (items: UnifiedDeliveryItem[]) =>
      dispatchApi.bulkUnassign(items.map((d) => ({ id: d.id, type: d.deliveryType, sourceModel: d.sourceModel }))),
    onSuccess: (data) => {
      setViewingDelivery(null);
      toast.success(data.message || 'Deliveries unassigned!');
      setSelectedDeliveryIds([]);
      invalidateDispatch();
      refetchAreas();
    },
    onError: (err) => toast.error(handleApiError(err)),
  });

  // Assign Area Mutation
  const assignAreaMutation = useMutation({
    mutationFn: (payload: { id: string; sourceModel: string; area: string }) => dispatchApi.assignArea(payload),
    onSuccess: () => {
      toast.success('Area assigned successfully!');
      setIsChangeAreaModalOpen(false);
      setTargetDeliveryForArea(null);
      invalidateDispatch();
      refetchAreas();
    },
    onError: (err) => toast.error(handleApiError(err)),
  });

  // -------------------------------------------------------------
  // 7. SELECTION HANDLERS
  // -------------------------------------------------------------
  const toggleSelectDelivery = (id: string) => {
    setSelectedDeliveryIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const handleSelectAllInView = (items: UnifiedDeliveryItem[]) => {
    const itemIds = items.filter(eligible).map((i) => i.id);
    const allSelected = itemIds.every((id) => selectedDeliveryIds.includes(id));
    if (allSelected) {
      setSelectedDeliveryIds((prev) => prev.filter((id) => !itemIds.includes(id)));
    } else {
      setSelectedDeliveryIds((prev) => Array.from(new Set([...prev, ...itemIds])));
    }
  };

  const handleAddBoySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsBoySubmitting(true);
    try {
      await apiClient.post('/delivery-boys', {
        ...staffData(e.currentTarget),
        name: boyFormName.trim(),
        phone: boyFormPhone.trim(),
        password: boyFormPassword.trim(),
      });
      toast.success('Delivery boy added successfully!');
      setIsAddBoyModalOpen(false);
      setBoyFormName('');
      setBoyFormPhone('');
      setBoyFormPassword('');
      refetchBoys();
      queryClient.invalidateQueries({ queryKey: ['admin-rider-performance'] });
    } catch (err) {
      toast.error(handleApiError(err));
    } finally {
      setIsBoySubmitting(false);
    }
  };

  const handleEditBoySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingBoy) return;
    setIsBoySubmitting(true);
    try {
      const payload = {
        ...staffData(e.currentTarget),
        password: boyFormPassword.trim() || undefined,
        name: boyFormName.trim(),
        phone: boyFormPhone.trim(),
      };
      await apiClient.put(`/delivery-boys/${editingBoy._id}`, payload);
      invalidateDispatch();
      toast.success('Delivery boy updated successfully!');
      setIsEditBoyModalOpen(false);
      setBoyFormPassword('');
      setEditingBoy(null);
      refetchBoys();
      queryClient.invalidateQueries({ queryKey: ['admin-rider-performance'] });
    } catch (err) {
      toast.error(handleApiError(err));
    } finally {
      setIsBoySubmitting(false);
    }
  };

  const handleToggleBoyStatus = async (boy: DeliveryBoy) => {
    if (toggling || (boy.isActive !== false && !confirm('Deactivate ' + boy.name + '?'))) return;
    setToggling(boy._id);
    try {
      if (boy.isActive !== false) {
        await apiClient.delete(`/delivery-boys/${boy._id}`);
        toast.success(`${boy.name} deactivated`);
      } else {
        await apiClient.put(`/delivery-boys/${boy._id}`, { isActive: true });
        toast.success(`${boy.name} activated`);
      }
      refetchBoys();
      queryClient.invalidateQueries({ queryKey: ['admin-rider-performance'] });
      invalidateDispatch();
    } catch (err) {
      toast.error(handleApiError(err));
    } finally {
      setToggling('');
    }
  };
  // 9. AREA CLUSTER CRUD HANDLERS
  // -------------------------------------------------------------
  const handleAddAreaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAreaSubmitting(true);
    try {
      await dispatchApi.createArea({
        name: areaFormName.trim(),
        displayName: areaFormDisplayName.trim() || areaFormName.trim(),
        deliveryLocations: areaFormLocations
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        pincodes: areaFormPincodes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: areaFormDescription.trim(),
        isActive: true,
      });
      toast.success('Area cluster created!');
      setIsAddAreaModalOpen(false);
      setAreaFormName('');
      setAreaFormDisplayName('');
      setAreaFormLocations('');
      setAreaFormPincodes('');
      setAreaFormDescription('');
      refetchAreas();
    } catch (err) {
      toast.error(handleApiError(err));
    } finally {
      setIsAreaSubmitting(false);
    }
  };

  const handleEditAreaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingArea) return;
    setIsAreaSubmitting(true);
    try {
      await dispatchApi.updateArea(editingArea._id, {
        name: areaFormName.trim(),
        displayName: areaFormDisplayName.trim() || areaFormName.trim(),
        deliveryLocations: areaFormLocations
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        pincodes: areaFormPincodes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: areaFormDescription.trim(),
      });
      toast.success('Area cluster updated!');
      setIsEditAreaModalOpen(false);
      setEditingArea(null);
      refetchAreas();
    } catch (err) {
      toast.error(handleApiError(err));
    } finally {
      setIsAreaSubmitting(false);
    }
  };

  const handleDeleteArea = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete area "${name}"?`)) return;
    try {
      await dispatchApi.deleteArea(id);
      toast.success(`Area "${name}" deleted`);
      refetchAreas();
    } catch (err) {
      toast.error(handleApiError(err));
    }
  };
  const dispatch = !['riders', 'clusters'].includes(selectedTab);
  const date = new Date(selectedDate + 'T12:00:00');
  const titleDate = format(date, 'EEE, d MMM yyyy');
  const filterCount = [areaFilter, assignedFilter, statusFilter, riderFilter].filter((x) => x !== 'all').length;
  const reset = () => {
    setRouteName('');
    setSearchQuery('');
    setSearch('');
    setSlotFilter('all');
    setAssignedFilter('all');
    setAreaFilter('all');
    setRiderFilter('all');
    setStatusFilter('all');
    setPage(1);
  };
  const pages = dispatchResponse?.pagination?.pages || 1;
  const total = dispatchResponse?.pagination?.total ?? rawDeliveries.length;
  const stale = dispatchError || searchQuery.trim() !== search;
  const blocked =
    stale || bulkAssignMutation.isPending || bulkUnassignMutation.isPending || updateSequenceMutation.isPending;
  const unassign = (rows: UnifiedDeliveryItem[]) => {
    const assigned = rows.filter((d) => eligible(d) && d.assignedTo);
    if (
      assigned.length &&
      confirm('Remove the rider from ' + assigned.length + ' selected deliveries on ' + titleDate + '?')
    )
      bulkUnassignMutation.mutate(assigned);
  };
  const openBoy = (boy?: DeliveryBoy) => {
    setEditingBoy(boy || null);
    setBoyFormName(boy?.name || '');
    setBoyFormPhone(boy?.phone || '');
    setBoyFormPassword('');
    if (boy) setIsEditBoyModalOpen(true);
    else setIsAddBoyModalOpen(true);
  };
  const openArea = (area?: AreaClusterItem) => {
    setEditingArea(area || null);
    setAreaFormName(area?.name || '');
    setAreaFormDisplayName(area?.displayName || '');
    setAreaFormLocations((area?.deliveryLocations || []).join(', '));
    setAreaFormPincodes((area?.pincodes || []).join(', '));
    setAreaFormDescription(area?.description || '');
    if (area) setIsEditAreaModalOpen(true);
    else setIsAddAreaModalOpen(true);
  };
  const showArea = (area: string) => {
    reset();
    setAreaFilter(area);
    setSelectedTab('area_dispatch');
  };
  const openAreaChange = (d: UnifiedDeliveryItem) => {
    setTargetDeliveryForArea(d);
    setNewAreaValue(d.area === 'Area Not Assigned' ? '' : d.area || '');
    setIsChangeAreaModalOpen(true);
  };
  const select = (title: string, value: string, set: (val: string) => void, options: string[][]) => (
    <label className="block min-w-0 text-xs font-semibold text-stone-600">
      {title}
      <select
        aria-label={title}
        disabled={title === 'Delivery rider' && bulkAssignMutation.isPending}
        className={field + ' mt-1 text-sm text-stone-900'}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {options.map(([k, n]) => (
          <option key={k} value={k}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
  const choose = (rows: UnifiedDeliveryItem[]) => {
    const active = rows.filter(eligible);
    if (!active.length) return null;
    return (
      <button
        disabled={blocked}
        className={button + ' text-orange-800'}
        onClick={() => handleSelectAllInView(rows)}
      >
        {active.every((d) => selectedDeliveryIds.includes(d.id)) ? 'Deselect' : 'Select'}{' '}
        {pages > 1 ? 'page' : 'all'}
      </button>
    );
  };
  const deliveryCards = (rows: UnifiedDeliveryItem[]) => (
    <div className={grid}>
      {rows.map((d) => {
        const checked = selectedDeliveryIds.includes(d.id);
        const active = eligible(d);
        const location = d.deliveryAddress?.locationLink;
        return (
          <article key={d.id} className={panel + (checked ? ' border-orange-500 ring-1 ring-orange-500' : '')}>
            <div className="flex items-center justify-between gap-1.5 text-xs font-semibold">
              <label className="flex min-h-10 min-w-0 items-center gap-2">
                {active && (
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-orange-700"
                    aria-label={'Select ' + d.orderNumber}
                    disabled={blocked}
                    checked={checked}
                    onChange={() => toggleSelectDelivery(d.id)}
                  />
                )}
                <span className="min-w-0">
                  <span className="block text-stone-500">{d.orderNumber}</span>
                  <span className="flex flex-wrap items-center gap-1 capitalize">
                    {d.deliveryType === 'daily' ? 'Thali' : 'Tiffin'} ·{' '}
                    {d.timeSlot === 'lunch' ? (
                      <Sun size={14} className="text-orange-700" />
                    ) : d.timeSlot === 'dinner' ? (
                      <Moon size={14} className="text-indigo-700" />
                    ) : null}
                    {d.timeSlot}
                  </span>
                </span>
              </label>
              {statusBadge(d.status)}
            </div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-bold">{d.customerName}</h3>
                {call(d.customerPhone)}
              </div>
              <div className="max-w-[42%] text-right">
                {d.deliveryType === 'daily' && <strong>₹{d.amount}</strong>}
                <div className="text-xs font-semibold capitalize text-stone-600">{payment(d)}</div>
              </div>
            </div>
            <div className="rounded-xl bg-stone-50 px-3 pb-3 text-sm">
              <div className="flex items-center justify-between gap-1">
                <button
                  className="flex min-h-11 items-center gap-1 text-left font-bold text-orange-800"
                  disabled={!active || blocked}
                  onClick={() => openAreaChange(d)}
                  aria-label={'Change area for ' + d.orderNumber}
                >
                  <MapPin className="shrink-0" size={16} />
                  {d.area || 'Set area'}
                  {active && <ChevronDown size={14} />}
                </button>
                {location && /^https?:\/\//i.test(location) && (
                  <a
                    href={location}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 font-bold"
                  >
                    <Navigation size={14} />
                    Map
                  </a>
                )}
              </div>
              <p className="text-stone-700">{address(d) || 'Address unavailable'}</p>
            </div>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="flex min-w-0 items-center gap-1.5 font-bold">
                <Bike className="shrink-0" size={17} />
                {d.riderName || (d.assignedTo ? 'Assigned' : 'Unassigned')}
              </span>
              {selectedTab==='area_dispatch' ? null : active ? (
                <label className="flex shrink-0 whitespace-nowrap items-center gap-2 text-xs font-bold text-stone-600">
                  Stop
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={999}
                    aria-label={'Stop ' + d.orderNumber}
                    key={String(d.deliverySequence || 0) + '-' + stopRevision}
                    disabled={blocked}
                    className={'h-11 w-16 rounded-xl border border-stone-200 bg-white text-center text-base'}
                    placeholder="–"
                    defaultValue={d.deliverySequence || ''}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    onBlur={(e) => {
                      const input = e.currentTarget;
                      const next = Number(input.value);
                      if (input.validity.valid && Number.isInteger(next)) handleDirectSequenceChange(d, next);
                      else {
                        input.value = String(d.deliverySequence || '');
                        toast.error('Enter a stop from 0 to 999');
                      }
                    }}
                  />
                </label>
              ) : d.deliverySequence ? (
                <span>Stop {d.deliverySequence}</span>
              ) : null}
            </div>
            <div className="flex gap-2">
              <button className={outline + ' flex-1'} onClick={() => setViewingDelivery(d)}>
                Details
              </button>
              {active && (
                <button
                  disabled={blocked}
                  className={primary + ' flex-1'}
                  onClick={() => handleOpenBulkAssignModal([d])}
                >
                  {d.assignedTo ? 'Reassign' : 'Assign rider'}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
  const warning =
    isBulkAssignModalOpen &&
    routeSource.some(
      (prev) =>
        !rawDeliveries.some(
          (d) =>
            d.id === prev.id &&
            eligible(d) &&
            d.assignedTo === prev.assignedTo &&
            d.deliverySequence === prev.deliverySequence,
        ),
    );
  const invalidStops =
    stopDraft.some((v) => !Number.isInteger(+v) || +v < 1 || +v > 999) ||
    new Set(stopDraft.map(Number)).size !== stopDraft.length;
  const selectedAssigned = selectedDeliveries.filter((d) => d.assignedTo);
  const dataCount = (v: number) => (isDispatchLoading || dispatchError ? '–' : v);
  return (
    <div className="mx-auto max-w-7xl space-y-2 text-sm text-stone-900">
      <header className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-black tracking-tight">Deliveries</h1>
        <div className="flex gap-2">
          <button aria-label="Refresh deliveries" onClick={handleRefreshAll} className={outline}>
            <RefreshCw size={17} className={isDispatchFetching ? 'animate-spin' : ''} />
          </button>
          {dispatch ? (
            <button
              className={primary}
              aria-label="Generate tiffin deliveries"
              disabled={generateTiffinsMutation.isPending}
              onClick={() => {
                if (confirm('Generate tiffin deliveries for ' + titleDate + '?'))
                  generateTiffinsMutation.mutate(selectedDate);
              }}
            >
              <Plus size={16} />
              Tiffins
            </button>
          ) : selectedTab === 'riders' ? (
            <button className={primary} onClick={() => openBoy()}>
              <Plus size={16} />
              Rider
            </button>
          ) : (
            <button className={primary} onClick={() => openArea()}>
              <Plus size={16} />
              Area
            </button>
          )}
        </div>
      </header>
      {segments(dispatch ? 'all_deliveries' : selectedTab, (tab) => setSelectedTab(tab === 'all_deliveries' ? 'area_dispatch' : tab), [
        ['all_deliveries', 'Dispatch'],
        ['riders', 'Riders'],
        ['clusters', 'Areas'],
      ])}
      <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-white">
        <button
          className={button}
          aria-label="Previous day"
          onClick={() => setSelectedDate(format(addDays(date, -1), 'yyyy-MM-dd'))}
        >
          <ChevronLeft size={17} />
        </button>
        <label className="relative flex min-h-11 flex-1 items-center justify-center gap-2 text-sm font-bold focus-within:ring-2">
          <CalendarDays size={16} className="text-orange-700" />
          {selectedDate === todayIST() ? 'Today · ' + format(date, 'd MMM yy') : titleDate}
          <input
            aria-label="Delivery date"
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full"
          />
        </label>
        <button
          className={button}
          aria-label="Next day"
          onClick={() => setSelectedDate(format(addDays(date, 1), 'yyyy-MM-dd'))}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      {selectedDate !== todayIST() && (
        <button className={outline + ' w-full'} onClick={() => setSelectedDate(todayIST())}>
          Back to today
        </button>
      )}
      {dispatch && (
        <>
          <div className="rounded-2xl bg-[#24231f] text-white">
            <div className="grid grid-cols-3 gap-1 p-1.5">
              {(
                [
                  ['Total', stats.totalToday, 'all'],
                  ['Unassigned', stats.unassignedToday, 'unassigned'],
                  ['Delivered', stats.deliveredToday, 'delivered'],
                ] as const
              ).map(([label, n, k]) => (
                <button
                  key={k}
                  className="rounded-xl p-1.5 text-left hover:bg-white/10"
                  onClick={() => {
                    reset();
                    setSelectedTab('area_dispatch');
                    if (k === 'unassigned') setAssignedFilter(k);
                    if (k === 'delivered') setStatusFilter(k);
                  }}
                >
                  <span className="block text-xs font-semibold text-stone-200">{label}</span>
                  <b className={'text-2xl ' + (k === 'unassigned' ? 'text-orange-300' : '')}>{dataCount(n)}</b>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-white/15 px-3.5 py-2 text-xs text-stone-300">
              {[
                ['Assigned', stats.assignedToday],
                ['On road', stats.outForDeliveryToday],
                ['Riders', stats.activeRidersCount],
                ['Failed', stats.failedToday],
              ].map(([k, n]) => (
                <span key={k}>
                  {k} <b className="text-white">{dataCount(+n)}</b>
                </span>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-3 top-3.5 text-stone-500" size={17} />
              <input
                type="search"
                aria-label="Search deliveries"
                placeholder="Name, phone, order"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={field + ' pl-9'}
              />
            </div>
            <button
              className={outline + ' aria-expanded:border-orange-500'}
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              <SlidersHorizontal size={16} />
              Filters {filterCount || ''}
            </button>
          </div>
          {filtersOpen && (
            <div className={panel}>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {select('Area', areaFilter, setAreaFilter, [
                  ['all', 'All areas'],
                  ...areaClusters.map((a) => [a.displayName || a.name, a.displayName || a.name]),
                  ['Area Not Assigned', 'Area Not Assigned'],
                ])}
                {select('Assignment', assignedFilter, setAssignedFilter, [
                  ['all', 'Any'],
                  ['assigned', 'Assigned'],
                  ['unassigned', 'Unassigned'],
                ])}
                {select('Rider', riderFilter, setRiderFilter, [
                  ['all', 'All riders'],
                  ...deliveryBoys.map((b) => [b._id, b.name]),
                ])}
                {select('Status', statusFilter, setStatusFilter, [
                  ['all', 'All statuses'],
                  ['pending', 'Pending'],
                  ['assigned', 'Assigned'],
                  ['out_for_delivery', 'Out for delivery'],
                  ['delivered', 'Delivered'],
                  ['failed', 'Failed / cancelled'],
                ])}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            {[
              ['all', 'All meals'],
              ['lunch', 'Lunch'],
              ['dinner', 'Dinner'],
            ].map(([k, n]) => (
              <button
                key={k}
                aria-pressed={slotFilter === k}
                onClick={() => setSlotFilter(k)}
                className={
                  outline +
                  ' flex-1 px-1 text-xs aria-pressed:border-orange-300 aria-pressed:bg-orange-50 aria-pressed:text-orange-900'
                }
              >
                {k === 'lunch' ? <Sun size={15} /> : k === 'dinner' ? <Moon size={15} /> : null}
                {n}
              </button>
            ))}
          </div>
          {segments(selectedTab, setSelectedTab, [
            ['all_deliveries', 'All'],
            ['daily_orders', 'Orders'],
            ['tiffin_deliveries', 'Tiffins'],
            ['area_dispatch', 'Routes'],
          ])}
          {(filterCount > 0 || searchQuery || slotFilter !== 'all') && (
            <div className="flex items-center justify-between gap-1 rounded-xl bg-orange-50 px-3 text-xs font-bold capitalize text-orange-900">
              <span className="min-w-0 break-words">
                {[
                  areaFilter,
                  assignedFilter,
                  statusFilter,
                  slotFilter,
                  riderFilter === 'all' ? 'all' : deliveryBoys.find((b) => b._id === riderFilter)?.name || 'Rider',
                  searchQuery,
                ]
                  .filter((x) => x && x !== 'all')
                  .map(readable)
                  .join(' · ')}
              </span>
              <button className={button + ' shrink-0 px-1'} onClick={reset}>
                Clear all
              </button>
            </div>
          )}
          {dispatchError ? (
            retry(refetchDispatch)
          ) : isDispatchLoading || stale ? (
            <p role="status" className={panel}>
              Loading deliveries…
            </p>
          ) : (
            <>
              {selectedTab==='area_dispatch' && <RouteFilter names={routes.map(r=>r.name)} value={currentRoute} change={changeRoute}/>}
              <div className="flex min-h-11 items-center justify-between gap-1">
                <h2 className="font-bold">
                  {pages > 1 ? rawDeliveries.length + ' of ' : ''}
                  {currentRoute ? visibleRows.length : total} {(currentRoute ? visibleRows.length : total) === 1 ? 'delivery' : 'deliveries'}
                </h2>
                {selectedTab !== 'area_dispatch' && choose(visibleRows)}
              </div>
              {!rawDeliveries.length ? (
                <div className={panel + ' py-8 text-center text-stone-600'}>
                  No deliveries for this date and selection.
                </div>
              ) : selectedTab !== 'area_dispatch' ? (
                deliveryCards(rawDeliveries)
              ) : (
                visibleRoutes.map(({name, rows, stops}) => {
                  const open = stops.map(group=>group.filter(d=>eligible(d) && d.status!=='failed')).filter(group=>group.length);
                  const pending = open.flat();
                  const done = rows.filter(d=>!eligible(d) || d.status==='failed');
                  const editable = pages===1 && !search && [riderFilter,assignedFilter,statusFilter].every(f=>f==='all');
                  return <section key={name} className="space-y-3 rounded-2xl bg-stone-200/60 p-2">
                    <h2 className="break-words px-1 pt-1 text-base font-bold">{name} · {open.length} open stops</h2>
                    <p className="px-1 text-sm">
                      {pending.filter(d=>d.deliveryType==='tiffin').length} tiffin · {pending.filter(d=>d.deliveryType==='daily').length} thali orders · {pending.filter(d=>!d.assignedTo).length} unassigned
                    </p>
                    {pending.length>0 && <div className="flex items-center justify-between gap-1">
                      {choose(pending)}
                      <button className={primary} disabled={blocked} onClick={()=>handleOpenBulkAssignModal(pending)}>Assign rider</button>
                    </div>}
                    {editable ? <ArrangeRoute
                      key={selectedDate+JSON.stringify(pending.map(d=>[d.id,d.deliverySequence,d.stopNumber,d.deliveryAddress?.street]))}
                      stops={open} busy={blocked || isDispatchFetching}
                      save={groups=>updateSequenceMutation.mutateAsync(groups.flatMap((group,i)=>group.map(d=>({
                        id:d.id, sourceModel:d.sourceModel, deliverySequence:i+1
                      }))))}/> : pending.length>0 && <p className="text-xs">Show the full route to arrange stops.</p>}
                    {open.map(group=><div key={group[0].id} className="space-y-2">
                      <p className="px-1 text-xs font-bold text-orange-900">Stop {group[0].stopNumber} · {group.length} {group.length===1?'delivery':'deliveries'}</p>
                      {deliveryCards(group)}
                    </div>)}
                    {!!done.length && <details><summary className="cursor-pointer p-3 text-sm font-bold">
                      Completed &amp; issues · {done.length} ({done.filter(d=>d.status==='failed').length} failed)
                    </summary>{deliveryCards(done)}</details>}
                  </section>;
                })
              )}
              {(pages > 1 || page > 1) && (
                <div className="flex items-center justify-between">
                  <button className={outline} disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    Previous
                  </button>
                  {page} / {pages}
                  <button className={outline} disabled={page >= pages} onClick={() => setPage(page + 1)}>
                    Next
                  </button>
                </div>
              )}
              {!!selectedDeliveries.length && (
                <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-2 rounded-t-2xl border border-stone-200 bg-white p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-lg">
                  <button
                    className={button + ' px-1'}
                    aria-label="Clear selection"
                    onClick={() => setSelectedDeliveryIds([])}
                  >
                    <X size={17} />
                    {selectedDeliveries.length}
                  </button>
                  {!!selectedAssigned.length && (
                    <button disabled={blocked} className={outline} onClick={() => unassign(selectedAssigned)}>
                      Unassign
                    </button>
                  )}
                  <button
                    className={primary + ' flex-1'}
                    disabled={blocked}
                    onClick={() => handleOpenBulkAssignModal()}
                  >
                    Assign
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
      {selectedTab === 'riders' && (
        <>
          <div className="flex items-center justify-between gap-1">
            <h2 className="font-bold">
              {activeRiders.length} active · {deliveryBoys.length} total
            </h2>
            <button
              className={outline}
              onClick={async () => {
                const url = window.location.origin + '/delivery/login';
                try {
                  await navigator.clipboard.writeText(url);
                  toast.success('Rider link copied');
                } catch {
                  window.prompt('Copy rider link', url);
                }
              }}
            >
              <Copy size={15} />
              App link
            </button>
          </div>
          {performanceError && retry(refetchPerformance)}
          {boysError ? (
            retry(refetchBoys)
          ) : isBoysLoading ? (
            'Loading riders…'
          ) : !deliveryBoys.length ? (
            <div className={panel}>No riders registered.</div>
          ) : (
            <div className={grid}>
              {deliveryBoys.map((b) => {
                const perf = riderPerformance.find((r) => r.riderId === b._id)?.performance;
                return (
                  <article className={panel} key={b._id}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold">{b.name}</h3>
                        {call(b.phone)}
                      </div>
                      <span
                        className={
                          'rounded-lg px-2 py-1 text-xs font-bold ' +
                          (b.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-stone-100')
                        }
                      >
                        {b.employmentStatus || (b.isActive ? 'Active' : 'Inactive')}
                      </span>
                    </div>
                    <p className="text-sm text-stone-600">
                      {b.shift === 'Both' ? 'Lunch & dinner' : b.shift || 'Shift not set'} · {b.joiningDate
                        ? 'Joined ' + new Date(b.joiningDate+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})
                        : 'Joining date not set'}
                    </p>
                    {isPerformanceLoading ? (
                      'Loading performance…'
                    ) : perf ? (
                      <div className="space-y-2 rounded-xl bg-stone-50 p-3">
                        <div className="flex justify-between gap-1 font-bold">
                          <span>
                            {perf.delivered} / {perf.totalAssigned} delivered
                          </span>
                          <span>{perf.completionPercentage}%</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
                          <div
                            className="h-full bg-emerald-700"
                            style={{ width: Math.min(100, Math.max(0, perf.completionPercentage)) + '%' }}
                          />
                        </div>
                        <p className="text-xs">
                          {perf.pending} pending · {perf.outForDelivery} on road · {perf.failed} failed
                        </p>
                        <p className="text-xs font-semibold">
                          {Object.entries(perf.areaBreakdown || {})
                            .map(([a, n]) => a + ' (' + n + ')')
                            .join(' · ')}
                        </p>
                      </div>
                    ) : (
                      <p>No performance data for this date.</p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <Payroll rider={b} />
                      <button className={outline} onClick={() => openBoy(b)}>
                        Edit rider
                      </button>
                      <button
                        className={outline + (b.isActive ? ' text-red-700' : ' text-emerald-800')}
                        disabled={!!toggling}
                        onClick={() => handleToggleBoyStatus(b)}
                      >
                        {b.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
      {selectedTab === 'clusters' &&
        (areasError ? (
          retry(refetchAreas)
        ) : isAreasLoading ? (
          'Loading areas…'
        ) : !areaClusters.length ? (
          <div className={panel}>No delivery areas.</div>
        ) : (
          <div className={grid}>
            {areaClusters.map((area) => {
              const name = area.displayName || area.name;
              const summary = area.statistics;
              return (
                <article key={area._id} className={panel}>
                  <div className="flex justify-between gap-2">
                    <h2 className="text-lg font-bold">{name}</h2>
                    <span className="text-xs font-bold">{area.isActive ? 'Active' : 'Inactive'}</span>
                  </div>
                  {summary && (
                    <div className="space-y-1 rounded-xl bg-stone-50 p-3 text-xs">
                      <b>
                        {summary.totalDeliveries} deliveries · {summary.unassignedDeliveries} unassigned
                      </b>
                      <p>
                        {summary.assignedDeliveries} assigned · {summary.deliveredCount} delivered ·{' '}
                        {summary.assignedRidersCount} riders
                      </p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    {(['lunchRider', 'dinnerRider'] as const).map((slotKey) => (
                      <label key={slotKey} className="min-w-0 space-y-1 font-semibold">
                        {slotKey === 'lunchRider' ? 'Lunch rider' : 'Dinner rider'}
                        <select
                          aria-label={slotKey === 'lunchRider' ? 'Lunch rider' : 'Dinner rider'}
                          className={field + ' px-1 text-sm'}
                          disabled={!!savingArea || !area.isActive}
                          value={area[slotKey] || ''}
                          onChange={async (e) => {
                            const value = e.target.value || null;
                            setSavingArea(area._id);
                            try {
                              await dispatchApi.updateArea(area._id, { [slotKey]: value });
                              await refetchAreas();
                              toast.success('Default rider saved for new deliveries');
                            } catch {
                              toast.error('Could not save rider');
                            } finally {
                              setSavingArea('');
                            }
                          }}
                        >
                          <option value="">Manual</option>
                          {area[slotKey] && !activeRiders.some((r) => r._id === area[slotKey]) && (
                            <option disabled value={area[slotKey] || ''}>
                              Inactive rider
                            </option>
                          )}
                          {activeRiders.map((r) => (
                            <option key={r._id} value={r._id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-stone-600">Default riders apply to new deliveries only.</p>
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center justify-between font-bold">
                      Locations & pincodes
                      <ChevronDown size={16} />
                    </summary>
                    <p>{area.name}</p>
                    <p>{area.deliveryLocations?.join(', ')}</p>
                    <p>{area.pincodes?.join(', ')}</p>
                    <p>{area.description}</p>
                  </details>
                  <div className="flex flex-wrap gap-2">
                    <button className={primary + ' flex-1'} onClick={() => showArea(name)}>
                      Deliveries
                    </button>
                    <button className={outline} onClick={() => openArea(area)}>
                      Edit
                    </button>
                    <button className={outline + ' text-red-700'} onClick={() => handleDeleteArea(area._id, name)}>
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ))}
      <Dialog
        open={isBulkAssignModalOpen}
        onOpenChange={(open) => {
          if (!bulkAssignMutation.isPending) setIsBulkAssignModalOpen(open);
        }}
      >
        <DialogContent className={modal + ' flex flex-col overflow-y-auto [&>div]:shrink-0'}>
          <DialogHeader className="pr-6 text-left">
            <DialogTitle>Assign route</DialogTitle>
            <DialogDescription>
              {titleDate} · {orderedDeliveries.length} stops
            </DialogDescription>
          </DialogHeader>
          {boysError
            ? retry(refetchBoys)
            : select(
                'Delivery rider',
                selectedRiderForBulk,
                (val) => {
                  setSelectedRiderForBulk(val);
                  setReassignWarningData(null);
                },
                [
                  ['', isBoysLoading ? 'Loading…' : activeRiders.length ? 'Choose a rider' : 'No active riders'],
                  ...activeRiders.map((b) => [b._id, b.name + ' · ' + b.phone?.slice(-4)]),
                ],
              )}
          {(warning || stale || invalidStops || reassignWarningData) && (
            <p role="alert" className="rounded-xl bg-amber-50 p-2 text-sm font-semibold text-amber-900">
              {warning || stale
                ? 'Deliveries changed. Close and select again.'
                : invalidStops
                  ? 'Use a different stop number from 1 to 999 for each delivery.'
                  : 'Reassign ' +
                    reassignWarningData?.count +
                    ' deliveries to ' +
                    reassignWarningData?.riderName +
                    '?'}
            </p>
          )}
          <div className="space-y-2">
            {orderedDeliveries.map((d, i) => (
              <div key={d.id} className="rounded-xl border border-stone-200 p-2.5">
                <div className="flex items-center gap-2">
                  <input
                    className={
                      'h-11 w-14 shrink-0 rounded-xl border border-stone-200 bg-white text-center text-base'
                    }
                    aria-label={'Route stop ' + d.orderNumber}
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="999"
                    value={stopDraft[i] ?? ''}
                    disabled={bulkAssignMutation.isPending}
                    onChange={(e) => setStopDraft(stopDraft.map((n, j) => (i === j ? e.target.value : n)))}
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <b>{d.customerName}</b>
                    <p className="text-xs capitalize">
                      {d.timeSlot} · {d.orderNumber}
                    </p>
                  </div>
                  {orderedDeliveries.length > 1 && (
                    <div className="flex">
                      {(['up', 'down'] as const).map((dir) => (
                        <button
                          key={dir}
                          aria-label={'Move ' + d.orderNumber + ' ' + dir}
                          className={button + ' w-11 px-0'}
                          disabled={
                            bulkAssignMutation.isPending ||
                            (dir === 'up' ? i === 0 : i === orderedDeliveries.length - 1)
                          }
                          onClick={() => handleMoveDelivery(i, dir)}
                        >
                          {dir === 'up' ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <p className="mt-2 text-xs text-stone-600">
                  {d.area} · {address(d)}
                </p>
                {d.assignedTo && (
                  <p className="mt-2 text-xs font-bold text-orange-800">
                    Currently with {d.riderName || 'a rider'}
                  </p>
                )}
              </div>
            ))}
          </div>
          <div className="sticky bottom-0 flex flex-wrap gap-2 bg-white py-1">
            <button
              className={outline}
              disabled={bulkAssignMutation.isPending}
              onClick={() => setIsBulkAssignModalOpen(false)}
            >
              Cancel
            </button>
            <button
              className={primary + ' flex-1'}
              disabled={
                boysError ||
                blocked ||
                warning ||
                invalidStops ||
                !activeRiders.some((b) => b._id === selectedRiderForBulk)
              }
              onClick={() => {
                const items = orderedDeliveries
                  .map((d, i) => ({ ...d, deliverySequence: Number(stopDraft[i]) }))
                  .sort((a, b) => a.deliverySequence - b.deliverySequence);
                bulkAssignMutation.mutate({
                  boyId: selectedRiderForBulk,
                  items,
                  confirmReassign: !!reassignWarningData,
                });
              }}
            >
              {bulkAssignMutation.isPending
                ? 'Assigning…'
                : reassignWarningData
                  ? 'Confirm reassignment'
                  : 'Assign route'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
      {viewingDelivery && (
        <Dialog open onOpenChange={() => setViewingDelivery(null)}>
          <DialogContent className={modal}>
            <DialogHeader className="pr-6 text-left">
              <DialogTitle>{viewingDelivery.orderNumber}</DialogTitle>
              <DialogDescription>
                {titleDate} · {viewingDelivery.displayType} · {viewingDelivery.timeSlot}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1 text-sm">
              <h3 className="font-bold">{viewingDelivery.customerName}</h3>
              {call(viewingDelivery.customerPhone)}
              <p>{address(viewingDelivery)}</p>
              <p>{viewingDelivery.area}</p>
            </div>
            <div className="space-y-2 rounded-xl bg-stone-50 p-3 text-sm">
              {viewingDelivery.items?.length ? (
                viewingDelivery.items.map((item, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span>
                      {item.quantity} × {item.name}
                    </span>
                    {item.price != null && <b>₹{item.price * item.quantity}</b>}
                  </div>
                ))
              ) : (
                <p>Quantity {viewingDelivery.quantity}</p>
              )}
              <p>{viewingDelivery.rotiPreference}</p>
              <p>{viewingDelivery.specialInstructions}</p>
              <p className="font-bold capitalize">
                {viewingDelivery.deliveryType === 'daily' && '₹' + viewingDelivery.amount + ' · '}
                {payment(viewingDelivery)}
              </p>
            </div>
            <div>
              {statusBadge(viewingDelivery.status)}
              <p className="mt-2 text-red-800">{viewingDelivery.failureReason}</p>
              <p className="font-bold">{viewingDelivery.riderName || 'Unassigned'}</p>
              {call(viewingDelivery.riderPhone)}
            </div>
            {viewingDelivery.assignedTo && eligible(viewingDelivery) && (
              <button
                className={outline + ' text-red-700'}
                disabled={
                  blocked ||
                  !rawDeliveries.some(
                    (d) =>
                      d.id === viewingDelivery.id && eligible(d) && d.assignedTo === viewingDelivery.assignedTo,
                  )
                }
                onClick={() => unassign([viewingDelivery])}
              >
                Unassign rider
              </button>
            )}
            <button className={primary} onClick={() => setViewingDelivery(null)}>
              Done
            </button>
          </DialogContent>
        </Dialog>
      )}
      <Dialog open={isChangeAreaModalOpen} onOpenChange={setIsChangeAreaModalOpen}>
        <DialogContent className={modal}>
          <DialogHeader className="pr-6 text-left">
            <DialogTitle>Change area</DialogTitle>
            <DialogDescription>
              {targetDeliveryForArea?.customerName} · {targetDeliveryForArea?.orderNumber}
            </DialogDescription>
          </DialogHeader>
          {select(
            'Delivery area',
            areaClusters.some((a) => (a.displayName || a.name) === newAreaValue) ? newAreaValue : '',
            setNewAreaValue,
            [
              ['', 'Choose an area'],
              ...areaClusters
                .filter((a) => a.isActive)
                .map((a) => [a.displayName || a.name, a.displayName || a.name]),
            ],
          )}
          <label className="text-sm font-semibold">
            Or enter area name
            <input
              className={field + ' mt-1'}
              value={newAreaValue}
              onChange={(e) => setNewAreaValue(e.target.value)}
            />
          </label>
          <button
            className={primary}
            disabled={
              !newAreaValue.trim() ||
              assignAreaMutation.isPending ||
              stale ||
              !rawDeliveries.some((d) => d.id === targetDeliveryForArea?.id && eligible(d))
            }
            onClick={() =>
              targetDeliveryForArea &&
              assignAreaMutation.mutate({
                id: targetDeliveryForArea.id,
                sourceModel: targetDeliveryForArea.sourceModel,
                area: newAreaValue.trim(),
              })
            }
          >
            Save area
          </button>
        </DialogContent>
      </Dialog>
      <Dialog
        open={isAddBoyModalOpen || isEditBoyModalOpen}
        onOpenChange={() => {
          if (!isBoySubmitting) {
            setIsAddBoyModalOpen(false);
            setIsEditBoyModalOpen(false);
            setBoyFormPassword('');
          }
        }}
      >
        <DialogContent className={modal}>
          <DialogHeader className="pr-6 text-left">
            <DialogTitle>{editingBoy ? 'Edit rider' : 'Add rider'}</DialogTitle>
            <DialogDescription>Profile and login details</DialogDescription>
          </DialogHeader>
          <form
            className="grid min-w-0 grid-cols-1 gap-3 text-sm font-semibold"
            onSubmit={editingBoy ? handleEditBoySubmit : handleAddBoySubmit}
          >
            <label>
              Name
              <input
                required
                className={field + ' mt-1'}
                value={boyFormName}
                onChange={(e) => setBoyFormName(e.target.value)}
              />
            </label>
            <label>
              Phone
              <input
                type="tel"
                required
                pattern="[0-9]{10}"
                maxLength={10}
                placeholder="10-digit mobile number"
                className={field + ' mt-1'}
                value={boyFormPhone}
                onChange={(e) => setBoyFormPhone(e.target.value)}
              />
            </label>
            <label className="min-w-0">Joining date
              <input name="joiningDate" type="date" className={field+' mt-1 block max-w-full'} defaultValue={editingBoy?.joiningDate || ''} />
            </label>
            <label>Monthly salary (₹)
              <input name="salary" type="number" inputMode="decimal" min="0" max="9999999999.99" step="0.01"
                placeholder="Not set" className={field+' mt-1'} defaultValue={editingBoy?.monthlySalary ?? ''} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>Shift
                <select name="shift" className={field+' mt-1'} defaultValue={editingBoy?.shift || ''}>
                  <option value="">Not set</option><option>Lunch</option><option>Dinner</option><option>Both</option>
                </select>
              </label>
              <label>Status
                <select name="employmentStatus" className={field+' mt-1'} defaultValue={editingBoy?.employmentStatus || (editingBoy?.isActive === false ? 'Inactive' : 'Active')}>
                  <option>Active</option><option>On leave</option><option>Inactive</option><option>Left</option>
                </select>
              </label>
            </div>
            <p className="text-xs font-normal text-stone-600">Only active riders can sign in and receive new deliveries. Reassign any pending stops separately.</p>
            <label>
              {editingBoy ? 'New password (optional)' : 'Password'}
              <input
                type="password"
                autoComplete="new-password"
                minLength={6}
                required={!editingBoy}
                className={field + ' mt-1'}
                value={boyFormPassword}
                onChange={(e) => setBoyFormPassword(e.target.value)}
              />
            </label>
            <button
              className={primary}
              disabled={isBoySubmitting || !boyFormName.trim() || (!editingBoy && !boyFormPassword.trim())}
            >
              Save rider
            </button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={isAddAreaModalOpen || isEditAreaModalOpen}
        onOpenChange={() => {
          if (!isAreaSubmitting) {
            setIsAddAreaModalOpen(false);
            setIsEditAreaModalOpen(false);
          }
        }}
      >
        <DialogContent className={modal}>
          <DialogHeader className="pr-6 text-left">
            <DialogTitle>{editingArea ? 'Edit area' : 'Add area'}</DialogTitle>
            <DialogDescription>Separate landmarks and pincodes with commas.</DialogDescription>
          </DialogHeader>
          <form
            className="grid min-w-0 gap-3 text-sm font-semibold"
            onSubmit={editingArea ? handleEditAreaSubmit : handleAddAreaSubmit}
          >
            {(
              [
                ['Area name', areaFormName, setAreaFormName],
                ['Display name', areaFormDisplayName, setAreaFormDisplayName],
                ['Keywords / landmarks', areaFormLocations, setAreaFormLocations],
                ['Pincodes', areaFormPincodes, setAreaFormPincodes],
                ['Description', areaFormDescription, setAreaFormDescription],
              ] as const
            ).map(([name, value, set]) => (
              <label key={name}>
                {name}
                <input
                  className={field + ' mt-1'}
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  required={name === 'Area name'}
                />
              </label>
            ))}
            <button className={primary} disabled={!areaFormName.trim() || isAreaSubmitting}>
              Save area
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
