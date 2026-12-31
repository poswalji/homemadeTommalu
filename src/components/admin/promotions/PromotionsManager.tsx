"use client";

import { handleApiError } from "@/lib/axios";
import { Heading, frame, panel, Find, Choose, Feedback, filters, Pill, action, secondary, Pager } from '@/components/admin/toolkit';
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { Plus, Tag, Trash2, Ticket, Loader2, Copy, Percent, Hash, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { Badge } from '@/components/ui/badge';

import { toast } from "sonner";
import { promotionsApi, CreatePromotionData, Promotion } from "@/services/api/promotions.api";

// Helper to safely format any date into HTML5 YYYY-MM-DD string
function formatDateForInput(d: string | Date | undefined): string {
    if (!d) return "";
    try {
        const date = new Date(d);
        if (isNaN(date.getTime())) return "";
        return date.toISOString().split("T")[0];
    } catch {
        return "";
    }
}

export function PromotionsManager() {
    const queryClient = useQueryClient();
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editingPromo, setEditingPromo] = useState<Promotion | null>(null);
    const [searchTerm, setSearchTerm] = useState("");

    // Create Form State
    const [formData, setFormData] = useState<CreatePromotionData>({
        code: "",
        name: "",
        description: "",
        type: "percentage",
        discountValue: 10,
        maxDiscount: undefined,
        minOrderAmount: 0,
        maxUses: undefined,
        maxUsesPerUser: 1,
        validUntil: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]
    });

    // Edit Form State
    const [editFormData, setEditFormData] = useState({
        id: "",
        code: "",
        name: "",
        description: "",
        type: "percentage" as 'percentage' | 'fixed' | 'free_delivery' | 'buy_one_get_one',
        discountValue: 10,
        maxDiscount: undefined as number | undefined,
        minOrderAmount: 0,
        maxUses: undefined as number | undefined,
        maxUsesPerUser: 1,
        validUntil: "",
        isActive: true
    });

    const [status, setStatus] = useState("all");
    const [page, setPage] = useState(1);
    const { data, isLoading, isFetching, error, refetch } = useQuery({
        queryKey: ['admin-promotions', 'catalog'],
        queryFn: async () => {
            const first = await promotionsApi.getAllPromotions({ page: 1, limit: 100 });
            const rows = [...first.data];
            for (let n = 2; n <= first.pagination?.totalPages; n++) {
                const next = await promotionsApi.getAllPromotions({ page: n, limit: 100 });
                rows.push(...next.data);
            }
            return rows;
        }
    });

    // Create Mutation
    const createMutation = useMutation({
        mutationFn: promotionsApi.createPromotion,
        onSuccess: () => {
            toast.success("Coupon created successfully!");
            queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
            setIsCreateOpen(false);
            setFormData({
                code: "",
                name: "",
                description: "",
                type: "percentage",
                discountValue: 10,
                maxDiscount: undefined,
                minOrderAmount: 0,
                maxUses: undefined,
                maxUsesPerUser: 1,
                validUntil: new Date(new Date().setMonth(new Date().getMonth() + 1)).toISOString().split('T')[0]
            });
        },
        onError: (err: unknown) => {
            const errorMsg = handleApiError(err) || "Failed to create coupon";
            toast.error(errorMsg);
        }
    });

    // Edit Mutation
    const updateMutation = useMutation({
        mutationFn: ({ id, data: changes }: { id: string; data: Partial<CreatePromotionData> }) => 
            promotionsApi.updatePromotion(id, changes),
        onSuccess: () => {
            toast.success("Coupon updated successfully!");
            queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
            setIsEditOpen(false);
            setEditingPromo(null);
        },
        onError: (err: unknown) => {
            const errorMsg = handleApiError(err) || "Failed to update coupon";
            toast.error(errorMsg);
        }
    });

    // Toggle Mutation
    const toggleMutation = useMutation({
        mutationFn: promotionsApi.togglePromotion,
        onSuccess: () => {
            toast.success("Status updated");
            queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
        },
        onError: (err: unknown) => {
            const errorMsg = handleApiError(err) || "Failed to update status";
            toast.error(errorMsg);
        }
    });

    // Delete Mutation
    const deleteMutation = useMutation({
        mutationFn: promotionsApi.deletePromotion,
        onSuccess: () => {
            toast.success("Coupon deleted");
            queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
        },
        onError: (err: unknown) => {
            const errorMsg = handleApiError(err) || "Failed to delete coupon";
            toast.error(errorMsg);
        }
    });

    const handleCreate = () => {
        if (!formData.code.trim() || !formData.name.trim() || !formData.discountValue || !formData.validUntil) {
            toast.error("Please fill all required fields");
            return;
        }
        createMutation.mutate({
            ...formData,
            code: formData.code.toUpperCase().replace(/\s+/g, ''),
            name: formData.name.trim(),
            description: formData.description?.trim()
        });
    };

    const handleOpenEdit = (promo: Promotion) => {
        setEditingPromo(promo);
        setEditFormData({
            id: promo._id || promo.id,
            code: promo.code || "",
            name: promo.name || "",
            description: promo.description || "",
            type: promo.type || "percentage",
            discountValue: promo.discountValue ?? 10,
            maxDiscount: promo.maxDiscount ?? undefined,
            minOrderAmount: promo.minOrderAmount ?? 0,
            maxUses: promo.maxUses ? promo.maxUses : undefined,
            maxUsesPerUser: promo.maxUsesPerUser ?? 1,
            validUntil: formatDateForInput(promo.validUntil),
            isActive: promo.isActive !== false
        });
        setIsEditOpen(true);
    };

    const handleUpdate = () => {
        if (!editFormData.id) return;
        if (!editFormData.code.trim()) {
            toast.error("Please enter a coupon code");
            return;
        }
        if (!editFormData.name.trim()) {
            toast.error("Please enter a campaign name");
            return;
        }
        if (editFormData.discountValue <= 0) {
            toast.error("Discount value must be greater than 0");
            return;
        }
        if (!editFormData.validUntil) {
            toast.error("Please specify a valid expiry date");
            return;
        }

        updateMutation.mutate({
            id: editFormData.id,
            data: {
                code: editFormData.code.toUpperCase().replace(/\s+/g, ''),
                name: editFormData.name.trim(),
                description: editFormData.description?.trim(),
                type: editFormData.type,
                discountValue: editFormData.discountValue,
                maxDiscount: editFormData.type === 'percentage' && editFormData.maxDiscount ? Number(editFormData.maxDiscount) : undefined,
                minOrderAmount: Number(editFormData.minOrderAmount) || 0,
                maxUses: editFormData.maxUses ? Number(editFormData.maxUses) : undefined,
                maxUsesPerUser: Number(editFormData.maxUsesPerUser) || 1,
                validUntil: editFormData.validUntil,
                isActive: editFormData.isActive
            }
        });
    };

    const now = new Date();
    const stateOf = (promo: Promotion) => {
        if (new Date(promo.validUntil) < now) return "expired";
        if (!promo.isActive) return "disabled";
        if (promo.maxUses && promo.usedCount >= promo.maxUses) return "exhausted";
        if (promo.validFrom && new Date(promo.validFrom) > now) return "scheduled";
        return "active";
    };
    const matches = (data ?? []).filter(promo =>
        (status === "all" || stateOf(promo) === status) &&
        [promo.name, promo.code].some(text => text?.toLowerCase().includes(searchTerm.trim().toLowerCase())));
    const pages = Math.ceil(matches.length / 20);
    const current = Math.max(1, Math.min(page, pages));
    const busy = toggleMutation.isPending || deleteMutation.isPending;

    return (
        <div className={frame}>
            <Heading title="Coupons" icon={Ticket} count={data && matches.length} refresh={() => refetch()}
                busy={isFetching} add="Create" onAdd={() => setIsCreateOpen(true)} />
            <div className={filters}>
                <Find label="Coupon code or name" value={searchTerm} onChange={value => { setSearchTerm(value); setPage(1); }} />
                <Choose label="Coupon status" value={status} onChange={value => { setStatus(value); setPage(1); }}
                    options={{all:"All statuses", active:"Active", disabled:"Disabled", expired:"Expired", scheduled:"Scheduled", exhausted:"Limit reached"}} />
            </div>
            <Feedback loading={isLoading} error={error} retry={() => refetch()} empty={!matches.length ? "No coupons in this view." : undefined} />
            {!error && <div className="grid items-start gap-3 lg:grid-cols-2">
                {matches.slice((current - 1) * 20, current * 20).map(promo => {
                    const id = promo._id || promo.id;
                    const state = stateOf(promo);
                    const expiry = new Date(promo.validUntil);
                    return <article key={id} className={panel}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <button className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-dashed border-orange-300 bg-orange-50 px-3 font-mono font-bold text-orange-900"
                                aria-label={"Copy " + promo.code} onClick={async () => {
                                    try { await navigator.clipboard.writeText(promo.code); toast.success("Code copied"); }
                                    catch { toast.error("Couldn’t copy the code."); }
                                }}>{promo.code}<Copy size={15} className="shrink-0" /></button>
                            <Pill tone={state === "active" ? "green" : state === "expired" ? "red" : state === "disabled" ? "grey" : "amber"}>
                                {state === "exhausted" ? "Limit reached" : state}
                            </Pill>
                        </div>
                        <h2 className="mt-3 text-lg font-bold">
                            {promo.type === "percentage" ? promo.discountValue + "% off" : promo.type === "fixed" ? "₹" + promo.discountValue + " off" : promo.type === "free_delivery" ? "Free delivery" : "Buy one, get one"}
                            {promo.type === "percentage" && !!promo.maxDiscount && <span className="text-sm font-medium"> up to ₹{promo.maxDiscount}</span>}
                        </h2>
                        <p className="text-sm text-stone-600">{promo.name}</p>
                        {promo.description && <p className="mt-1 text-sm text-stone-600">{promo.description}</p>}
                        <dl className="my-3 grid grid-cols-2 gap-2 border-y border-stone-100 py-3 text-sm">
                            <div><dt className="text-xs text-stone-500">Minimum order</dt><dd className="font-semibold">{promo.minOrderAmount ? "₹" + promo.minOrderAmount : "None"}</dd></div>
                            <div><dt className="text-xs text-stone-500">Expiry</dt><dd className="font-semibold">{expiry.toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"})}</dd></div>
                            <div><dt className="text-xs text-stone-500">Used</dt><dd className="font-semibold">{promo.usedCount ?? 0} / {promo.maxUses || "Unlimited"}</dd></div>
                            <div><dt className="text-xs text-stone-500">Per user</dt><dd className="font-semibold">{promo.maxUsesPerUser ?? 1}</dd></div>
                        </dl>
                        <div className="flex flex-wrap gap-2">
                            <button className={secondary + " flex-auto"} onClick={() => handleOpenEdit(promo)} disabled={busy}><Pencil size={15}/>Edit</button>
                            <button className={action + " flex-auto"} onClick={() => toggleMutation.mutate(id)} disabled={busy}>{promo.isActive ? "Disable" : "Enable"}</button>
                            <button aria-label={"Delete " + promo.code} className={action + " text-red-700"} disabled={busy} onClick={() => {
                                if (window.confirm("Delete coupon " + promo.code + "?")) deleteMutation.mutate(id);
                            }}><Trash2 size={17}/></button>
                        </div>
                    </article>;
                })}
            </div>}
            <Pager page={current} pages={pages} setPage={setPage} />
            <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
                <DialogContent className="max-h-[94dvh] grid-cols-1 overflow-y-auto overscroll-contain rounded-2xl p-4 text-stone-900 [overflow-wrap:anywhere] sm:max-w-[540px] sm:p-6 [&_input]:min-h-11 [&_input]:min-w-0 [&_input]:text-base [&_textarea]:text-base [&_button]:min-h-11 [&>button]:right-2 [&>button]:top-2 [&>button]:min-w-11 [&>button]:grid [&>button]:place-items-center">
                    <DialogHeader>
                        <DialogTitle className="flex flex-wrap items-center gap-2 pr-9 text-lg font-bold text-stone-900">
                            <span className="p-2 bg-orange-100 rounded-xl text-orange-600">
                                <Pencil className="w-4 h-4" />
                            </span>
                            Edit <span className="font-mono text-orange-600">{editFormData.code || 'COUPON'}</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs text-stone-500">
                            Update coupon code, discount percentage, order restrictions, and validity.
                        </DialogDescription>
                    </DialogHeader>

                    {editingPromo && (
                        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 flex items-center justify-between text-xs text-amber-900">
                            <div className="flex items-center gap-2">
                                <Tag className="w-4 h-4 text-amber-700" />
                                <span>Used <strong className="font-bold">{editingPromo.usedCount}</strong> times so far</span>
                            </div>
                            <Badge 
                                variant={editFormData.isActive ? "default" : "secondary"} 
                                className={editFormData.isActive ? "bg-emerald-100 text-emerald-800" : "bg-stone-200 text-stone-700"}
                            >
                                {editFormData.isActive ? 'Active' : 'Disabled'}
                            </Badge>
                        </div>
                    )}

                    <div className="grid gap-3.5 py-1">
                        {/* Row 1: Code & Campaign Name */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-0" className="text-xs font-bold text-stone-700">Coupon Code*</Label>
                                <div className="relative">
                                    <Tag className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                                    <Input id="coupon-input-0" 
                                        placeholder="e.g. WELCOME10" 
                                        className="pl-9 uppercase font-bold text-stone-900 tracking-wider"
                                        value={editFormData.code}
                                        onChange={(e) => setEditFormData({
                                            ...editFormData, 
                                            code: e.target.value.toUpperCase().replace(/\s+/g, '')
                                        })}
                                    />
                                </div>
                                <span className="text-xs text-stone-500">Uppercase letters & numbers only</span>
                            </div>
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-1" className="text-xs font-bold text-stone-700">Campaign Name*</Label>
                                <Input id="coupon-input-1" 
                                    placeholder="e.g. New User Offer" 
                                    value={editFormData.name}
                                    onChange={(e) => setEditFormData({...editFormData, name: e.target.value})}
                                />
                                <span className="text-xs text-stone-500">Internal & customer display title</span>
                            </div>
                        </div>

                        {/* Row 2: Discount Type & Discount Value */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-2" className="text-xs font-bold text-stone-700">Discount Type</Label>
                                <Select 
                                    value={editFormData.type} 
                                    onValueChange={(v: Promotion["type"]) => setEditFormData({...editFormData, type: v})}
                                >
                                    <SelectTrigger id="coupon-input-2">
                                        <SelectValue placeholder="Select type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="percentage">Percentage (%)</SelectItem>
                                        <SelectItem value="fixed">Fixed Amount (₹)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-3" className="text-xs font-bold text-stone-700">
                                    Discount Value* {editFormData.type === 'percentage' ? '(%)' : '(₹)'}
                                </Label>
                                <div className="relative">
                                    {editFormData.type === 'percentage' ? (
                                        <Percent className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                                    ) : (
                                        <Hash className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                                    )}
                                    <Input id="coupon-input-3" 
                                        type="number"
                                        min="1"
                                        className="pl-9 font-bold"
                                        value={editFormData.discountValue || ''}
                                        onChange={(e) => setEditFormData({
                                            ...editFormData, 
                                            discountValue: e.target.value === '' ? 0 : Number(e.target.value)
                                        })}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Max Discount (for %) & Min Order Amount */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            {editFormData.type === 'percentage' ? (
                                <div className="min-w-0 space-y-1">
                                    <Label htmlFor="coupon-input-4" className="text-xs font-bold text-stone-700">Max Discount Limit (₹)</Label>
                                    <Input id="coupon-input-4" 
                                        type="number"
                                        min="0"
                                        placeholder="e.g. 100 (optional)"
                                        value={editFormData.maxDiscount ?? ''}
                                        onChange={(e) => setEditFormData({
                                            ...editFormData, 
                                            maxDiscount: e.target.value === '' ? undefined : Number(e.target.value)
                                        })}
                                    />
                                    <span className="text-xs text-stone-500">Leave empty for no limit cap</span>
                                </div>
                            ) : (
                                <div className="space-y-1 opacity-50">
                                    <Label htmlFor="coupon-input-5" className="text-xs font-bold text-stone-500">Max Discount Limit</Label>
                                    <Input id="coupon-input-5" disabled placeholder="N/A for fixed amount" />
                                    <span className="text-xs text-stone-500">Only for percentage discounts</span>
                                </div>
                            )}

                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-6" className="text-xs font-bold text-stone-700">Min Order Amount (₹)</Label>
                                <Input id="coupon-input-6" 
                                    type="number"
                                    min="0"
                                    placeholder="0 for no minimum"
                                    value={editFormData.minOrderAmount ?? ''}
                                    onChange={(e) => setEditFormData({
                                        ...editFormData, 
                                        minOrderAmount: e.target.value === '' ? 0 : Number(e.target.value)
                                    })}
                                />
                                <span className="text-xs text-stone-500">0 means no minimum required</span>
                            </div>
                        </div>

                        {/* Row 4: Total Usage Limit & Per User Limit */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-7" className="text-xs font-bold text-stone-700">Total Usage Limit</Label>
                                <Input id="coupon-input-7" 
                                    type="number"
                                    min="1"
                                    placeholder="Leave empty for unlimited"
                                    value={editFormData.maxUses ?? ''}
                                    onChange={(e) => setEditFormData({
                                        ...editFormData, 
                                        maxUses: e.target.value === '' ? undefined : Number(e.target.value)
                                    })}
                                />
                                <span className="text-xs text-stone-500">Total redemptions across all users</span>
                            </div>
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-8" className="text-xs font-bold text-stone-700">Max Uses Per Customer</Label>
                                <Input id="coupon-input-8" 
                                    type="number"
                                    min="1"
                                    placeholder="e.g. 1"
                                    value={editFormData.maxUsesPerUser || 1}
                                    onChange={(e) => setEditFormData({
                                        ...editFormData, 
                                        maxUsesPerUser: e.target.value === '' ? 1 : Math.max(1, Number(e.target.value))
                                    })}
                                />
                                <span className="text-xs text-stone-500">Times 1 customer can use this</span>
                            </div>
                        </div>

                        {/* Row 5: Validity Date & Active Status */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-9" className="text-xs font-bold text-stone-700">Valid Until (Expiry Date)*</Label>
                                <Input id="coupon-input-9" 
                                    type="date"
                                    value={editFormData.validUntil}
                                    onChange={(e) => setEditFormData({...editFormData, validUntil: e.target.value})}
                                />
                                <span className="text-xs text-stone-500">Expires at 11:59 PM on this date</span>
                            </div>
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-10" className="text-xs font-bold text-stone-700">Coupon Status</Label>
                                <Select 
                                    value={editFormData.isActive ? "active" : "disabled"} 
                                    onValueChange={(v) => setEditFormData({...editFormData, isActive: v === "active"})}
                                >
                                    <SelectTrigger id="coupon-input-10">
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="active">Active (Customers can use)</SelectItem>
                                        <SelectItem value="disabled">Disabled (Cannot be used)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* Row 6: Description */}
                        <div className="min-w-0 space-y-1">
                            <Label htmlFor="coupon-input-11" className="text-xs font-bold text-stone-700">Description / Terms (Optional)</Label>
                            <Textarea id="coupon-input-11" 
                                placeholder="e.g. Applicable only on lunch & dinner thalis. Valid for this week."
                                value={editFormData.description}
                                onChange={(e) => setEditFormData({...editFormData, description: e.target.value})}
                                rows={2}
                                className="resize-none text-xs"
                            />
                        </div>
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0 mt-2">
                        <Button 
                            variant="outline" 
                            onClick={() => setIsEditOpen(false)}
                            disabled={updateMutation.isPending}
                            className="cursor-pointer"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleUpdate} 
                            className="bg-orange-700 hover:bg-orange-800 text-white font-bold cursor-pointer" 
                            disabled={updateMutation.isPending}
                        >
                            {updateMutation.isPending ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Saving Changes...
                                </>
                            ) : (
                                "Save Changes"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* CREATE COUPON DIALOG                                           */}
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogContent className="max-h-[94dvh] grid-cols-1 overflow-y-auto overscroll-contain rounded-2xl p-4 text-stone-900 [overflow-wrap:anywhere] sm:max-w-[540px] sm:p-6 [&_input]:min-h-11 [&_input]:min-w-0 [&_input]:text-base [&_textarea]:text-base [&_button]:min-h-11 [&>button]:right-2 [&>button]:top-2 [&>button]:min-w-11 [&>button]:grid [&>button]:place-items-center">
                    <DialogHeader>
                        <DialogTitle className="flex flex-wrap items-center gap-2 pr-9 text-lg font-bold text-stone-900">
                            <span className="p-2 bg-orange-100 rounded-xl text-orange-600">
                                <Plus className="w-4 h-4" />
                            </span>
                            Create New Coupon
                        </DialogTitle>
                        <DialogDescription className="text-xs text-stone-500">
                            Generate a new discount code for your customers.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-3.5 py-1">
                        {/* Row 1: Code & Campaign Name */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-12" className="text-xs font-bold text-stone-700">Coupon Code*</Label>
                                <div className="relative">
                                    <Tag className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                                    <Input id="coupon-input-12" 
                                        placeholder="e.g. WELCOME10" 
                                        className="pl-9 uppercase font-bold text-stone-900 tracking-wider"
                                        value={formData.code}
                                        onChange={(e) => setFormData({
                                            ...formData, 
                                            code: e.target.value.toUpperCase().replace(/\s+/g, '')
                                        })}
                                    />
                                </div>
                                <span className="text-xs text-stone-500">Uppercase letters & numbers only</span>
                            </div>
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-13" className="text-xs font-bold text-stone-700">Campaign Name*</Label>
                                <Input id="coupon-input-13" 
                                    placeholder="e.g. New User Offer" 
                                    value={formData.name}
                                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                                />
                                <span className="text-xs text-stone-500">Visible title for promotion</span>
                            </div>
                        </div>

                        {/* Row 2: Discount Type & Discount Value */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-14" className="text-xs font-bold text-stone-700">Discount Type</Label>
                                <Select 
                                    value={formData.type} 
                                    onValueChange={(v: CreatePromotionData["type"]) => setFormData({...formData, type: v})}
                                >
                                    <SelectTrigger id="coupon-input-14">
                                        <SelectValue placeholder="Select type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="percentage">Percentage (%)</SelectItem>
                                        <SelectItem value="fixed">Fixed Amount (₹)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-15" className="text-xs font-bold text-stone-700">
                                    Discount Value* {formData.type === 'percentage' ? '(%)' : '(₹)'}
                                </Label>
                                <div className="relative">
                                    {formData.type === 'percentage' ? (
                                        <Percent className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                                    ) : (
                                        <Hash className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                                    )}
                                    <Input id="coupon-input-15" 
                                        type="number"
                                        min="1"
                                        className="pl-9 font-bold"
                                        value={formData.discountValue || ''}
                                        onChange={(e) => setFormData({
                                            ...formData, 
                                            discountValue: e.target.value === '' ? 0 : Number(e.target.value)
                                        })}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Row 3: Max Discount & Min Order Amount */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            {formData.type === 'percentage' ? (
                                <div className="min-w-0 space-y-1">
                                    <Label htmlFor="coupon-input-16" className="text-xs font-bold text-stone-700">Max Discount Limit (₹)</Label>
                                    <Input id="coupon-input-16" 
                                        type="number"
                                        min="0"
                                        placeholder="e.g. 100 (optional)"
                                        value={formData.maxDiscount ?? ''}
                                        onChange={(e) => setFormData({
                                            ...formData, 
                                            maxDiscount: e.target.value === '' ? undefined : Number(e.target.value)
                                        })}
                                    />
                                    <span className="text-xs text-stone-500">Leave empty for no upper cap</span>
                                </div>
                            ) : (
                                <div className="space-y-1 opacity-50">
                                    <Label htmlFor="coupon-input-17" className="text-xs font-bold text-stone-500">Max Discount Limit</Label>
                                    <Input id="coupon-input-17" disabled placeholder="N/A for fixed amount" />
                                </div>
                            )}

                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-18" className="text-xs font-bold text-stone-700">Min Order Amount (₹)</Label>
                                <Input id="coupon-input-18" 
                                    type="number"
                                    min="0"
                                    placeholder="0 for no minimum"
                                    value={formData.minOrderAmount ?? ''}
                                    onChange={(e) => setFormData({
                                        ...formData, 
                                        minOrderAmount: e.target.value === '' ? 0 : Number(e.target.value)
                                    })}
                                />
                                <span className="text-xs text-stone-500">0 means applicable to all orders</span>
                            </div>
                        </div>

                        {/* Row 4: Total Usage Limit & Per User Limit */}
                        <div className="grid min-w-0 grid-cols-1 min-[480px]:grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-19" className="text-xs font-bold text-stone-700">Total Usage Limit</Label>
                                <Input id="coupon-input-19" 
                                    type="number"
                                    min="1"
                                    placeholder="Leave empty for unlimited"
                                    value={formData.maxUses ?? ''}
                                    onChange={(e) => setFormData({
                                        ...formData, 
                                        maxUses: e.target.value === '' ? undefined : Number(e.target.value)
                                    })}
                                />
                                <span className="text-xs text-stone-500">Total redemptions across all users</span>
                            </div>
                            <div className="min-w-0 space-y-1">
                                <Label htmlFor="coupon-input-20" className="text-xs font-bold text-stone-700">Max Uses Per Customer</Label>
                                <Input id="coupon-input-20" 
                                    type="number"
                                    min="1"
                                    placeholder="e.g. 1"
                                    value={formData.maxUsesPerUser || 1}
                                    onChange={(e) => setFormData({
                                        ...formData, 
                                        maxUsesPerUser: e.target.value === '' ? 1 : Math.max(1, Number(e.target.value))
                                    })}
                                />
                                <span className="text-xs text-stone-500">Times 1 customer can use this</span>
                            </div>
                        </div>

                        {/* Row 5: Validity Date */}
                        <div className="min-w-0 space-y-1">
                            <Label htmlFor="coupon-input-21" className="text-xs font-bold text-stone-700">Valid Until (Expiry Date)*</Label>
                            <Input id="coupon-input-21" 
                                type="date"
                                value={formData.validUntil}
                                onChange={(e) => setFormData({...formData, validUntil: e.target.value})}
                            />
                            <span className="text-xs text-stone-500">Expires at 11:59 PM on this date</span>
                        </div>

                        {/* Row 6: Description */}
                        <div className="min-w-0 space-y-1">
                            <Label htmlFor="coupon-input-22" className="text-xs font-bold text-stone-700">Description / Terms (Optional)</Label>
                            <Textarea id="coupon-input-22" 
                                placeholder="e.g. Applicable only on homemade thalis. Valid till end of the month."
                                value={formData.description}
                                onChange={(e) => setFormData({...formData, description: e.target.value})}
                                rows={2}
                                className="resize-none text-xs"
                            />
                        </div>
                    </div>

                    <DialogFooter className="gap-2 sm:gap-0 mt-2">
                        <Button 
                            variant="outline" 
                            onClick={() => setIsCreateOpen(false)}
                            className="cursor-pointer"
                        >
                            Cancel
                        </Button>
                        <Button 
                            onClick={handleCreate} 
                            className="bg-orange-700 hover:bg-orange-800 text-white font-bold cursor-pointer" 
                            disabled={createMutation.isPending}
                        >
                            {createMutation.isPending ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Creating...
                                </>
                            ) : (
                                "Create Coupon"
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
