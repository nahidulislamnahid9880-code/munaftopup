import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Award,
  Ban,
  CheckCircle2,
  Copy,
  History,
  KeyRound,
  Loader2,
  Package,
  Save,
  Wallet,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  formatCurrency,
  handleFirestoreError,
  timestampToMillis,
} from '../../lib/firebase';
import {useToast} from '../../contexts/ToastContext';
import type {
  CustomerProfile,
  CustomerTier,
  Order,
  ReferralEvent,
  WalletTopup,
  WalletTransaction,
} from '../../types';

interface CustomerProfileModalProps {
  customer: CustomerProfile;
  orders: Order[];
  walletTopups: WalletTopup[];
  adminEmail: string;
  adminRole: string;
  canEditCustomer: boolean;
  canAdjustWallet: boolean;
  onClose: () => void;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

export function CustomerProfileModal({
  customer,
  orders,
  walletTopups,
  adminEmail,
  adminRole,
  canEditCustomer,
  canAdjustWallet,
  onClose,
  adminFetch,
}: CustomerProfileModalProps) {
  const toast = useToast();
  const [innerTab, setInnerTab] = useState<'orders' | 'wallet_history'>('wallet_history');

  // Wallet Adjustment Form State
  const [adjType, setAdjType] = useState<'credit' | 'debit'>('credit');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjustingWallet, setAdjustingWallet] = useState(false);
  const [adjError, setAdjError] = useState('');
  const [adjSuccess, setAdjSuccess] = useState('');

  // Account Suspension & Tier Controls
  const [suspendReason, setSuspendReason] = useState('');
  const [editTier, setEditTier] = useState<CustomerTier>((customer.tier as CustomerTier) || 'regular');
  const [editTierLocked, setEditTierLocked] = useState(Boolean(customer.tierLocked));
  const [editLoyaltyPoints, setEditLoyaltyPoints] = useState(String(customer.loyaltyPoints ?? 0));
  const [savingTier, setSavingTier] = useState(false);
  const [tierMessage, setTierMessage] = useState('');

  // Live Customer Wallet Ledger & Referral Events
  const [walletTxs, setWalletTxs] = useState<WalletTransaction[]>([]);
  const [referralEvents, setReferralEvents] = useState<ReferralEvent[]>([]);

  useEffect(() => {
    setEditTier((customer.tier as CustomerTier) || 'regular');
    setEditTierLocked(Boolean(customer.tierLocked));
    setEditLoyaltyPoints(String(customer.loyaltyPoints ?? 0));
    setTierMessage('');
    setAdjError('');
    setAdjSuccess('');
    setAdjAmount('');
    setAdjReason('');
  }, [customer.uid]);

  useEffect(() => {
    const qWallet = query(
      collection(db, 'walletTransactions'),
      where('customerUid', '==', customer.uid),
    );
    const unsubWallet = onSnapshot(
      qWallet,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as WalletTransaction);
        list.sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
        setWalletTxs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'walletTransactions'),
    );

    const qRef = query(
      collection(db, 'referralEvents'),
      where('referrerUid', '==', customer.uid),
    );
    const unsubRef = onSnapshot(
      qRef,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ReferralEvent);
        list.sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
        setReferralEvents(list);
      },
      () => {
        // non-blocking
      },
    );

    return () => {
      unsubWallet();
      unsubRef();
    };
  }, [customer.uid]);

  const customerOrders = useMemo(
    () =>
      orders
        .filter((o) => o.customerUid === customer.uid)
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt)),
    [orders, customer.uid],
  );

  const completedOrdersCount = useMemo(
    () => customerOrders.filter((o) => o.orderStatus === 'completed').length,
    [customerOrders],
  );

  const customerTopups = useMemo(
    () =>
      walletTopups
        .filter((t) => t.customerUid === customer.uid)
        .sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt)),
    [walletTopups, customer.uid],
  );

  const handleCopy = async (val: string, label: string) => {
    if (!val) return;
    await navigator.clipboard.writeText(val);
    toast.success(`${label} copied`);
  };

  const handleWalletAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdjustWallet) return;
    setAdjError('');
    setAdjSuccess('');

    const parsedAmt = Number(adjAmount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0 || parsedAmt > 500000) {
      setAdjError('Enter a valid amount between ৳1 and ৳500,000.');
      return;
    }
    if (adjReason.trim().length < 2) {
      setAdjError('Please enter a clear admin reason.');
      return;
    }

    setAdjustingWallet(true);
    try {
      const res = await adminFetch(`/api/admin/customers/${encodeURIComponent(customer.uid)}/wallet-adjust`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          type: adjType,
          amount: parsedAmt,
          reason: adjReason.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        balanceBefore?: number;
        balanceAfter?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Wallet adjustment failed');
      }
      const msg = `${adjType === 'credit' ? 'Credited' : 'Deducted'} ${formatCurrency(parsedAmt)} (${formatCurrency(data.balanceBefore || 0)} -> ${formatCurrency(data.balanceAfter || 0)})`;
      setAdjSuccess(msg);
      setAdjAmount('');
      setAdjReason('');
      toast.success(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Wallet adjustment failed';
      setAdjError(msg);
      toast.error(msg);
    } finally {
      setAdjustingWallet(false);
    }
  };

  const handleToggleSuspend = async (suspend: boolean) => {
    if (!canEditCustomer) return;
    try {
      const now = serverTimestamp();
      const batch = writeBatch(db);
      batch.update(doc(db, 'customers', customer.uid), {
        suspended: suspend,
        suspendedReason: suspend ? suspendReason.trim() || 'Suspended by administrator' : '',
        updatedAt: now,
      });
      const logId = `log_${Date.now()}`;
      batch.set(doc(db, 'auditLogs', logId), {
        id: logId,
        actorEmail: adminEmail,
        actorRole: adminRole,
        action: suspend ? 'CUSTOMER_SUSPENDED' : 'CUSTOMER_UNBLOCKED',
        targetType: 'customer',
        targetId: customer.uid,
        details: `${customer.email} · ${suspend ? suspendReason || 'Suspended' : 'Unblocked'}`,
        createdAt: now,
      });
      await batch.commit();
      setSuspendReason('');
      toast.success(suspend ? 'Customer suspended' : 'Customer unblocked');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${customer.uid}`);
    }
  };

  const handleSaveTierAndLoyalty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditCustomer) return;
    setSavingTier(true);
    setTierMessage('');
    try {
      const nextPoints = Math.max(0, Math.round(Number(editLoyaltyPoints) || 0));
      const now = serverTimestamp();
      const batch = writeBatch(db);
      batch.update(doc(db, 'customers', customer.uid), {
        tier: editTier,
        tierLocked: editTierLocked,
        loyaltyPoints: nextPoints,
        updatedAt: now,
      });
      const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      batch.set(doc(db, 'auditLogs', logId), {
        id: logId,
        actorEmail: adminEmail,
        actorRole: adminRole,
        action: 'CUSTOMER_TIER_LOYALTY_UPDATED',
        targetType: 'customer',
        targetId: customer.uid,
        details: `${customer.email} -> tier=${editTier} (locked=${editTierLocked}), loyaltyPoints=${nextPoints}`,
        createdAt: now,
      });
      await batch.commit();
      setTierMessage('Tier & loyalty points saved.');
      toast.success('Tier & loyalty saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${customer.uid}`);
      setTierMessage('Failed to update tier/loyalty.');
    } finally {
      setSavingTier(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-[1px]">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold font-display text-slate-900 dark:text-white truncate">
                {customer.displayName || 'Customer'}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-xs font-mono font-extrabold text-cyan-700 dark:text-cyan-300">
                <KeyRound className="w-3 h-3" /> PIN: {customer.supportPin || 'Pending'}
                {customer.supportPin && (
                  <button
                    type="button"
                    onClick={() => void handleCopy(customer.supportPin || '', 'Support PIN')}
                    className="ml-1 hover:text-cyan-900 dark:hover:text-white cursor-pointer"
                    title="Copy Support PIN">
                    <Copy className="w-3 h-3" />
                  </button>
                )}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {customer.email} {customer.phone ? `· ${customer.phone}` : ''}
            </p>
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
              <span>UID: {customer.uid}</span>
              <button
                type="button"
                onClick={() => void handleCopy(customer.uid, 'Customer UID')}
                className="hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title="Copy UID">
                <Copy className="w-3 h-3" />
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Snapshot Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200/80 dark:border-cyan-800/70 p-3">
            <span className="text-[11px] font-medium text-cyan-700 dark:text-cyan-400 block">
              Wallet Balance
            </span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {formatCurrency(customer.walletBalance || 0)}
            </span>
          </div>
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/70 p-3">
            <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 block">
              Completed Orders
            </span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {completedOrdersCount} <span className="text-xs font-normal text-slate-500">/ {customerOrders.length}</span>
            </span>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
            <span className="text-[11px] font-medium text-slate-500 block">Total Spent</span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {formatCurrency(customer.totalSpent || 0)}
            </span>
          </div>
          <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/70 p-3">
            <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 block">
              Loyalty &amp; Tier
            </span>
            <span className="text-sm font-extrabold uppercase text-slate-900 dark:text-white block">
              {customer.tier || 'regular'} · {(customer.loyaltyPoints || 0).toLocaleString()} pts
            </span>
          </div>
        </div>

        {/* Atomic Adjust Wallet Balance Form */}
        {canAdjustWallet && (
          <form
            onSubmit={handleWalletAdjust}
            className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold flex items-center gap-1.5 text-slate-900 dark:text-white">
                <Wallet className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Adjust Wallet Balance (Atomic Transaction)
              </h3>
              <div className="inline-flex rounded-lg p-0.5 bg-slate-200/80 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setAdjType('credit')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                    adjType === 'credit'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}>
                  <ArrowUpCircle className="w-3.5 h-3.5" /> Add Money (+Credit)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjType('debit')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                    adjType === 'debit'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}>
                  <ArrowDownCircle className="w-3.5 h-3.5" /> Deduct (-Debit)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Amount (BDT ৳) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={500000}
                  step="0.01"
                  required
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="sm:col-span-8">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Admin Reason (Audit Logged) *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={350}
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder={
                    adjType === 'credit'
                      ? 'e.g. Manual bKash deposit verified / Refund for order...'
                      : 'e.g. Duplicate credit reversal / Manual adjustment...'
                  }
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            {adjError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{adjError}</p>}
            {adjSuccess && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{adjSuccess}</p>
            )}

            <div className="flex items-center justify-end">
              <button
                type="submit"
                disabled={adjustingWallet}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold cursor-pointer disabled:opacity-50 ${
                  adjType === 'credit'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}>
                {adjustingWallet ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                {adjType === 'credit' ? 'Confirm +Credit Wallet' : 'Confirm -Debit Wallet'}
              </button>
            </div>
          </form>
        )}

        {/* Account Status & Tier Controls */}
        {canEditCustomer && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  Account State:{' '}
                  {customer.suspended ? (
                    <span className="text-red-600">Suspended</span>
                  ) : (
                    <span className="text-emerald-600">Active</span>
                  )}
                </span>
                {customer.suspended ? (
                  <button
                    type="button"
                    onClick={() => void handleToggleSuspend(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Unblock
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleToggleSuspend(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer">
                    <Ban className="w-3.5 h-3.5" /> Suspend
                  </button>
                )}
              </div>
              {!customer.suspended && (
                <input
                  type="text"
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Optional suspension reason..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              )}
              {customer.suspended && customer.suspendedReason && (
                <p className="text-xs text-red-600">Reason: {customer.suspendedReason}</p>
              )}
            </div>

            <form
              onSubmit={handleSaveTierAndLoyalty}
              className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-500" /> Tier &amp; Loyalty
                </span>
                {customer.referralCode && (
                  <span className="text-[11px] font-mono text-slate-500">
                    Ref: {customer.referralCode}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={editTier}
                  onChange={(e) => setEditTier(e.target.value as CustomerTier)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                  <option value="regular">Regular</option>
                  <option value="vip">VIP</option>
                  <option value="reseller">Reseller</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={editLoyaltyPoints}
                  onChange={(e) => setEditLoyaltyPoints(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editTierLocked}
                    onChange={(e) => setEditTierLocked(e.target.checked)}
                  />
                  Lock Tier
                </label>
                <button
                  type="submit"
                  disabled={savingTier}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                  <Save className="w-3.5 h-3.5" /> {savingTier ? '...' : 'Save'}
                </button>
              </div>
              {tierMessage && <p className="text-[11px] font-medium text-emerald-600">{tierMessage}</p>}
            </form>
          </div>
        )}

        {/* History Switcher */}
        <div className="space-y-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setInnerTab('wallet_history')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                innerTab === 'wallet_history'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}>
              <History className="w-3.5 h-3.5" /> Wallet &amp; Ledger ({walletTxs.length + customerTopups.length})
            </button>
            <button
              type="button"
              onClick={() => setInnerTab('orders')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                innerTab === 'orders'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}>
              <Package className="w-3.5 h-3.5" /> Orders ({customerOrders.length})
            </button>
          </div>

          {innerTab === 'wallet_history' ? (
            <div className="space-y-3">
              {/* Wallet Transactions Ledger */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                {walletTxs.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">
                    No recorded wallet ledger entries yet.
                  </p>
                ) : (
                  walletTxs.map((tx) => (
                    <div key={tx.id} className="p-3 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold text-[10px] uppercase ${
                              tx.type === 'credit'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            }`}>
                            {tx.type}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">
                            {tx.source.replace(/_/g, ' ')}
                          </span>
                          {tx.referenceId && (
                            <span className="font-mono text-[11px] text-slate-400">{tx.referenceId}</span>
                          )}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300">{tx.reason}</p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(timestampToMillis(tx.createdAt)).toLocaleString()} · By {tx.actorEmail || 'system'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-extrabold tabular-nums block ${
                            tx.type === 'credit'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}>
                          {tx.type === 'credit' ? '+' : '-'}
                          {formatCurrency(tx.amount)}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatCurrency(tx.balanceBefore)} → {formatCurrency(tx.balanceAfter)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Add Money Deposit Requests */}
              {customerTopups.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    Add Money Requests ({customerTopups.length})
                  </h4>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
                    {customerTopups.map((tp) => (
                      <div key={tp.id} className="p-2.5 flex items-center justify-between text-xs gap-2">
                        <div>
                          <span className="font-semibold">{tp.paymentMethodName}</span> ·{' '}
                          <span className="font-mono">{tp.trxId}</span>
                          <span className="block text-[11px] text-slate-400">
                            {new Date(timestampToMillis(tp.createdAt)).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold tabular-nums block">
                            {formatCurrency(tp.amount)}
                          </span>
                          <span
                            className={`text-[11px] font-bold capitalize ${
                              tp.status === 'approved'
                                ? 'text-emerald-600'
                                : tp.status === 'rejected'
                                  ? 'text-rose-600'
                                  : 'text-amber-600'
                            }`}>
                            {tp.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Referral & Loyalty Events */}
              {referralEvents.length > 0 && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    Referral &amp; Loyalty Events ({referralEvents.length})
                  </h4>
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
                    {referralEvents.slice(0, 10).map((ev) => (
                      <div key={ev.id} className="p-2.5 flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-600 dark:text-slate-300 truncate">{ev.note}</span>
                        <span className="font-bold text-emerald-600 shrink-0 tabular-nums">
                          {ev.walletDelta > 0 ? `+${formatCurrency(ev.walletDelta)}` : `${ev.pointsDelta > 0 ? '+' : ''}${ev.pointsDelta} pts`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl max-h-80 overflow-y-auto">
              {customerOrders.map((o) => (
                <div key={o.id} className="p-3 flex items-center justify-between text-xs gap-3">
                  <div className="min-w-0">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {o.orderNumber}
                    </span>{' '}
                    · <span>{o.productName} — {o.packageName}</span>
                    {o.playerUid && o.playerUid !== 'N/A' && (
                      <span className="block text-[11px] font-mono text-slate-600 dark:text-slate-300">
                        UID: {o.playerUid}
                        {o.playerName || o.playerIgn ? ` (${o.playerName || o.playerIgn})` : ''}
                      </span>
                    )}
                    <span className="block text-[11px] text-slate-500">
                      {o.paymentMethodName} · TrxID: <span className="font-mono">{o.trxId}</span> ·{' '}
                      {new Date(timestampToMillis(o.createdAt)).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold tabular-nums block">
                      {formatCurrency(o.totalAmount)}
                    </span>
                    <span
                      className={`capitalize font-semibold ${
                        o.orderStatus === 'completed'
                          ? 'text-emerald-600'
                          : o.orderStatus === 'cancelled' || o.orderStatus === 'expired'
                            ? 'text-rose-600'
                            : 'text-amber-600'
                      }`}>
                      {o.orderStatus}
                    </span>
                  </div>
                </div>
              ))}
              {customerOrders.length === 0 && (
                <p className="p-4 text-xs text-slate-500 text-center">No orders found.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
