import React, {useMemo, useState} from 'react';
import {
  Clock,
  KeyRound,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {formatCurrency, timestampToMillis} from '../../lib/firebase';
import {useToast} from '../../contexts/ToastContext';
import type {CustomerProfile, UnverifiedPayment, WalletTopup} from '../../types';

interface UnverifiedTrxQueueProps {
  unverifiedPayments: UnverifiedPayment[];
  walletTopups: WalletTopup[];
  customersByUid: Map<string, CustomerProfile>;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
  onSelectCustomer?: (customer: CustomerProfile) => void;
}

type UnifiedTrxItem =
  | {
      kind: 'claim';
      id: string;
      customerUid: string;
      customerName: string;
      customerEmail: string;
      supportPin: string;
      paymentMethodName: string;
      amount: number;
      trxId: string;
      status: 'pending' | 'approved' | 'rejected';
      summary: string;
      reason: string;
      adminNote: string;
      approvedOrderNumber?: string;
      createdAtMs: number;
    }
  | {
      kind: 'topup';
      id: string;
      customerUid: string;
      customerName: string;
      customerEmail: string;
      supportPin: string;
      paymentMethodName: string;
      amount: number;
      trxId: string;
      status: 'pending' | 'approved' | 'rejected';
      summary: string;
      reason: string;
      adminNote: string;
      createdAtMs: number;
    };

export function UnverifiedTrxQueue({
  unverifiedPayments,
  walletTopups,
  customersByUid,
  adminFetch,
  onSelectCustomer,
}: UnverifiedTrxQueueProps) {
  const toast = useToast();
  const [filterStatus, setFilterStatus] = useState<'pending' | 'all'>('pending');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [processingKey, setProcessingKey] = useState<string | null>(null);

  const items = useMemo(() => {
    const combined: UnifiedTrxItem[] = [];

    for (const c of unverifiedPayments) {
      const cust = customersByUid.get(c.customerUid);
      combined.push({
        kind: 'claim',
        id: c.id,
        customerUid: c.customerUid,
        customerName: c.customerName || cust?.displayName || 'Customer',
        customerEmail: c.customerEmail || cust?.email || '',
        supportPin: c.supportPin || cust?.supportPin || '',
        paymentMethodName: c.paymentMethodName || 'Mobile Banking',
        amount: Number(c.totalAmount || 0),
        trxId: c.trxId || '',
        status: c.status,
        summary: `${c.productName} · ${c.packageName}${c.playerUid && c.playerUid !== 'N/A' ? ` (UID: ${c.playerUid}${c.playerName || c.playerIgn ? ` · ${c.playerName || c.playerIgn}` : ''})` : ''}`,
        reason: c.reason || '',
        adminNote: c.adminNote || '',
        approvedOrderNumber: c.approvedOrderNumber,
        createdAtMs: timestampToMillis(c.createdAt),
      });
    }

    for (const t of walletTopups) {
      const cust = customersByUid.get(t.customerUid);
      combined.push({
        kind: 'topup',
        id: t.id,
        customerUid: t.customerUid,
        customerName: t.customerName || cust?.displayName || 'Customer',
        customerEmail: t.customerEmail || cust?.email || '',
        supportPin: cust?.supportPin || '',
        paymentMethodName: t.paymentMethodName || 'Mobile Banking',
        amount: Number(t.amount || 0),
        trxId: t.trxId || '',
        status: t.status,
        summary: `Add Money Wallet Deposit (Sender: ${t.senderNumber || 'N/A'})`,
        reason: '',
        adminNote: t.adminNote || '',
        createdAtMs: timestampToMillis(t.createdAt),
      });
    }

    combined.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return filterStatus === 'pending' ? combined.filter((item) => item.status === 'pending') : combined;
  }, [unverifiedPayments, walletTopups, customersByUid, filterStatus]);

  const handleDecision = async (item: UnifiedTrxItem, decision: 'approved' | 'rejected') => {
    const key = `${item.kind}:${item.id}`;
    setProcessingKey(key);
    try {
      const endpoint =
        item.kind === 'claim'
          ? `/api/admin/unverified-payments/${encodeURIComponent(item.id)}/decide`
          : `/api/admin/wallet-topups/${encodeURIComponent(item.id)}/decide`;
      const res = await adminFetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          decision,
          adminNote: noteById[key]?.trim() || '',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        orderNumber?: string;
        newWalletBalance?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to process transaction');
      }
      if (decision === 'approved') {
        if (item.kind === 'claim') {
          toast.success(`Verified & created order ${data.orderNumber || ''}!`);
        } else {
          toast.success(
            `Deposit approved! New balance: ${formatCurrency(data.newWalletBalance || 0)}`,
          );
        }
      } else {
        toast.info('Transaction rejected.');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to process decision');
    } finally {
      setProcessingKey(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Unverified Transaction ID (TrxID) Verification Queue
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verify pending Add Money requests &amp; delayed order payment claims with duplicate-TrxID protection.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setFilterStatus('pending')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filterStatus === 'pending'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}>
            Pending Only
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filterStatus === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}>
            All History ({unverifiedPayments.length + walletTopups.length})
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
          {filterStatus === 'pending'
            ? 'All pending TrxID claims and Add Money requests have been reviewed.'
            : 'No unverified payment claims or Add Money requests recorded yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const key = `${item.kind}:${item.id}`;
            const busy = processingKey === key;
            const linkedCustomer = customersByUid.get(item.customerUid);

            return (
              <div
                key={key}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                          item.kind === 'claim'
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                            : 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300'
                        }`}>
                        {item.kind === 'claim' ? 'Order Claim' : 'Add Money'}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {item.customerName}
                      </span>
                      {item.supportPin && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          <KeyRound className="w-3 h-3 text-cyan-600" /> {item.supportPin}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          item.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : item.status === 'rejected'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}>
                        {item.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">{item.summary}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Method: <strong className="text-slate-800 dark:text-slate-200">{item.paymentMethodName}</strong>
                      </span>
                      <span>
                        TrxID:{' '}
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {item.trxId}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {item.createdAtMs ? new Date(item.createdAtMs).toLocaleString() : 'Just now'}
                      </span>
                    </div>
                    {item.reason && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400">
                        System Note: {item.reason}
                      </p>
                    )}
                    {item.adminNote && item.status !== 'pending' && (
                      <p className="text-[11px] text-slate-500">
                        Review Note: {item.adminNote}
                        {item.kind === 'claim' && item.approvedOrderNumber
                          ? ` · Order ${item.approvedOrderNumber}`
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="text-right shrink-0 space-y-1">
                    <span className="text-lg font-extrabold text-cyan-600 dark:text-cyan-400 tabular-nums block">
                      {formatCurrency(item.amount)}
                    </span>
                    {linkedCustomer && onSelectCustomer && (
                      <button
                        type="button"
                        onClick={() => onSelectCustomer(linkedCustomer)}
                        className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer">
                        Open Customer Profile
                      </button>
                    )}
                  </div>
                </div>

                {item.status === 'pending' && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={noteById[key] || ''}
                      onChange={(e) =>
                        setNoteById((prev) => ({...prev, [key]: e.target.value}))
                      }
                      placeholder="Optional admin verification note or rejection reason..."
                      className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDecision(item, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer">
                        {busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5" />
                        )}
                        Verify &amp; Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDecision(item, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer">
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
