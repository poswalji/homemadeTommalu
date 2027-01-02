'use client';
import { DisputeReply } from '@/components/admin/dispute-reply';
import { handleApiError } from "@/lib/axios";
import { Heading, frame, panel, Find, Choose, Feedback, filters, Pill, action, secondary, Sheet, Pager } from '@/components/admin/toolkit';
import { RefundStatus, ResolveTicket } from '@/components/admin/resolve-ticket';
import { orderReference } from "@/lib/order-reference";

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  useAllDisputes,
  useEscalateDispute,
  useCloseDispute,
} from '@/hooks/api';
import type { Dispute } from '@/services/api/disputes.api';

import { Button } from '@/components/ui/button';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { CheckCircle2, XCircle, ArrowUp, Phone, MessageCircle, AlertTriangle, X } from 'lucide-react';
import { toast } from 'sonner';

function formatDate(dateString?: string | Date) {
  if (!dateString) return 'N/A';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'N/A';
  }
}

export default function DisputesPage() {
  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');

  const [page, setPage] = useState(1);

  // Modals state
  const [selectedDisputeForDetails, setSelectedDisputeForDetails] = useState<Dispute | null>(null);
  const [resolvingDispute, setResolvingDispute] = useState<Dispute | null>(null);
  const [escalatingDispute, setEscalatingDispute] = useState<Dispute | null>(null);
  const [escalateNote, setEscalateNote] = useState('');

  const [closingDispute, setClosingDispute] = useState<Dispute | null>(null);
  const [closeNote, setCloseNote] = useState('');

  const {
    data: disputesData,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAllDisputes({
    status: statusFilter || undefined,
    priority: priorityFilter || undefined,
    type: typeFilter || undefined,
    page,
    limit: 100,
  });

  const escalateMutation = useEscalateDispute();
  const closeMutation = useCloseDispute();

  const disputes = useMemo(() => disputesData?.data ?? [], [disputesData]);

  // Clientside search filter
  const filteredDisputes = useMemo(() => {
    if (!searchTerm.trim()) return disputes;
    const q = searchTerm.toLowerCase().trim();
    return disputes.filter((d) => {
      const title = (d.title || '').toLowerCase();
      const desc = (d.description || '').toLowerCase();
      const id = (d.id || d._id || '').toLowerCase();
      const type = (d.type || '').toLowerCase();

      let custName = '';
      let custPhone = '';
      if (typeof d.userId === 'object' && d.userId) {
        custName = (d.userId.name || '').toLowerCase();
        custPhone = (d.userId.phone || '').toLowerCase();
      }

      let orderId = '';
      if (typeof d.orderId === 'object' && d.orderId) {
        orderId = (d.orderId._id || d.orderId.id || '').toLowerCase();
      } else if (typeof d.orderId === 'string') {
        orderId = d.orderId.toLowerCase();
      }

      return (
        title.includes(q) ||
        desc.includes(q) ||
        id.includes(q) ||
        type.includes(q) ||
        custName.includes(q) ||
        custPhone.includes(q) ||
        orderId.includes(q)
      );
    });
  }, [disputes, searchTerm]);

  const handleConfirmEscalate = async () => {
    if (!escalatingDispute) return;
    const id = escalatingDispute.id || escalatingDispute._id || '';

    try {
      await escalateMutation.mutateAsync({
        id,
        notes: escalateNote || 'Escalated for immediate senior management review',
      });
      toast.success('Dispute escalated to SuperAdmin');
      setEscalatingDispute(null);
      setEscalateNote('');
      refetch();
    } catch (err: unknown) {
      toast.error(handleApiError(err) || 'Failed to escalate dispute');
    }
  };

  const handleConfirmClose = async () => {
    if (!closingDispute) return;
    const id = closingDispute.id || closingDispute._id || '';

    try {
      await closeMutation.mutateAsync({
        id,
        notes: closeNote || 'Closed by admin',
      });
      toast.success('Dispute ticket closed');
      setClosingDispute(null);
      setCloseNote('');
      refetch();
    } catch (err: unknown) {
      toast.error(handleApiError(err) || 'Failed to close dispute');
    }
  };

  const statuses = { "": "All statuses", open: "Open", under_review: "Under review", escalated: "Escalated", resolved: "Resolved", closed: "Closed", rejected: "Rejected" };
  const types = { "": "All issues", quality_issue: "Food quality", delivery_issue: "Delivery", order_issue: "Order issue", payment_issue: "Payment", other: "Other" };
  const getPriorityBadge = (priority: string) => <Pill tone={priority === "urgent" ? "red" : priority === "high" ? "amber" : "grey"}>{priority || "Normal"} priority</Pill>;
  const getStatusBadge = (status: Dispute["status"]) => <Pill tone={status === "resolved" ? "green" : status === "escalated" ? "red" : status === "open" ? "amber" : "grey"}>{statuses[status] || status}</Pill>;

  const getWhatsAppLink = (phone?: string, name?: string, disputeTitle?: string) => {
    if (!phone) return '#';
    const cleanPhone = phone.replace(/[^\d]/g, '');
    const fullPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = encodeURIComponent(
      `Hello ${name || 'Customer'}, this is Tommalu Customer Support about your ticket "${disputeTitle || 'your order'}". How can we best help resolve this for you?`
    );
    return `https://wa.me/${fullPhone}?text=${text}`;
  };

  return (
    <div className={frame}>
      <Heading title="Disputes" icon={AlertTriangle} count={disputesData?.total} refresh={() => refetch()} busy={isFetching} />
      <div className={filters}>
        <Find label={disputesData?.pagination?.totalPages && disputesData.pagination.totalPages > 1 ? "Search this page" : "Customer, order or issue"} value={searchTerm} onChange={setSearchTerm} />
        <Choose label="Status" options={statuses} value={statusFilter} onChange={value => { setStatusFilter(value); setPage(1); }} />
        <Choose label="Priority" options={{ "": "All priorities", urgent: "Urgent", high: "High", medium: "Medium", low: "Low" }}
          value={priorityFilter} onChange={value => { setPriorityFilter(value); setPage(1); }} />
        <Choose label="Issue type" options={types} value={typeFilter} onChange={value => { setTypeFilter(value); setPage(1); }} />
      </div>
      {(searchTerm || statusFilter || priorityFilter || typeFilter) && <button className="min-h-11 text-sm font-semibold text-orange-800" onClick={() => {
        setPage(1); setStatusFilter(""); setPriorityFilter(""); setTypeFilter(""); setSearchTerm("");
      }}>Clear filters</button>}
      <Feedback loading={isLoading} error={error} retry={() => refetch()} empty={!filteredDisputes.length ? "No disputes in this view." : undefined} />
      {!error && <div className="space-y-3">
        {filteredDisputes.map(dispute => {
          const id = dispute.id || dispute._id || "";
          const customer = typeof dispute.userId === "object" ? dispute.userId : null;
          const order = typeof dispute.orderId === "object" ? dispute.orderId : null;
          const price = order?.finalPrice ?? order?.totalAmount;
          const done = dispute.refund?.state === "pending" || ["resolved", "closed", "rejected"].includes(dispute.status);
          return <article className={panel} key={id}>
            <div className="flex flex-wrap items-center gap-2">
              {getStatusBadge(dispute.status)}{getPriorityBadge(dispute.priority)}
              <span className="text-xs text-stone-500 sm:ml-auto">{formatDate(dispute.createdAt)}</span>
            </div>
            <h2 className="mt-3 text-lg font-bold">{dispute.title}</h2>
            <p className="mt-1 line-clamp-2 text-sm leading-6 text-stone-700">{dispute.description}</p>
            <p className="mt-2 text-sm text-stone-600">{types[dispute.type] || dispute.type} · Order #{orderReference(dispute.orderId)}{price !== undefined && price !== null && " · ₹" + price}</p>
            <RefundStatus ticket={dispute} />
            {dispute.resolution?.action && !dispute.refund && <p className="mt-2 text-sm text-emerald-800">{dispute.resolution.action?.replace(/_/g, " ")} {dispute.resolution.amount ? " · ₹" + dispute.resolution.amount : ""}</p>}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-stone-100 pt-3">
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{customer?.name || customer?.email || "Customer"}</p>
                {customer?.phone && <div className="flex flex-wrap gap-x-4">
                  <a className="inline-flex min-h-11 items-center gap-1.5" href={"tel:" + customer.phone}><Phone size={14} />{customer.phone}</a>
                  <a className="inline-flex min-h-11 items-center font-medium text-emerald-800" href={getWhatsAppLink(customer.phone, customer.name, dispute.title)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                </div>}
              </div>
              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                <button className={secondary + " flex-auto"} onClick={() => setSelectedDisputeForDetails(dispute)}>Details</button>
                {!done && <button className={action + " flex-auto"} onClick={() => setResolvingDispute(dispute)}>Resolve</button>}
              </div>
            </div>
          </article>;
        })}
      </div>}
      <Pager page={page} pages={disputesData?.pagination?.totalPages || 1} setPage={setPage} />
      {selectedDisputeForDetails && (
        <Sheet title="Ticket details" close={() => setSelectedDisputeForDetails(null)}>
          <div className="min-w-0">
            {/* Header */}
            <div className="p-5 border-b border-stone-200 bg-stone-50/70 flex flex-wrap items-center justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-stone-500 bg-white px-2 py-0.5 rounded border border-stone-200">
                    #{selectedDisputeForDetails.id?.slice(-8) || selectedDisputeForDetails._id?.slice(-8)}
                  </span>
                  {getStatusBadge(selectedDisputeForDetails.status)}
                  {getPriorityBadge(selectedDisputeForDetails.priority)}
                </div>
                <h3 className="text-lg font-bold text-stone-900">
                  {selectedDisputeForDetails.title}
                </h3>
              </div>
              <button
                aria-label="Close" onClick={() => setSelectedDisputeForDetails(null)}
                className="shrink-0 w-11 h-11 rounded-full bg-white hover:bg-stone-200 flex items-center justify-center text-stone-500 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-6 space-y-4">
              {/* Complainant & Order Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-1.5">
                  <span className="font-bold text-stone-400 uppercase tracking-wider text-xs block">
                    Customer Information
                  </span>
                  <div className="font-bold text-stone-900 text-sm">
                    {typeof selectedDisputeForDetails.userId === 'object'
                      ? selectedDisputeForDetails.userId?.name
                      : 'Customer'}
                  </div>
                  {typeof selectedDisputeForDetails.userId === 'object' &&
                    selectedDisputeForDetails.userId?.email && (
                      <p className="text-stone-500">{selectedDisputeForDetails.userId.email}</p>
                    )}
                  {typeof selectedDisputeForDetails.userId === 'object' &&
                    selectedDisputeForDetails.userId?.phone && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <a
                          href={`tel:${selectedDisputeForDetails.userId.phone}`}
                          className="px-2.5 py-1 bg-white border border-stone-200 rounded-lg font-bold text-stone-800 hover:bg-stone-100"
                        >
                          📞 Call
                        </a>
                        <a
                          href={getWhatsAppLink(
                            selectedDisputeForDetails.userId.phone,
                            selectedDisputeForDetails.userId.name,
                            selectedDisputeForDetails.title
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700 flex items-center gap-1"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </a>
                      </div>
                    )}
                </div>

                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-1.5">
                  <span className="font-bold text-stone-400 uppercase tracking-wider text-xs block">
                    Order Reference
                  </span>
                  <div className="font-mono font-bold text-stone-900 text-sm">
                    #{orderReference(selectedDisputeForDetails.orderId)}
                  </div>
                  {selectedDisputeForDetails.orderId && typeof selectedDisputeForDetails.orderId === 'object' && (
                    <p className="text-stone-600">
                      Amount:{' '}
                      <span className="font-bold text-orange-600">
                        ₹{selectedDisputeForDetails.orderId.finalPrice ?? selectedDisputeForDetails.orderId.totalAmount ?? 'N/A'}
                      </span>
                    </p>
                  )}
                  <p className="text-stone-500">
                    Store:{' '}
                    <span className="font-bold text-stone-800">
                      {typeof selectedDisputeForDetails.storeId === 'object'
                        ? selectedDisputeForDetails.storeId?.storeName
                        : 'Tommalu Kitchen'}
                    </span>
                  </p>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-stone-400 uppercase tracking-wider block">
                  Complaint Statement
                </span>
                <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 text-xs text-stone-800 leading-relaxed whitespace-pre-wrap">
                  {selectedDisputeForDetails.description}
                </div>
              </div>

              <DisputeReply key={selectedDisputeForDetails._id || selectedDisputeForDetails.id} ticket={selectedDisputeForDetails} onSent={setSelectedDisputeForDetails} />
              {/* Evidence Attachments */}
              {selectedDisputeForDetails.attachments && selectedDisputeForDetails.attachments.length > 0 && (
                <div>
                  <span className="text-xs font-bold text-stone-400 uppercase tracking-wider block mb-2">
                    Evidence Photos ({selectedDisputeForDetails.attachments.length})
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {selectedDisputeForDetails.attachments.map((url, i) => (
                      <a
                        key={i}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl overflow-hidden border border-stone-200 aspect-video block bg-stone-100 hover:opacity-90"
                      >
                        <img src={url} alt="Attachment" className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Resolution Info (if exists) */}
              <RefundStatus ticket={selectedDisputeForDetails} close={() => setSelectedDisputeForDetails(null)} />
              {selectedDisputeForDetails.resolution?.action && (
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-xs space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-emerald-800 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Resolution Summary</span>
                  </div>
                  <p className="text-stone-700">
                    Action:{' '}
                    <span className="font-bold capitalize">
                      {selectedDisputeForDetails.resolution.action.replace('_', ' ')}
                    </span>
                    {selectedDisputeForDetails.resolution.amount && (
                      <span className="ml-2 font-bold text-emerald-700">
                        (₹{selectedDisputeForDetails.resolution.amount})
                      </span>
                    )}
                  </p>
                  {selectedDisputeForDetails.resolution.notes && (
                    <p className="text-stone-600 text-xs bg-white p-2.5 rounded-xl border border-emerald-100">
                      {selectedDisputeForDetails.resolution.notes}
                    </p>
                  )}
                </div>
              )}

              {/* Timeline */}
              {selectedDisputeForDetails.timeline && selectedDisputeForDetails.timeline.length > 0 && (
                <div>
                  <span className="text-xs font-bold text-stone-400 uppercase tracking-wider block mb-2">
                    Activity & Audit Timeline
                  </span>
                  <div className="space-y-2">
                    {selectedDisputeForDetails.timeline.map((entry, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 bg-stone-50 rounded-xl border border-stone-200 text-xs flex items-start justify-between"
                      >
                        <div>
                          <span className="font-bold text-stone-800">{entry.action}</span>
                          {entry.notes && <p className="text-stone-500 text-xs mt-0.5">{entry.notes}</p>}
                        </div>
                        <span className="text-xs text-stone-400 shrink-0">{formatDate(entry.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 border-t border-stone-200 p-4">
              <Link className={action} href={"/admin/disputes/" + (selectedDisputeForDetails.id || selectedDisputeForDetails._id)}>Full page</Link>
              {selectedDisputeForDetails.refund?.state !== "pending" && !["closed","resolved","rejected"].includes(selectedDisputeForDetails.status) && (
                <button className={secondary} onClick={() => { setResolvingDispute(selectedDisputeForDetails); setSelectedDisputeForDetails(null); }}>Resolve</button>
              )}
              {selectedDisputeForDetails.refund?.state !== "pending" && !["escalated","closed","resolved","rejected"].includes(selectedDisputeForDetails.status) && (
                <button className={action} onClick={() => { setEscalateNote(""); setEscalatingDispute(selectedDisputeForDetails); setSelectedDisputeForDetails(null); }}>Escalate</button>
              )}
              {selectedDisputeForDetails.refund?.state !== "pending" && selectedDisputeForDetails.status !== "closed" && (
                <button className={action + " text-red-700"} onClick={() => { setCloseNote(""); setClosingDispute(selectedDisputeForDetails); setSelectedDisputeForDetails(null); }}>Close ticket</button>
              )}
            </div>
          </div>
        </Sheet>
      )}

      {resolvingDispute && <ResolveTicket ticket={resolvingDispute} close={() => setResolvingDispute(null)} />}
      {escalatingDispute && (
        <Sheet title="Escalate ticket" close={() => setEscalatingDispute(null)}>
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-red-600">
              <ArrowUp className="w-5 h-5" />
              <h3 className="font-bold text-stone-900 text-base">Escalate to SuperAdmin</h3>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              This sends the ticket to a senior admin for review.
            </p>
            <div>
              <Label className="text-xs font-bold text-stone-700 mb-1 block">Escalation Reason</Label>
              <Input
                placeholder="Reason for escalation..."
                value={escalateNote}
                onChange={(e) => setEscalateNote(e.target.value)}
                className="rounded-xl text-xs"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEscalatingDispute(null)}
                className="rounded-xl font-bold text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={escalateMutation.isPending}
                onClick={handleConfirmEscalate}
                className="bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-xs"
              >
                {escalateMutation.isPending ? 'Escalating...' : 'Escalate ticket'}
              </Button>
            </div>
          </div>
        </Sheet>
      )}

      {/* MODAL 4: CLOSE MODAL                                                      */}
      {closingDispute && (
        <Sheet title="Close ticket" close={() => setClosingDispute(null)}>
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-stone-700">
              <XCircle className="w-5 h-5" />
              <h3 className="font-bold text-stone-900 text-base">Close Dispute Ticket</h3>
            </div>
            <p className="text-xs text-stone-600 leading-relaxed">
              Are you sure you want to close this dispute without further action?
            </p>
            <div>
              <Label className="text-xs font-bold text-stone-700 mb-1 block">Closing Note (Optional)</Label>
              <Input
                placeholder="e.g. Issue resolved externally or abandoned"
                value={closeNote}
                onChange={(e) => setCloseNote(e.target.value)}
                className="rounded-xl text-xs"
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setClosingDispute(null)}
                className="rounded-xl font-bold text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={closeMutation.isPending}
                onClick={handleConfirmClose}
                className="bg-stone-800 hover:bg-stone-900 text-white font-bold rounded-xl text-xs"
              >
                {closeMutation.isPending ? 'Closing...' : 'Close Ticket'}
              </Button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
