import { useMemo, useState } from 'react';
import { ClipboardList, Banknote, MapPin, PackageCheck, Truck, Wallet } from 'lucide-react';
import { BranchInfo, OrderRecord, StatsPeriod, Wilaya } from '../types/menu';
import {
  computeWilayaOrderStats,
  filterOrdersByPeriod,
  resolveOrderWilayaId,
} from '../utils/analytics';
import { formatPrice } from '../utils/cart';
import { AdminOrdersList } from './AdminOrdersList';

interface AdminRevenueTabProps {
  wilayas: Wilaya[];
  branches: BranchInfo[];
  orders: OrderRecord[];
  onDeleteOrder: (orderId: string) => void | Promise<void>;
  onRefreshOrders?: () => void | Promise<void>;
}

const PERIOD_OPTIONS: { id: StatsPeriod; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'آخر 7 أيام' },
  { id: 'month', label: 'آخر 30 يوماً' },
];

export function AdminRevenueTab({
  wilayas,
  branches,
  orders,
  onDeleteOrder,
  onRefreshOrders,
}: AdminRevenueTabProps) {
  const [period, setPeriod] = useState<StatsPeriod>('all');
  const [selectedWilayaId, setSelectedWilayaId] = useState<string>('all');

  const stats = useMemo(
    () => computeWilayaOrderStats(orders, branches, wilayas, selectedWilayaId, period),
    [orders, branches, wilayas, selectedWilayaId, period]
  );

  const scopedOrders = useMemo(() => {
    const byPeriod = filterOrdersByPeriod(orders, period);
    if (selectedWilayaId === 'all') return byPeriod;
    return byPeriod.filter((o) => resolveOrderWilayaId(o, branches, wilayas) === selectedWilayaId);
  }, [orders, branches, wilayas, selectedWilayaId, period]);

  const isFiltered = selectedWilayaId !== 'all';

  return (
    <div className="space-y-5" data-testid="admin-revenue-tab">
      {/* Header + Wilaya Filter + Period Filter */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-black text-[#f7e300]">ملخص المداخيل والأرباح</h3>
          <div className="inline-flex rounded-lg border border-white/10 bg-[#101010] p-0.5">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  period === opt.id
                    ? 'bg-[#f7e300] text-[#0a0a0a]'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#141414] px-3.5 py-2.5">
          <label
            htmlFor="revenue-wilaya-select"
            className="inline-flex items-center gap-2 text-xs font-black text-white"
          >
            <MapPin className="h-4 w-4 text-[#f7e300] shrink-0" aria-hidden="true" />
            <span>فلترة حسب الولاية</span>
          </label>
          <select
            id="revenue-wilaya-select"
            data-testid="revenue-wilaya-select"
            value={selectedWilayaId}
            onChange={(e) => setSelectedWilayaId(e.target.value)}
            className="w-full sm:w-64 rounded-lg border border-[#f7e300]/50 bg-[#0f0f0f] px-3 py-1.5 text-xs font-black text-white focus:border-[#f7e300] focus:outline-none cursor-pointer"
          >
            <option value="all">كل الولايات (الإجمالي العام)</option>
            {stats.wilayas.map((w) => (
              <option key={w.wilayaId} value={w.wilayaId}>
                ولاية {w.wilayaName} ({formatPrice(w.totalRevenue)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Grand Total Banner when viewing a single Wilaya so overall combined total stays visible */}
      {isFiltered && (
        <div
          data-testid="revenue-grand-total-bar"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#111111] px-4 py-2.5 text-xs"
        >
          <span className="font-bold text-neutral-300">
            الإجمالي العام لجميع الولايات ({stats.global.totalOrders} طلب):
          </span>
          <span className="font-latin text-sm font-black text-[#f7e300] tabular-nums">
            {formatPrice(stats.global.totalRevenue)}
          </span>
        </div>
      )}

      {/* Scoped Totals (All Wilayas OR Selected Wilaya) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#f7e300]/45 bg-[#1b1808] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-[#f7e300]">
            <span>
              {isFiltered
                ? `مداخيل ولاية ${stats.filtered.wilayaName}`
                : 'الإجمالي العام للمداخيل'}
            </span>
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </div>
          <p
            className="font-latin text-2xl font-black text-white tabular-nums"
            data-testid="revenue-global-total"
          >
            {formatPrice(stats.filtered.totalRevenue)}
          </p>
          <p className="text-[11px] text-neutral-400">
            {isFiltered ? 'مجموع فروع الولاية المختارة' : 'الوجبات + التوصيلات لكل الولايات'}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-300">
            <span>مداخيل الوجبات</span>
            <Banknote className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
          </div>
          <p
            className="font-latin text-2xl font-black text-[#f7e300] tabular-nums"
            data-testid="revenue-global-meals"
          >
            {formatPrice(stats.filtered.mealsRevenue)}
          </p>
          <p className="text-[11px] text-neutral-400">صافي المبيعات بدون توصيل</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-300">
            <span>أموال التوصيلات</span>
            <Truck className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
          </div>
          <p
            className="font-latin text-2xl font-black text-emerald-400 tabular-nums"
            data-testid="revenue-global-delivery"
          >
            {formatPrice(stats.filtered.deliveryRevenue)}
          </p>
          <p className="text-[11px] text-neutral-400">مجموع رسوم التوصيل المحصّلة</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-neutral-300">
            <span>عدد الطلبات</span>
            <PackageCheck className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
          </div>
          <p
            className="font-latin text-2xl font-black text-white tabular-nums"
            data-testid="revenue-global-orders"
          >
            {stats.filtered.totalOrders}
          </p>
          <p className="text-[11px] text-neutral-400 tabular-nums">
            متوسط الطلب: {formatPrice(stats.filtered.avgOrderValue)}
          </p>
        </div>
      </div>

      {/* Per-Wilaya summary cards when viewing ALL */}
      {!isFiltered && stats.wilayas.length > 0 && (
        <section className="space-y-3" data-testid="revenue-wilayas-section">
          <h4 className="text-sm font-black text-white">
            مداخيل كل ولاية ({stats.wilayas.length})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {stats.wilayas.map((w) => (
              <button
                key={w.wilayaId}
                type="button"
                data-testid={`revenue-wilaya-card-${w.wilayaId}`}
                onClick={() => setSelectedWilayaId(w.wilayaId)}
                className="text-right rounded-xl border border-white/10 bg-[#161616] p-3.5 space-y-2.5 hover:border-[#f7e300]/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-white truncate">ولاية {w.wilayaName}</p>
                    <p className="text-[11px] text-neutral-400 tabular-nums">
                      {w.branchesCount} فرع · {w.ordersCount} طلب
                    </p>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="font-latin text-sm font-black text-[#f7e300] tabular-nums">
                      {formatPrice(w.totalRevenue)}
                    </p>
                    <p className="text-[10px] font-bold text-neutral-400 tabular-nums">
                      {w.revenueSharePct}% من الإجمالي
                    </p>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0f0f0f]">
                  <div
                    className="h-full rounded-full bg-[#f7e300]"
                    style={{ width: `${w.revenueSharePct}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Per-branch revenue breakdown */}
      <section className="space-y-3">
        <h4 className="text-sm font-black text-white">
          {isFiltered
            ? `فروع ولاية ${stats.filtered.wilayaName} (${stats.filtered.branches.length})`
            : `تفاصيل مداخيل كل فرع (${stats.filtered.branches.length})`}
        </h4>

        {stats.filtered.branches.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/15 bg-[#101010] p-5 text-center text-xs text-neutral-400">
            لا توجد فروع مضافة لهذه الولاية بعد.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {stats.filtered.branches.map((branch) => (
              <div
                key={branch.branchId}
                data-testid={`revenue-branch-card-${branch.branchId}`}
                className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-white truncate">{branch.branchName}</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
                      {!isFiltered ? `ولاية ${branch.wilayaName} · ` : ''}
                      {branch.ordersCount} طلب · متوسط {formatPrice(branch.avgOrderValue)}
                    </p>
                  </div>
                  <span className="rounded-lg bg-[#f7e300] px-2.5 py-1 font-latin text-xs font-black text-[#0a0a0a] tabular-nums shrink-0">
                    {branch.revenueSharePct}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-[#111111] p-2">
                    <p className="text-[10px] font-bold text-neutral-400">إجمالي الدخل</p>
                    <p className="font-latin text-xs sm:text-sm font-black text-[#f7e300] tabular-nums mt-0.5">
                      {formatPrice(branch.totalRevenue)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#111111] p-2">
                    <p className="text-[10px] font-bold text-neutral-400">الوجبات</p>
                    <p className="font-latin text-xs sm:text-sm font-black text-white tabular-nums mt-0.5">
                      {formatPrice(branch.mealsRevenue)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#111111] p-2">
                    <p className="text-[10px] font-bold text-neutral-400">التوصيلات</p>
                    <p className="font-latin text-xs sm:text-sm font-black text-emerald-400 tabular-nums mt-0.5">
                      {formatPrice(branch.deliveryRevenue)}
                    </p>
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-[#0f0f0f]">
                  <div
                    className="h-full rounded-full bg-[#f7e300] transition-all duration-300"
                    style={{ width: `${branch.revenueSharePct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Scoped Orders Log for Deleting Unpaid/Canceled Orders Directly From Revenue */}
      <section className="space-y-3">
        <h4 className="inline-flex items-center gap-2 text-sm font-black text-white">
          <ClipboardList className="h-4 w-4 text-[#f7e300]" aria-hidden="true" />
          <span>
            {isFiltered
              ? `طلبات ولاية ${stats.filtered.wilayaName} (${scopedOrders.length})`
              : `آخر الطلبات المسجّلة (${scopedOrders.length})`}
          </span>
        </h4>
        <AdminOrdersList
          orders={scopedOrders}
          emptyMessage="لا توجد طلبات مسجلة في هذه الفترة بعد."
          onDeleteOrder={onDeleteOrder}
          onRefreshOrders={onRefreshOrders}
          testIdPrefix="revenue-orders"
        />
      </section>
    </div>
  );
}
