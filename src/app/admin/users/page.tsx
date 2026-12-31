'use client';

import { toast } from "sonner";
import { handleApiError } from "@/lib/axios";
import { Heading, frame, panel, Find, Choose, Feedback, filters, Pill, action, secondary, Sheet, Pager } from '@/components/admin/toolkit';
import React, { useState, useEffect } from 'react';
import {
  useUsers,
  useSuspendUser,
  useReactivateUser,
  useResetUserPassword,
  useUserOrderHistory,
  useCreateUser,
  useUpdateUser,
} from '@/hooks/api';
import type { User, UserRole, UserStatus } from '@/services/api/admin.api';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Users, UserPlus, UserCheck, UserX, Phone, Coins, MapPin, KeyRound, Edit3, Check, Copy, X, AlertTriangle, MessageCircle, ShoppingBag, CheckCircle2 } from 'lucide-react';

function getInitials(name: string) {
  if (!name) return 'U';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatDate(dateString?: string) {
  if (!dateString) return 'N/A';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'N/A';
  }
}

export default function AdminUsersPage() {
  // Filters & Pagination State
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');
  const [page, setPage] = useState(1);
  const limit = 20;
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(searchTerm.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  // Modals State
  const [selectedUserForDetails, setSelectedUserForDetails] = useState<User | null>(null);
  const [detailsTab, setDetailsTab] = useState<'profile' | 'orders'>('profile');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resettingUser, setResettingUser] = useState<User | null>(null);
  const [confirmStatusUser, setConfirmStatusUser] = useState<User | null>(null);

  // Form State for Adding User
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'customer' as UserRole,
    tokens: 200,
  });
  const [addError, setAddError] = useState('');

  // Form State for Editing User
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    role: 'customer' as UserRole,
    status: 'active' as UserStatus,
    tokens: 0,
  });
  const [editError, setEditError] = useState('');

  // Form State for Password Reset
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Toast / feedback message
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // API Queries & Mutations
  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useUsers({
    page,
    limit,
    q: query || undefined,
    role: roleFilter === 'all' ? undefined : roleFilter,
    status: statusFilter === 'all' ? undefined : statusFilter,
  });

  const suspendMutation = useSuspendUser();
  const reactivateMutation = useReactivateUser();
  const resetPasswordMutation = useResetUserPassword();
  const createUserMutation = useCreateUser();
  const updateUserMutation = useUpdateUser();

  // Selected User's Order History Query
  const selectedUserId = selectedUserForDetails?.id || selectedUserForDetails?._id || '';
  const {
    data: userOrdersData,
    isLoading: isOrdersLoading,
    isError: ordersFailed,
  } = useUserOrderHistory(selectedUserId, !!selectedUserId && detailsTab === 'orders');

  const usersList: User[] = data?.data || [];
  const totalUsersCount = data?.total ?? usersList.length;

  // Handle Copy text to clipboard
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Generate a random strong password
  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setNewPassword(pwd);
  };

  // Open Edit Modal
  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setEditForm({
      name: user.name || '',
      phone: user.phone || '',
      role: user.role || 'customer',
      status: user.status || 'active',
      tokens: user.tokens || 0,
    });
    setEditError('');
  };

  // Save Edit User
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditError('');
    try {
      const id = editingUser.id || editingUser._id || '';
      await updateUserMutation.mutateAsync({
        id,
        data: {
          name: editForm.name,
          phone: editForm.phone,
          role: editForm.role,
          status: editForm.status,
          tokens: Number(editForm.tokens),
        },
      });
      showToast(`User ${editForm.name} updated successfully!`);
      setEditingUser(null);
      refetch();
    } catch (err: unknown) {
      setEditError(handleApiError(err) || 'Failed to update user');
    }
  };

  // Submit Create User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    if (!addForm.name || !addForm.email || !addForm.password) {
      setAddError('Please fill in Name, Email, and Password.');
      return;
    }
    try {
      await createUserMutation.mutateAsync({
        name: addForm.name,
        email: addForm.email,
        phone: addForm.phone || undefined,
        password: addForm.password,
        role: addForm.role,
        tokens: Number(addForm.tokens) || 0,
      });
      showToast(`New user ${addForm.name} created successfully!`);
      setIsAddModalOpen(false);
      setAddForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: 'customer',
        tokens: 200,
      });
      refetch();
    } catch (err: unknown) {
      setAddError(handleApiError(err) || 'Failed to create user');
    }
  };

  // Submit Password Reset
  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser) return;
    if (!newPassword || newPassword.length < 6) {
      setResetError('Password must be at least 6 characters long.');
      return;
    }
    setResetError('');
    try {
      const id = resettingUser.id || resettingUser._id || '';
      await resetPasswordMutation.mutateAsync({
        id,
        data: { newPassword },
      });
      showToast(`Password updated for ${resettingUser.name}!`);
      setResettingUser(null);
      setNewPassword('');
    } catch (err: unknown) {
      setResetError(handleApiError(err) || 'Failed to reset password');
    }
  };

  // Execute Suspend / Reactivate
  const handleConfirmStatusChange = async () => {
    if (!confirmStatusUser) return;
    const id = confirmStatusUser.id || confirmStatusUser._id || '';
    const isCurrentlyActive = confirmStatusUser.status === 'active';

    try {
      if (isCurrentlyActive) {
        await suspendMutation.mutateAsync(id);
        showToast(`Account for ${confirmStatusUser.name} suspended.`);
      } else {
        await reactivateMutation.mutateAsync(id);
        showToast(`Account for ${confirmStatusUser.name} reactivated!`);
      }
      setConfirmStatusUser(null);
      refetch();
    } catch (err: unknown) {
      toast.error(handleApiError(err) || 'Failed to update account status');
    }
  };

  // Format WhatsApp Link
  const getWhatsAppLink = (phone?: string, name?: string) => {
    if (!phone) return '#';
    const cleanPhone = phone.replace(/[^\d]/g, '');
    const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = encodeURIComponent(
      `Hello ${name || 'Customer'}, this is Tommalu Customer Support. We are reaching out regarding your account. How may we assist you?`
    );
    return `https://wa.me/${fullPhone}?text=${text}`;
  };

  const waiting = query !== searchTerm.trim() || isLoading;
  return (
    <div className={frame}>
      <Heading title="Users" icon={Users} count={data?.total} refresh={() => refetch()} busy={isFetching}
        add="Add user" onAdd={() => { setAddError(""); setIsAddModalOpen(true); }} />
      {toastMessage && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{toastMessage}</p>}
      <div className={filters}>
        <Find label="Name, phone or email" value={searchTerm} onChange={setSearchTerm} />
        <Choose label="Role" value={roleFilter} onChange={value => { setRoleFilter(value as typeof roleFilter); setPage(1); }}
          options={{ all: "All roles", customer: "Customers", delivery: "Delivery", admin: "Admins" }} />
        <Choose label="Status" value={statusFilter} onChange={value => { setStatusFilter(value as typeof statusFilter); setPage(1); }}
          options={{ all: "All statuses", active: "Active", suspended: "Suspended" }} />
      </div>
      <Feedback loading={waiting} error={error} retry={() => refetch()} empty={!usersList.length ? "No matching users." : undefined} />
      {!waiting && !error && <div className="grid items-start gap-3 lg:grid-cols-2">
        {usersList.map(user => {
          const id = user.id || user._id || "";
          const active = user.status === "active";
          return <article key={id} className={panel + " space-y-3"}>
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-orange-100 text-sm font-bold text-orange-900">{getInitials(user.name)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="font-bold">{user.name || "Unnamed user"}</h2>
                  {user.emailVerified && <CheckCircle2 size={15} aria-label="Email verified" className="text-emerald-700" />}
                </div>
                <p className="text-sm text-stone-600">{user.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Pill>{user.role}</Pill><Pill tone={active ? "green" : "red"}>{user.status || "active"}</Pill>
              <span className="text-stone-600">{user.tokens ?? 0} tokens</span>
            </div>
            {user.phone && <div className="flex flex-wrap items-center justify-between gap-x-2 border-y border-stone-100 text-sm font-semibold">
              <a className="inline-flex min-h-11 items-center gap-2" href={"tel:" + user.phone}><Phone size={15} />{user.phone}</a>
              <a className="inline-flex min-h-11 items-center gap-1.5 text-emerald-800" href={getWhatsAppLink(user.phone,user.name)} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> WhatsApp</a>
            </div>}
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <button className={secondary} onClick={() => { setSelectedUserForDetails(user); setDetailsTab("profile"); }}>Profile &amp; orders</button>
              <button className={action} onClick={() => handleOpenEdit(user)}><Edit3 size={15} />Edit</button>
            </div>
            <details>
              <summary className="cursor-pointer py-2 text-sm font-medium text-stone-600">Account options</summary>
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-stone-600">
                Joined {formatDate(user.createdAt)}
                <button className="flex min-h-11 items-center gap-1" onClick={() => handleCopy(id, "id-" + id)}>
                  <Copy size={14} />{copiedKey === "id-" + id ? "Copied" : "Copy ID · " + id.slice(-6)}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className={action} onClick={() => { setResettingUser(user); setNewPassword(""); setResetError(""); }}>Reset password</button>
                {user.role !== "admin" && <button className={action + (active ? " text-red-700" : " text-emerald-800")} onClick={() => setConfirmStatusUser(user)}>
                  {active ? "Suspend" : "Reactivate"}</button>}
              </div>
            </details>
          </article>;
        })}
      </div>}
      <Pager page={page} pages={Math.ceil(totalUsersCount / limit)} setPage={setPage} />
      {selectedUserForDetails && (
        <Sheet title="User profile" close={() => setSelectedUserForDetails(null)}>
          <div className="min-w-0">
            <header className="flex items-start gap-3 border-b border-stone-200 p-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold">{selectedUserForDetails.name}</h2>
                <p className="text-sm text-stone-600">{selectedUserForDetails.email}</p>
                <p className="mt-1 text-xs capitalize text-stone-600">{selectedUserForDetails.status} · Joined {formatDate(selectedUserForDetails.createdAt)}</p>
              </div>
              <button aria-label="Close" className="grid size-11 place-items-center" onClick={() => setSelectedUserForDetails(null)}><X size={18} /></button>
            </header>
            {/* Modal Tab Controls */}
            <div className="flex items-center border-b border-stone-200 bg-white px-2">
              <button
                onClick={() => setDetailsTab('profile')}
                className={`min-h-12 flex-1 justify-center px-1 font-bold text-sm border-b-2 transition-all flex flex-wrap items-center gap-2 ${
                  detailsTab === 'profile'
                    ? 'border-orange-600 text-orange-600'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Profile
              </button>
              <button
                onClick={() => setDetailsTab('orders')}
                className={`min-h-12 flex-1 justify-center px-1 font-bold text-sm border-b-2 transition-all flex flex-wrap items-center gap-2 ${
                  detailsTab === 'orders'
                    ? 'border-orange-600 text-orange-600'
                    : 'border-transparent text-stone-500 hover:text-stone-800'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Order History
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 space-y-4">
              {detailsTab === 'profile' ? (
                <>
                  {/* Quick Metrics */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
                      <span className="text-xs uppercase font-bold text-stone-400">
                        Loyalty Tokens
                      </span>
                      <div className="flex items-center gap-1.5 mt-1">
                        <Coins className="w-4 h-4 text-amber-500" />
                        <span className="text-lg font-bold text-stone-900">
                          {selectedUserForDetails.tokens ?? 0}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
                      <span className="text-xs uppercase font-bold text-stone-400">
                        System Role
                      </span>
                      <div className="mt-1 font-bold text-sm text-stone-900 capitalize">
                        {selectedUserForDetails.role}
                      </div>
                    </div>

                    <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 col-span-2 sm:col-span-1">
                      <span className="text-xs uppercase font-bold text-stone-400">
                        Referral Code
                      </span>
                      <div className="flex flex-wrap items-center justify-between mt-1 font-mono font-bold text-xs text-stone-800">
                        <span>{selectedUserForDetails.referralCode || 'NONE'}</span>
                        {selectedUserForDetails.referralCode && (
                          <button
                            onClick={() =>
                              handleCopy(
                                selectedUserForDetails.referralCode!,
                                'ref-code'
                              )
                            }
                            className="text-stone-400 hover:text-stone-700"
                          >
                            {copiedKey === 'ref-code' ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Contact Shortcuts */}
                  <div className="p-4 bg-orange-50/50 rounded-2xl border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold text-stone-900">Contact</span>
                      <p className="text-xs text-stone-600 mt-0.5">
                        {selectedUserForDetails.phone || 'No phone number linked'}
                      </p>
                    </div>
                    {selectedUserForDetails.phone && (
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:${selectedUserForDetails.phone}`}
                          className="px-3 py-1.5 bg-white border border-stone-200 text-stone-800 rounded-xl text-xs font-bold hover:bg-stone-50 transition-colors"
                        >
                          📞 Call Now
                        </a>
                        <a
                          href={getWhatsAppLink(
                            selectedUserForDetails.phone,
                            selectedUserForDetails.name
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Saved Addresses */}
                  <div>
                    <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-stone-400" />
                      Saved Delivery Addresses (
                      {selectedUserForDetails.addresses?.length || 0})
                    </h4>
                    {(!selectedUserForDetails.addresses ||
                      selectedUserForDetails.addresses.length === 0) ? (
                      <div className="p-4 rounded-2xl border border-dashed border-stone-200 text-center text-xs text-stone-400 font-medium">
                        No saved delivery addresses found for this account.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {selectedUserForDetails.addresses.map((addr, idx) => (
                          <div
                            key={idx}
                            className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs flex items-start justify-between"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-stone-900">
                                  {addr.label || `Address #${idx + 1}`}
                                </span>
                                {addr.isDefault && (
                                  <Badge className="bg-emerald-100 text-emerald-800 text-[9px] px-1.5 py-0 border-emerald-200">
                                    Default
                                  </Badge>
                                )}
                              </div>
                              <p className="text-stone-600 mt-1">
                                {addr.street}, {addr.city} {addr.pincode}
                              </p>
                              {addr.state && (
                                <p className="text-stone-400 text-xs mt-0.5">
                                  State: {addr.state}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                /* Order History Tab */
                <div className="space-y-3">
                  {isOrdersLoading ? (
                    <div className="py-12 text-center">
                      <Spinner size="md" className="text-orange-600 mb-2" />
                      <p className="text-xs text-stone-500">Loading order history...</p>
                    </div>
                  ) : ordersFailed ? <p role="alert">Couldn’t load orders.</p> : !userOrdersData?.data || userOrdersData.data.length === 0 ? (
                    <div className="py-12 text-center text-stone-400">
                      <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p className="text-xs font-semibold">No orders found for this user.</p>
                    </div>
                  ) : (
                    userOrdersData.data.map((order: any, idx: number) => {
                      const orderId = order.orderId || order._id || `ORD-${idx}`;
                      const amount =
                        order.finalPrice ??
                        order.totalPrice ??
                        order.totalAmount ??
                        order.price ??
                        0;
                      const food =
                        order.foodName ||
                        order.foodItem?.foodName ||
                        (order.items && order.items.length > 0
                          ? order.items.map((i: any) => i.itemName || i.name || i.foodName).join(', ')
                          : 'Food Order');

                      return (
                        <div
                          key={orderId}
                          className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-stone-900">{food}</span>
                              {order.mealSlot && (
                                <span className="text-xs font-bold px-1.5 py-0.5 rounded-md bg-stone-200 text-stone-700 capitalize">
                                  {order.mealSlot}
                                </span>
                              )}
                            </div>
                            <p className="text-stone-500 text-xs mt-0.5">
                              Order ID: <span className="font-mono">{orderId}</span> •{' '}
                              {formatDate(order.createdAt)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                            <span className="font-bold text-stone-900 text-sm">
                              ₹{amount}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-xs font-bold uppercase ${
                                order.status === 'delivered'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : order.status === 'cancelled'
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {order.status || 'placed'}
                            </Badge>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-stone-50 border-t border-stone-200 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedUserForDetails(null)}
                className="rounded-xl font-bold text-xs"
              >
                Close
              </Button>
            </div>
          </div>
        </Sheet>
      )}

      {/* MODAL 2: ADD NEW USER                                                     */}
      {isAddModalOpen && (
        <Sheet title="Add user" close={() => setIsAddModalOpen(false)}>
          <div className="min-w-0">
            <div className="p-5 border-b border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <UserPlus className="w-5 h-5 text-orange-600" />
                <h3 className="font-bold text-stone-900 text-base">Add New User</h3>
              </div>
              <button
                aria-label="Close" onClick={() => setIsAddModalOpen(false)}
                className="shrink-0 w-11 h-11 rounded-full bg-stone-100/80 hover:bg-stone-300 flex items-center justify-center text-stone-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-4 space-y-4 sm:p-5">
              {addError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold flex flex-wrap items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{addError}</span>
                </div>
              )}

              <div>
                <label htmlFor="user-field-0" className="block text-xs font-bold text-stone-700 mb-1">
                  Full Name *
                </label>
                <Input id="user-field-0"
                  required
                  placeholder="e.g. Ramesh Sharma"
                  value={addForm.name}
                  onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="user-field-1" className="block text-xs font-bold text-stone-700 mb-1">
                  Email Address *
                </label>
                <Input id="user-field-1"
                  required
                  type="email"
                  placeholder="name@example.com"
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="user-field-2" className="block text-xs font-bold text-stone-700 mb-1">
                  Mobile Number (Optional)
                </label>
                <Input id="user-field-2"
                  placeholder="e.g. 9876543210"
                  value={addForm.phone}
                  onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between mb-1">
                  <label htmlFor="user-field-3" className="block text-xs font-bold text-stone-700">
                    Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
                      let pwd = '';
                      for (let i = 0; i < 8; i++) pwd += chars.charAt(Math.floor(Math.random() * chars.length));
                      setAddForm({ ...addForm, password: pwd });
                    }}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700"
                  >
                    Generate Random
                  </button>
                </div>
                <Input id="user-field-3"
                  required
                  type="text"
                  placeholder="Set initial account password"
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  className="rounded-xl font-mono text-sm"
                />
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-field-4" className="block text-xs font-bold text-stone-700 mb-1">
                    System Role
                  </label>
                  <select id="user-field-4"
                    value={addForm.role}
                    onChange={(e) => setAddForm({ ...addForm, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-800"
                  >
                    <option value="customer">Customer</option>
                    <option value="delivery">Delivery Rider</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="user-field-5" className="block text-xs font-bold text-stone-700 mb-1">
                    Starting Coins
                  </label>
                  <Input id="user-field-5"
                    type="number"
                    value={addForm.tokens}
                    onChange={(e) => setAddForm({ ...addForm, tokens: Number(e.target.value) })}
                    className="rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAddModalOpen(false)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={createUserMutation.isPending}
                  className="bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl"
                >
                  {createUserMutation.isPending ? 'Creating...' : 'Create Account'}
                </Button>
              </div>
            </form>
          </div>
        </Sheet>
      )}

      {/* MODAL 3: EDIT USER PROFILE & TOKENS                                       */}
      {editingUser && (
        <Sheet title="Edit user" close={() => setEditingUser(null)}>
          <div className="min-w-0">
            <div className="p-5 border-b border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <Edit3 className="w-5 h-5 text-orange-600" />
                <h3 className="font-bold text-stone-900 text-base">Edit User Profile</h3>
              </div>
              <button
                aria-label="Close" onClick={() => setEditingUser(null)}
                className="shrink-0 w-11 h-11 rounded-full bg-stone-100/80 hover:bg-stone-300 flex items-center justify-center text-stone-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-4 sm:p-5">
              {editError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold flex flex-wrap items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              <div>
                <label htmlFor="user-field-6" className="block text-xs font-bold text-stone-700 mb-1">
                  Full Name
                </label>
                <Input id="user-field-6"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <div>
                <label htmlFor="user-field-7" className="block text-xs font-bold text-stone-700 mb-1">
                  Email (Cannot be modified)
                </label>
                <Input id="user-field-7"
                  disabled
                  value={editingUser.email}
                  className="rounded-xl bg-stone-100 text-stone-500 cursor-not-allowed"
                />
              </div>

              <div>
                <label htmlFor="user-field-8" className="block text-xs font-bold text-stone-700 mb-1">
                  Phone Number
                </label>
                <Input id="user-field-8"
                  placeholder="e.g. 9876543210"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="user-field-9" className="block text-xs font-bold text-stone-700 mb-1">
                    Role
                  </label>
                  <select id="user-field-9"
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value as UserRole })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-800"
                  >
                    <option value="customer">Customer</option>
                    <option value="delivery">Delivery Rider</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="user-field-10" className="block text-xs font-bold text-stone-700 mb-1">
                    Account Status
                  </label>
                  <select id="user-field-10"
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as UserStatus })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold text-stone-800"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="user-field-11" className="block text-xs font-bold text-stone-700 mb-1">
                  Loyalty Tokens / Coins Balance
                </label>
                <Input id="user-field-11"
                  type="number"
                  value={editForm.tokens}
                  onChange={(e) => setEditForm({ ...editForm, tokens: Number(e.target.value) })}
                  className="rounded-xl"
                />
              </div>

              <div className="pt-2 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={updateUserMutation.isPending}
                  className="bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl"
                >
                  {updateUserMutation.isPending ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </div>
        </Sheet>
      )}

      {/* MODAL 4: RESET PASSWORD                                                   */}
      {resettingUser && (
        <Sheet title="Reset password" close={() => setResettingUser(null)}>
          <div className="min-w-0">
            <div className="p-5 border-b border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-stone-900 text-base">Reset Password</h3>
              </div>
              <button
                aria-label="Close" onClick={() => setResettingUser(null)}
                className="shrink-0 w-11 h-11 rounded-full bg-stone-100/80 hover:bg-stone-300 flex items-center justify-center text-stone-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <form onSubmit={handleResetPassword} className="p-4 space-y-4 sm:p-5">
              <p className="text-xs text-stone-600 font-medium">
                Set a new password for{' '}
                <span className="font-bold text-stone-900">{resettingUser.name}</span> (
                {resettingUser.email}).
              </p>

              {resetError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-semibold flex flex-wrap items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between mb-1">
                  <label htmlFor="user-field-12" className="block text-xs font-bold text-stone-700">
                    New Password
                  </label>
                  <button
                    type="button"
                    onClick={generatePassword}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700"
                  >
                    Generate Strong Password
                  </button>
                </div>
                <div className="relative">
                  <Input id="user-field-12"
                    required
                    type="text"
                    placeholder="Enter new password (min 6 chars)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="rounded-xl font-mono text-sm pr-10"
                  />
                  {newPassword && (
                    <button
                      type="button"
                      onClick={() => handleCopy(newPassword, 'new-pwd')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                      title="Copy Password"
                    >
                      {copiedKey === 'new-pwd' ? (
                        <Check className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setResettingUser(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={resetPasswordMutation.isPending}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl"
                >
                  {resetPasswordMutation.isPending ? 'Updating...' : 'Set Password'}
                </Button>
              </div>
            </form>
          </div>
        </Sheet>
      )}

      {/* MODAL 5: CONFIRM SUSPEND / REACTIVATE                                     */}
      {confirmStatusUser && (
        <Sheet title="Account status" close={() => setConfirmStatusUser(null)}>
          <div className="p-5 text-center">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 ${
                confirmStatusUser.status === 'active'
                  ? 'bg-red-100 text-red-600'
                  : 'bg-emerald-100 text-emerald-600'
              }`}
            >
              {confirmStatusUser.status === 'active' ? (
                <UserX className="w-7 h-7" />
              ) : (
                <UserCheck className="w-7 h-7" />
              )}
            </div>

            <h3 className="text-base font-bold text-stone-900">
              {confirmStatusUser.status === 'active'
                ? `Suspend ${confirmStatusUser.name}?`
                : `Reactivate ${confirmStatusUser.name}?`}
            </h3>

            <p className="text-xs text-stone-500 font-medium mt-2 leading-relaxed">
              {confirmStatusUser.status === 'active'
                ? 'Suspending this account will immediately block the user from logging in and placing new orders until reactivated.'
                : 'Reactivating this account will restore full access, allowing the user to log in and order food again.'}
            </p>

            <div className="mt-6 flex items-center justify-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmStatusUser(null)}
                className="rounded-xl font-bold text-xs"
              >
                Cancel
              </Button>

              <Button
                size="sm"
                variant={confirmStatusUser.status === 'active' ? 'destructive' : 'default'}
                disabled={suspendMutation.isPending || reactivateMutation.isPending}
                onClick={handleConfirmStatusChange}
                className={`rounded-xl font-bold text-xs ${
                  confirmStatusUser.status !== 'active'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : ''
                }`}
              >
                {suspendMutation.isPending || reactivateMutation.isPending
                  ? 'Processing...'
                  : confirmStatusUser.status === 'active'
                  ? 'Suspend'
                  : 'Reactivate'}
              </Button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
