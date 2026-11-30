import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  KeyRound,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {useAuth} from '../../contexts/AuthContext';
import {
  OperationType,
  db,
  formatCurrency,
  handleFirestoreError,
} from '../../lib/firebase';
import type {
  CustomerProfile,
  Order,
  SupportTicket,
  UnverifiedPayment,
  WalletTopup,
} from '../../types';
import {AdminLayout} from '../../components/admin/AdminLayout';
import {CustomerProfileModal} from '../../components/admin/CustomerProfileModal';
import {UnverifiedTrxQueue} from '../../components/admin/UnverifiedTrxQueue';

export function CustomersManager() {
  const {adminUser, firebaseUser, adminFetch} = useAuth();
  const canEditCustomer =
    adminUser?.role === 'super_admin' || Boolean(adminUser?.permissions.customers);
  const canAccess =
    canEditCustomer || Boolean(adminUser?.permissions.payments);

  const [tab, setTab] = useState<'customers' | 'unverified' | 'tickets'>('customers');
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [walletTopups, setWalletTopups] = useState<WalletTopup[]>([]);
  const [unverifiedPayments, setUnverifiedPayments] = useState<UnverifiedPayment[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null);
  const [replyTarget, setReplyTarget] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');

  const backfillTriggeredRef = useRef(false);

  useEffect(() => {
    if (!firebaseUser || !canAccess) return;
    const unsubCust = onSnapshot(
      collection(db, 'customers'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CustomerProfile);
        setCustomers(list);
        setSelectedCustomer((prev) => (prev ? list.find((c) => c.uid === prev.uid) || null : null));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'customers'),
    );
    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
      (snap) => setOrders(snap.docs.map((d) => d.data() as Order)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );
    const unsubTickets = onSnapshot(
      query(collection(db, 'tickets'), orderBy('createdAt', 'desc')),
      (snap) => setTickets(snap.docs.map((d) => d.data() as SupportTicket)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'tickets'),
    );
    const unsubTopups = onSnapshot(
      query(collection(db, 'walletTopups'), orderBy('createdAt', 'desc')),
      (snap) => setWalletTopups(snap.docs.map((d) => d.data() as WalletTopup)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'walletTopups'),
    );
    const unsubClaims = onSnapshot(
      query(collection(db, 'unverifiedPayments'), orderBy('createdAt', 'desc')),
      (snap) => setUnverifiedPayments(snap.docs.map((d) => d.data() as UnverifiedPayment)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'unverifiedPayments'),
    );

    return () => {
      unsubCust();
      unsubOrders();
      unsubTickets();
      unsubTopups();
      unsubClaims();
    };
  }, [firebaseUser, canAccess]);

  // Auto-backfill missing 6-digit Support PINs for existing customers
  useEffect(() => {
    if (!canAccess || backfillTriggeredRef.current || customers.length === 0) return;
    const hasMissingPin = customers.some((c) => !c.supportPin || !/^\d{6}$/.test(c.supportPin));
    if (!hasMissingPin) return;
    backfillTriggeredRef.current = true;
    void adminFetch('/api/admin/customers/backfill-pins', {method: 'POST'}).catch(() => {
      backfillTriggeredRef.current = false;
    });
  }, [customers, canAccess, adminFetch]);

  const customersByUid = useMemo(() => {
    const map = new Map<string, CustomerProfile>();
    for (const c of customers) {
      map.set(c.uid, c);
    }
    return map;
  }, [customers]);

  const customerStats = useMemo(() => {
    const map = new Map<string, {count: number; completed: number; spent: number}>();
    for (const o of orders) {
      const prev = map.get(o.customerUid) || {count: 0, completed: 0, spent: 0};
      prev.count += 1;
      if (o.orderStatus === 'completed') prev.completed += 1;
      if (o.orderStatus !== 'cancelled' && o.orderStatus !== 'expired' && o.paymentStatus !== 'rejected') {
        prev.spent += Number(o.totalAmount || 0);
      }
      map.set(o.customerUid, prev);
    }
    return map;
  }, [orders]);

  const totalActiveWalletBalance = useMemo(
    () => customers.reduce((sum, c) => sum + Number(c.walletBalance || 0), 0),
    [customers],
  );

  const totalCompletedOrders = useMemo(
    () => orders.filter((o) => o.orderStatus === 'completed').length,
    [orders],
  );

  const pendingUnverifiedCount = useMemo(
    () =>
      unverifiedPayments.filter((c) => c.status === 'pending').length +
      walletTopups.filter((t) => t.status === 'pending').length,
    [unverifiedPayments, walletTopups],
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const pin = (c.supportPin || '').toLowerCase();
      const name = (c.displayName || '').toLowerCase();
      const email = (c.email || '').toLowerCase();
      const phone = (c.phone || '').toLowerCase();
      const uid = (c.uid || '').toLowerCase();
      return (
        pin.includes(q) ||
        name.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        uid.includes(q)
      );
    });
  }, [customers, searchQuery]);

  const handleReplyTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget || !adminUser || !canEditCustomer || !replyText.trim()) return;
    try {
      const now = serverTimestamp();
      await updateDoc(doc(db, 'tickets', replyTarget.id), {
        status: 'replied',
        adminReply: replyText.trim().slice(0, 2000),
        repliedBy: adminUser.email,
        updatedAt: now,
      });
      if (replyTarget.customerEmail) {
        void adminFetch('/api/admin/customer-email-event', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            toEmail: replyTarget.customerEmail,
            customerName: replyTarget.customerName,
            subject: `Support Reply: ${replyTarget.subject}`,
            headline: 'Support Ticket Updated',
            message: replyText.trim().slice(0, 1500),
            rows: [
              {label: 'Ticket ID', value: replyTarget.id},
              {label: 'Subject', value: replyTarget.subject},
              ...(replyTarget.orderNumber ? [{label: 'Order', value: replyTarget.orderNumber}] : []),
              {label: 'Replied By', value: adminUser.email},
            ],
          }),
        }).catch(() => null);
      }
      setReplyTarget(null);
      setReplyText('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tickets/${replyTarget.id}`);
    }
  };

  if (!canAccess) {
    return (
      <AdminLayout title="Customers & Trx">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm text-red-600">
          You do not have permission to manage customers or transactions.
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Customers & Trx (কাস্টমার ও ট্রানজেকশন)">
      <div className="space-y-6">
        {/* Top 4 KPI Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Registered Customers</span>
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-extrabold font-display text-slate-900 dark:text-white tabular-nums">
              {customers.length}
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Active Wallet Balance</span>
              <Wallet className="w-4 h-4 text-cyan-600" />
            </div>
            <p className="text-2xl font-extrabold font-display text-cyan-600 dark:text-cyan-400 tabular-nums">
              {formatCurrency(totalActiveWalletBalance)}
            </p>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Completed Orders</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold font-display text-slate-900 dark:text-white tabular-nums">
              {totalCompletedOrders}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setTab('unverified')}
            className="text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-400 p-4 space-y-1 transition-colors cursor-pointer">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Pending / Unverified Trx</span>
              <AlertTriangle
                className={`w-4 h-4 ${
                  pendingUnverifiedCount > 0 ? 'text-amber-500' : 'text-slate-400'
                }`}
              />
            </div>
            <p
              className={`text-2xl font-extrabold font-display tabular-nums ${
                pendingUnverifiedCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-900 dark:text-white'
              }`}>
              {pendingUnverifiedCount}
            </p>
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setTab('customers')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'customers'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}>
              <Users className="w-3.5 h-3.5" /> Customers ({customers.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('unverified')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'unverified'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}>
              <ShieldAlert className="w-3.5 h-3.5" /> Unverified Transactions
              {pendingUnverifiedCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold tabular-nums">
                  {pendingUnverifiedCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('tickets')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === 'tickets'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}>
              <MessageSquare className="w-3.5 h-3.5" /> Support Tickets (
              {tickets.filter((t) => t.status === 'open').length} open)
            </button>
          </div>

          {tab === 'customers' && (
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Support PIN, Name, Email, or Phone..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Customers Table */}
        {tab === 'customers' && (
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            {filteredCustomers.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                {customers.length === 0
                  ? 'No registered customers yet.'
                  : 'No customers match your Support PIN, name, email, or phone search.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">Support PIN</th>
                      <th className="px-4 py-3 font-medium">Tier &amp; Points</th>
                      <th className="px-4 py-3 font-medium">Wallet</th>
                      <th className="px-4 py-3 font-medium">Orders</th>
                      <th className="px-4 py-3 font-medium">Total Spent</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredCustomers.map((c) => {
                      const st = customerStats.get(c.uid) || {count: 0, completed: 0, spent: 0};
                      const tier = (c.tier || 'regular').toUpperCase();
                      return (
                        <tr key={c.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="px-4 py-3">
                            <p className="font-semibold">{c.displayName || 'Customer'}</p>
                            <p className="text-xs text-slate-500">{c.email}</p>
                            {c.phone && (
                              <p className="text-[11px] font-mono text-slate-400">{c.phone}</p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                              <KeyRound className="w-3 h-3 text-cyan-600" />
                              {c.supportPin || '••••••'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                                tier === 'RESELLER'
                                  ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                                  : tier === 'VIP'
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}>
                              {tier}
                            </span>
                            <span className="block text-slate-500 tabular-nums mt-0.5">
                              {(c.loyaltyPoints || 0).toLocaleString()} pts
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-cyan-600 dark:text-cyan-400 tabular-nums">
                            {formatCurrency(c.walletBalance || 0)}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-xs">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {st.completed}
                            </span>{' '}
                            <span className="text-slate-400">/ {st.count}</span>
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums">
                            {formatCurrency(st.spent)}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold">
                            {c.suspended ? (
                              <span className="text-red-600">Suspended</span>
                            ) : (
                              <span className="text-emerald-600">Active</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomer(c)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-cyan-500 text-xs font-semibold cursor-pointer">
                              <Eye className="w-3.5 h-3.5" /> Profile &amp; Wallet
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Unverified Transactions Queue */}
        {tab === 'unverified' && (
          <UnverifiedTrxQueue
            unverifiedPayments={unverifiedPayments}
            walletTopups={walletTopups}
            customersByUid={customersByUid}
            adminFetch={adminFetch}
            onSelectCustomer={(cust) => setSelectedCustomer(cust)}
          />
        )}

        {/* Support Tickets */}
        {tab === 'tickets' && (
          <div className="space-y-3">
            {tickets.length === 0 ? (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
                No customer support tickets yet.
              </div>
            ) : (
              tickets.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">{t.subject}</h3>
                      <p className="text-xs text-slate-500">
                        {t.customerName} ({t.customerEmail})
                        {t.orderNumber && ` · Order ${t.orderNumber}`} ·{' '}
                        <span className="capitalize font-semibold">{t.status}</span>
                      </p>
                    </div>
                    {canEditCustomer && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTarget(t);
                          setReplyText(t.adminReply || '');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                        <Send className="w-3.5 h-3.5" /> Reply
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                    {t.message}
                  </p>
                  {t.adminReply && (
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs">
                      <span className="font-semibold text-blue-600 block mb-0.5">
                        Admin Reply ({t.repliedBy})
                      </span>
                      <p className="text-sm">{t.adminReply}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Customer Detail, Wallet Adjustment & Ledger Modal */}
      {selectedCustomer && adminUser && (
        <CustomerProfileModal
          customer={selectedCustomer}
          orders={orders}
          walletTopups={walletTopups}
          adminEmail={adminUser.email}
          adminRole={adminUser.role}
          canEditCustomer={canEditCustomer}
          canAdjustWallet={canAccess}
          onClose={() => setSelectedCustomer(null)}
          adminFetch={adminFetch}
        />
      )}

      {/* Reply Ticket Modal */}
      {replyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <form
            onSubmit={handleReplyTicket}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold font-display">
                Reply to: {replyTarget.subject}
              </h2>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">{replyTarget.message}</p>
            <textarea
              rows={4}
              required
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Write your official support response..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                Send Reply
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
