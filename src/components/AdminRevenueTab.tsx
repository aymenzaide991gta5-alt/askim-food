import { useMemo, useState } from 'react';
import { Banknote, PackageCheck, Truck, Wallet } from 'lucide-react';
import { BranchInfo, OrderRecord, StatsPeriod } from '../types/menu';
import { computeOrderStats } from '../utils/analytics';
import { formatPrice } from '../utils/cart';

interface AdminRevenueTabProps {
  branches: BranchInfo[];
  orders: OrderRecord[];
}

const PERIOD_OPTIONS: { id: StatsPeriod; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'آخر 7 أيام' },
  { id: 'month', label: 'آخر 30 يوماً' },
];

export function AdminRevenueTab({ branches, orders }: AdminRevenueTabProps) {
  const [period, setPeriod] = useState<StatsPeriod>('all');

  const stats = useMemo(
    () => computeOrderStats(orders, branches, period),
    [orders, branches, period]
  );

  return (
    <div className="space-y-6" data-testid="admin-revenue-tab">
      {/* Period filter */}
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

      {/* Global Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-[#f7e300]/45 bg-[#1b1808] p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-[#f7e300]">
            <span>إجمالي المداخيل</span>
            <Wallet className="h-4 w-4" aria-hidden="true" />
          </div>
          <p
            className="font-latin text-2xl font-black text-white tabular-nums"
            data-testid="revenue-global-total"
          >
            {formatPrice(stats.totalRevenue)}
          </p>
          <p className="text-[11px] text-neutral-400">الوجبات + التوصيلات لكل الفروع</p>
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
            {formatPrice(stats.mealsRevenue)}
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
            {formatPrice(stats.deliveryRevenue)}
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
            {stats.totalOrders}
          </p>
          <p className="text-[11px] text-neutral-400 tabular-nums">
            متوسط الطلب: {formatPrice(stats.avgOrderValue)}
          </p>
        </div>
      </div>

      {/* Per-branch revenue breakdown */}
      <section className="space-y-3">
        <h4 className="text-sm font-black text-white">
          تفاصيل مداخيل كل فرع ({stats.branches.length})
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {stats.branches.map((branch) => (
            <div
              key={branch.branchId}
              data-testid={`revenue-branch-card-${branch.branchId}`}
              className="rounded-xl border border-white/10 bg-[#1a1a1a] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-black text-white truncate">{branch.branchName}</p>
                  <p className="text-[11px] text-neutral-400 mt-0.5 tabular-nums">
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
      </section>
    </div>
  );
}
