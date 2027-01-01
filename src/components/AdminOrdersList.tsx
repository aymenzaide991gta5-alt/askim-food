import { useMemo, useState } from 'react';
import { Flame, Phone, RefreshCw, Search, Trash2 } from 'lucide-react';
import { OrderRecord } from '../types/menu';
import { formatRelativeArabicDate } from '../utils/analytics';
import {
  extractSauceFromAddress,
  formatPrice,
  getSaucePreferenceShortLabel,
} from '../utils/cart';

interface AdminOrdersListProps {
  orders: OrderRecord[];
  emptyMessage: string;
  onDeleteOrder: (orderId: string) => void | Promise<void>;
  onRefreshOrders?: () => void | Promise<void>;
  testIdPrefix?: string;
}

export function AdminOrdersList({
  orders,
  emptyMessage,
  onDeleteOrder,
  onRefreshOrders,
  testIdPrefix = 'admin-orders',
}: AdminOrdersListProps) {
  const [search, setSearch] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    if (!q) return orders;
    return orders.filter((o) => {
      const phoneDigits = (o.customerPhone || '').replace(/\D/g, '');
      return (
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (digits.length >= 3 && phoneDigits.includes(digits)) ||
        o.branchName.toLowerCase().includes(q) ||
        (o.wilayaName ?? '').toLowerCase().includes(q) ||
        (o.zoneName ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, search]);

  async function handleConfirmDelete(orderId: string) {
    setDeletingId(orderId);
    try {
      await onDeleteOrder(orderId);
    } finally {
      setDeletingId(null);
      setConfirmingId(null);
    }
  }

  async function handleRefresh() {
    if (!onRefreshOrders || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshOrders();
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div className="space-y-3" data-testid={`${testIdPrefix}-list`}>
      {/* Search + Refresh bar */}
      <div className="flex flex-wrap items-center gap-2">
        {orders.length > 0 && (
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid={`${testIdPrefix}-search`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث برقم الهاتف أو اسم الزبون أو الفرع..."
              className="w-full rounded-lg border border-white/15 bg-[#121212] pr-9 pl-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-[#f7e300] focus:outline-none"
            />
          </div>
        )}
        {onRefreshOrders && (
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            data-testid={`${testIdPrefix}-refresh-btn`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#161616] px-3 py-2 text-xs font-bold text-neutral-200 hover:border-[#f7e300] hover:text-[#f7e300] disabled:opacity-60 cursor-pointer shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>تحديث الطلبات</span>
          </button>
        )}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
          {search.trim() ? 'لا توجد طلبات مطابقة لنتيجة البحث.' : emptyMessage}
        </div>
      ) : (
        <div className="max-h-96 overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-[#1a1a1a] px-4">
          {filteredOrders.map((order) => {
            const { cleanAddress, sauceLabel: extractedSauce } = extractSauceFromAddress(
              order.address
            );
            const sauceLabel =
              getSaucePreferenceShortLabel(order.saucePreference) || extractedSauce;
            const isConfirming = confirmingId === order.id;
            const isDeleting = deletingId === order.id;

            return (
              <div
                key={order.id}
                data-testid={`${testIdPrefix}-row-${order.id}`}
                className="py-3 flex flex-col gap-2 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-black text-white">{order.customerName}</span>
                      <span className="text-[#f7e300] font-bold">{order.branchName}</span>
                      {order.wilayaName && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-neutral-200">
                          {order.wilayaName}
                        </span>
                      )}
                      {order.zoneName && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          {order.zoneName}
                        </span>
                      )}
                      {sauceLabel && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#f7e300]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#f7e300]">
                          <Flame className="h-2.5 w-2.5" aria-hidden="true" />
                          <span>{sauceLabel}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-300">
                      <span className="inline-flex items-center gap-1 font-latin font-bold text-white" dir="ltr">
                        <Phone className="h-3 w-3 text-[#f7e300]" aria-hidden="true" />
                        {order.customerPhone}
                      </span>
                      {cleanAddress && (
                        <span className="text-neutral-400 truncate max-w-[260px]">
                          {cleanAddress}
                        </span>
                      )}
                    </div>

                    <p className="text-neutral-300 leading-relaxed">
                      {order.items.map((i) => `${i.qty}× ${i.ar}`).join('، ')}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="text-left">
                      <p className="font-latin text-sm font-black text-[#f7e300] tabular-nums">
                        {formatPrice(order.total)}
                      </p>
                      <p className="text-[10px] text-neutral-400 tabular-nums">
                        وجبات {formatPrice(order.subtotal)} · توصيل {formatPrice(order.deliveryFee)}
                      </p>
                      <p className="text-[10px] text-neutral-500">
                        {formatRelativeArabicDate(order.createdAt)}
                      </p>
                    </div>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isDeleting}
                          data-testid={`${testIdPrefix}-confirm-delete-${order.id}`}
                          onClick={() => void handleConfirmDelete(order.id)}
                          className="rounded-md bg-red-600 px-2.5 py-1 text-[10px] font-black text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
                        >
                          {isDeleting ? 'جاري الحذف...' : 'تأكيد الحذف'}
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmingId(null)}
                          className="rounded-md border border-white/15 px-2 py-1 text-[10px] font-bold text-neutral-300 hover:text-white cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`${testIdPrefix}-delete-${order.id}`}
                        onClick={() => setConfirmingId(order.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-500/35 bg-red-950/35 px-2.5 py-1 text-[10px] font-bold text-red-200 hover:border-red-400 hover:bg-red-900/50 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        <span>حذف الطلب</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
