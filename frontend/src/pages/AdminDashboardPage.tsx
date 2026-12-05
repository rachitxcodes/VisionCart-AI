import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { analyticsApi } from '../api/analytics';
import { productsApi } from '../api/products';
import {
  RevenueTimelineEntry,
  TimelineRange,
  TopProductEntry,
  SummaryKPIs,
  LowStockAlert,
  Product,
} from '../types';
import { DASHBOARD_TOP_GLOW_URL } from '../components/RoyalVioletSky';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  IndianRupee,
  Receipt,
  ShoppingBag,
  AlertTriangle,
  RefreshCw,
  Plus,
  HelpCircle,
} from 'lucide-react';

const TIMELINE_OPTIONS: Array<{
  key: TimelineRange;
  label: string;
  kpiLabel: string;
  chartSubtitle: string;
  kpiDays: number;
  kpiHours?: number;
}> = [
  { key: '30m', label: '30m', kpiLabel: 'Over the last 6 hours', chartSubtitle: 'Gross revenue in ₹ (30-min buckets, last 6h)', kpiDays: 1, kpiHours: 6 },
  { key: '1h', label: '1h', kpiLabel: 'Over the last 24 hours', chartSubtitle: 'Gross revenue in ₹ (hourly buckets, last 24h)', kpiDays: 1, kpiHours: 24 },
  { key: '6h', label: '6h', kpiLabel: 'Over the last 48 hours', chartSubtitle: 'Gross revenue in ₹ (6-hour buckets, last 48h)', kpiDays: 2, kpiHours: 48 },
  { key: '7d', label: '7d', kpiLabel: 'Over the last 7 days', chartSubtitle: 'Gross revenue in ₹ (daily, last 7d)', kpiDays: 7 },
  { key: '14d', label: '14d', kpiLabel: 'Over the last 14 days', chartSubtitle: 'Gross revenue in ₹ (daily, last 14d)', kpiDays: 14 },
  { key: '30d', label: '30d', kpiLabel: 'Over the last 30 days', chartSubtitle: 'Gross revenue in ₹ (daily, last 30d)', kpiDays: 30 },
];

const PIE_COLORS = ['#9312ff', '#c77dff', '#45b558', '#38bdf8', '#f59e0b', '#ec4899'];

const TOOLTIP_STYLE = {
  backgroundColor: '#0b0812',
  borderColor: 'rgba(147, 18, 255, 0.35)',
  borderRadius: '0.75rem',
  fontSize: '12px',
  color: '#f7f7f8',
};

export const AdminDashboardPage: React.FC = () => {
  const [timeline, setTimeline] = useState<TimelineRange>('30d');
  const [topMetric, setTopMetric] = useState<'qty' | 'revenue'>('qty');
  const [kpis, setKpis] = useState<SummaryKPIs | null>(null);
  const [timelineData, setTimelineData] = useState<RevenueTimelineEntry[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductEntry[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlert[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [restockingId, setRestockingId] = useState<number | null>(null);

  const activeOption = TIMELINE_OPTIONS.find((opt) => opt.key === timeline) || TIMELINE_OPTIONS[5];

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      const [kpiResult, revResult, topResult, lowResult, prodResult] = await Promise.allSettled([
        analyticsApi.getKPIs(activeOption.kpiDays, activeOption.kpiHours),
        analyticsApi.getRevenueTimeline(timeline),
        analyticsApi.getTopProducts(18),
        analyticsApi.getLowStockAlerts(),
        productsApi.list({ limit: 100 }),
      ]);

      if (kpiResult.status === 'fulfilled') {
        setKpis(kpiResult.value);
      } else {
        console.error('Failed to load KPIs:', kpiResult.reason);
      }

      if (revResult.status === 'fulfilled') {
        setTimelineData(revResult.value);
      } else {
        console.warn('Revenue timeline endpoint unavailable, falling back to daily-revenue:', revResult.reason);
        try {
          const dailyFallback = await analyticsApi.getDailyRevenue(activeOption.kpiDays);
          setTimelineData(
            dailyFallback.map((d) => ({
              bucket_start: d.day,
              label: d.day,
              revenue_paise: d.revenue_paise,
              invoice_count: d.invoice_count,
            }))
          );
        } catch (fallbackErr) {
          console.error('Failed to load daily-revenue fallback:', fallbackErr);
        }
      }

      if (topResult.status === 'fulfilled') {
        setTopProducts(topResult.value);
      } else {
        console.error('Failed to load top products:', topResult.reason);
      }

      if (lowResult.status === 'fulfilled') {
        setLowStockAlerts(lowResult.value);
      } else {
        console.error('Failed to load low stock alerts:', lowResult.reason);
      }

      if (prodResult.status === 'fulfilled') {
        setProducts(prodResult.value);
      } else {
        console.error('Failed to load products for inventory analytics:', prodResult.reason);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [timeline]);

  const handleQuickRestock = async (productId: number) => {
    try {
      setRestockingId(productId);
      await productsApi.adjustStock(productId, {
        action: 'ADD',
        quantity: 10,
        reason: 'QUICK_RESTOCK_DASHBOARD',
      });
      const [updatedLow, updatedProds] = await Promise.allSettled([
        analyticsApi.getLowStockAlerts(),
        productsApi.list({ limit: 100 }),
      ]);
      if (updatedLow.status === 'fulfilled') setLowStockAlerts(updatedLow.value);
      if (updatedProds.status === 'fulfilled') setProducts(updatedProds.value);
    } catch (err) {
      console.error('Failed to quick restock:', err);
      alert('Failed to restock item.');
    } finally {
      setRestockingId(null);
    }
  };

  const formatRupees = (paise: number) => {
    return (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });
  };

  const formatBucketLabel = (bucketIso: string) => {
    const dt = new Date(bucketIso);
    if (Number.isNaN(dt.getTime())) return bucketIso;
    if (timeline === '30m' || timeline === '1h') {
      return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    if (timeline === '6h') {
      return `${dt.toLocaleDateString([], { day: '2-digit', month: 'short' })} ${dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}`;
    }
    return dt.toLocaleDateString([], { month: '2-digit', day: '2-digit' });
  };

  const chartData = timelineData.map((d) => ({
    date: formatBucketLabel(d.bucket_start),
    revenue: Math.round(d.revenue_paise / 100),
    invoices: d.invoice_count,
  }));

  const topProductsChartData = topProducts.slice(0, 6).map((p) => ({
    name: p.product_name.length > 14 ? p.product_name.slice(0, 14) + '...' : p.product_name,
    qty: p.total_qty,
    revenue: Math.round(p.total_revenue_paise / 100),
  }));

  // Pie 1: Revenue Share by Product (top 5 + Others)
  const productRevenuePieData = (() => {
    const sorted = [...topProducts].sort((a, b) => b.total_revenue_paise - a.total_revenue_paise);
    const top5 = sorted.slice(0, 5).map((p, idx) => ({
      name: p.product_name,
      value: Math.round(p.total_revenue_paise / 100),
      qty: p.total_qty,
      color: PIE_COLORS[idx % PIE_COLORS.length],
    }));
    const othersPaise = sorted.slice(5).reduce((sum, p) => sum + p.total_revenue_paise, 0);
    const othersQty = sorted.slice(5).reduce((sum, p) => sum + p.total_qty, 0);
    if (othersPaise > 0) {
      top5.push({
        name: 'Others',
        value: Math.round(othersPaise / 100),
        qty: othersQty,
        color: PIE_COLORS[5],
      });
    }
    return top5.filter((d) => d.value > 0);
  })();
  const totalProductPieRevenue = productRevenuePieData.reduce((s, d) => s + d.value, 0);

  // Pie 2: Sales by Category (join topProducts with products by product_id)
  const categoryPieData = (() => {
    const catById = new Map<number, string>();
    products.forEach((p) => catById.set(p.id, p.category || 'General'));
    const agg = new Map<string, { revenue: number; qty: number }>();
    topProducts.forEach((tp) => {
      const cat = catById.get(tp.product_id) || 'General';
      const prev = agg.get(cat) || { revenue: 0, qty: 0 };
      agg.set(cat, {
        revenue: prev.revenue + Math.round(tp.total_revenue_paise / 100),
        qty: prev.qty + tp.total_qty,
      });
    });
    return Array.from(agg.entries())
      .map(([name, vals], idx) => ({
        name,
        value: vals.revenue,
        qty: vals.qty,
        color: PIE_COLORS[idx % PIE_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  })();
  const totalCategoryRevenue = categoryPieData.reduce((s, d) => s + d.value, 0);

  // Pie 3: Inventory Stock Health across active SKUs
  const activeProducts = products.filter((p) => p.is_active);
  const stockHealthData = (() => {
    let healthy = 0;
    let low = 0;
    let out = 0;
    activeProducts.forEach((p) => {
      if (p.stock <= 0) out += 1;
      else if (p.stock <= p.reorder_level) low += 1;
      else healthy += 1;
    });
    return [
      { name: 'Healthy Stock', value: healthy, color: '#45b558' },
      { name: 'Low Stock', value: low, color: '#f59e0b' },
      { name: 'Out of Stock', value: out, color: '#f03b2a' },
    ].filter((d) => d.value > 0);
  })();
  const totalStockValuePaise = activeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.stock) * p.price_paise,
    0
  );

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="rv-display-font text-2xl sm:text-3xl font-bold tracking-tight text-[#f7f7f8]">
            Analytics & Performance
          </h1>
          <p className="text-xs text-[#b8b5c0] mt-1">
            Real-time financial performance, product velocity, and automated stock alerts
          </p>
        </div>

        {/* Date Filter & Refresh */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-[#0e0a18] border border-white/10 rounded-full p-1 flex flex-wrap gap-0.5">
            {TIMELINE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setTimeline(opt.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  timeline === opt.key
                    ? 'rv-btn-primary text-white'
                    : 'text-[#b8b5c0] hover:text-[#f7f7f8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            onClick={fetchDashboardData}
            disabled={isLoading}
            className="p-2 bg-[#0e0a18] hover:bg-[#191229] border border-white/10 rounded-full text-[#b8b5c0] hover:text-[#f7f7f8] transition-colors disabled:opacity-50"
            title="Refresh Dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <Link
            to="/guide#guide-9"
            className="p-2 bg-[#0e0a18] hover:bg-[#191229] border border-white/10 rounded-full text-[#b8b5c0] hover:text-[#c77dff] transition-colors"
            title="Analytics Dashboard Help Guide"
          >
            <HelpCircle className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Main Glass Container with Top Glow Strip */}
      <div className="rv-glass rv-top-glow-line relative rounded-[14px] p-5 sm:p-6 space-y-6 overflow-hidden">
        <img
          src={DASHBOARD_TOP_GLOW_URL}
          alt=""
          aria-hidden="true"
          className="pointer-events-none select-none absolute top-0 left-1/2 -translate-x-1/2 w-[90%] h-[24px] object-cover"
          style={{ mixBlendMode: 'screen' }}
        />

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rv-card rounded-2xl p-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#b8b5c0]">
                Revenue generated
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#45b558]/10 text-[#45b558] flex items-center justify-center border border-[#45b558]/30">
                <IndianRupee className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-semibold text-[#f7f7f8] tabular-nums">
                {kpis ? formatRupees(kpis.total_revenue_paise) : '...'}
              </span>
              <span className="text-xs font-semibold text-[#45b558]">+12.5%</span>
            </div>
            <span className="block text-[11px] text-[#b8b5c0] mt-1">
              {activeOption.kpiLabel}
            </span>
          </div>

          <div className="rv-card rounded-2xl p-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#b8b5c0]">
                Invoices Issued
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#9312ff]/15 text-[#c77dff] flex items-center justify-center border border-[#9312ff]/35">
                <Receipt className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-semibold text-[#f7f7f8] tabular-nums">
                {kpis ? kpis.invoice_count.toLocaleString() : '...'}
              </span>
              <span className="block text-[11px] text-[#b8b5c0] mt-1">
                Completed checkouts
              </span>
            </div>
          </div>

          <div className="rv-card rounded-2xl p-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#b8b5c0]">
                Average Basket Value
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#9312ff]/15 text-[#c77dff] flex items-center justify-center border border-[#9312ff]/35">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-semibold text-[#f7f7f8] tabular-nums">
                {kpis ? formatRupees(kpis.avg_basket_value_paise) : '...'}
              </span>
              <span className="block text-[11px] text-[#b8b5c0] mt-1">
                Per customer receipt
              </span>
            </div>
          </div>

          <div className="rv-card rounded-2xl p-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#b8b5c0]">
                Low-Stock Alerts
              </span>
              <div className="w-9 h-9 rounded-xl bg-[#f03b2a]/10 text-[#f03b2a] flex items-center justify-center border border-[#f03b2a]/30">
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-2xl font-semibold text-[#f03b2a] tabular-nums">
                {lowStockAlerts.length}
              </span>
              <span className="block text-[11px] text-[#b8b5c0] mt-1">
                Items at/below reorder limit
              </span>
            </div>
          </div>
        </div>

        {/* Visualizations Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Dynamics of sales (Violet AreaChart) */}
          <div className="lg:col-span-7 rv-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Dynamics of sales</h3>
                <p className="text-xs text-[#b8b5c0]">{activeOption.chartSubtitle}</p>
              </div>
              <div className="bg-black/50 border border-white/10 rounded-full p-0.5 flex flex-wrap gap-0.5">
                {TIMELINE_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setTimeline(opt.key)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                      timeline === opt.key
                        ? 'rv-btn-primary text-white'
                        : 'text-[#b8b5c0] hover:text-[#f7f7f8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#a020ff" stopOpacity={0.48} />
                      <stop offset="95%" stopColor="#9312ff" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#b8b5c0" fontSize={11} />
                  <YAxis stroke="#b8b5c0" fontSize={11} tickFormatter={(val) => `₹${val}`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b0812',
                      borderColor: 'rgba(147, 18, 255, 0.35)',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: '#f7f7f8',
                    }}
                    formatter={(value: any, _name: any, item: any) => [
                      `₹${Number(value).toLocaleString()} (${item?.payload?.invoices ?? 0} orders)`,
                      'Revenue',
                    ]}
                    labelFormatter={(label) => `Time: ${label}`}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#a020ff"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#revenueGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Selling Products (BarChart) */}
          <div className="lg:col-span-5 rv-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Top Selling Products</h3>
                <p className="text-xs text-[#b8b5c0]">
                  {topMetric === 'qty' ? 'Highest quantity sold' : 'Highest gross revenue (₹)'}
                </p>
              </div>
              <div className="bg-black/50 border border-white/10 rounded-full p-0.5 flex gap-0.5">
                <button
                  onClick={() => setTopMetric('qty')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                    topMetric === 'qty'
                      ? 'rv-btn-primary text-white'
                      : 'text-[#b8b5c0] hover:text-[#f7f7f8]'
                  }`}
                >
                  Units
                </button>
                <button
                  onClick={() => setTopMetric('revenue')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                    topMetric === 'revenue'
                      ? 'rv-btn-primary text-white'
                      : 'text-[#b8b5c0] hover:text-[#f7f7f8]'
                  }`}
                >
                  Revenue
                </button>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProductsChartData} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#b8b5c0" fontSize={10} />
                  <YAxis
                    stroke="#b8b5c0"
                    fontSize={11}
                    tickFormatter={(val) => (topMetric === 'revenue' ? `₹${val}` : `${val}`)}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val: any, name: any) => [
                      name === 'qty' ? `${val} units` : `₹${Number(val).toLocaleString('en-IN')}`,
                      name === 'qty' ? 'Units Sold' : 'Revenue',
                    ]}
                  />
                  <Bar
                    dataKey={topMetric}
                    fill={topMetric === 'qty' ? '#9312ff' : '#c77dff'}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Breakdown Pie Charts Row (3 balanced 4-col cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Revenue Share by Product */}
          <div className="lg:col-span-4 rv-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Revenue Share</h3>
                <p className="text-xs text-[#b8b5c0]">Top SKUs contribution to sales</p>
              </div>
              <span className="text-xs font-semibold text-[#c77dff] tabular-nums">
                ₹{totalProductPieRevenue.toLocaleString('en-IN')}
              </span>
            </div>

            {productRevenuePieData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-[#b8b5c0]">
                No product sales recorded yet.
              </div>
            ) : (
              <>
                <div className="h-48 w-full relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={productRevenuePieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={74}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {productRevenuePieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(val: any, _name: any, item: any) => [
                          `₹${Number(val).toLocaleString('en-IN')} (${item?.payload?.qty ?? 0} units)`,
                          item?.payload?.name,
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-2 space-y-1.5">
                  {productRevenuePieData.map((item) => {
                    const pct = totalProductPieRevenue > 0 ? Math.round((item.value / totalProductPieRevenue) * 100) : 0;
                    return (
                      <div key={item.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="text-[#f7f7f8] truncate">{item.name}</span>
                        </div>
                        <span className="text-[#b8b5c0] tabular-nums shrink-0 ml-2">
                          ₹{item.value.toLocaleString('en-IN')} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Sales by Category */}
          <div className="lg:col-span-4 rv-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Category Mix</h3>
                <p className="text-xs text-[#b8b5c0]">Revenue split across store categories</p>
              </div>
              <span className="text-xs font-semibold text-[#c77dff] tabular-nums">
                {categoryPieData.length} {categoryPieData.length === 1 ? 'category' : 'categories'}
              </span>
            </div>

            {categoryPieData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-[#b8b5c0]">
                No category sales recorded yet.
              </div>
            ) : (
              <>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryPieData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={74}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {categoryPieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(val: any, _name: any, item: any) => [
                          `₹${Number(val).toLocaleString('en-IN')} (${item?.payload?.qty ?? 0} units)`,
                          item?.payload?.name,
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-2 space-y-1.5">
                  {categoryPieData.map((item) => {
                    const pct = totalCategoryRevenue > 0 ? Math.round((item.value / totalCategoryRevenue) * 100) : 0;
                    return (
                      <div key={item.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="text-[#f7f7f8] truncate">{item.name}</span>
                        </div>
                        <span className="text-[#b8b5c0] tabular-nums shrink-0 ml-2">
                          {pct}% · {item.qty} units
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Inventory Stock Health */}
          <div className="lg:col-span-4 rv-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Inventory Health</h3>
                <p className="text-xs text-[#b8b5c0]">Active SKU stock status & valuation</p>
              </div>
              <span className="text-xs font-semibold text-[#45b558] tabular-nums">
                {formatRupees(totalStockValuePaise)}
              </span>
            </div>

            {stockHealthData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-[#b8b5c0]">
                Inventory data unavailable.
              </div>
            ) : (
              <>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stockHealthData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={74}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {stockHealthData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={(val: any, name: any) => [`${val} SKUs`, name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-2 space-y-1.5">
                  {stockHealthData.map((item) => {
                    const pct = activeProducts.length > 0 ? Math.round((item.value / activeProducts.length) * 100) : 0;
                    return (
                      <div key={item.name} className="flex items-center justify-between text-xs">
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="text-[#f7f7f8] truncate">{item.name}</span>
                        </div>
                        <span className="text-[#b8b5c0] tabular-nums shrink-0 ml-2">
                          {item.value} SKUs ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                  <div className="pt-1 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#b8b5c0]">
                    <span>Total active catalog</span>
                    <span className="text-[#f7f7f8] font-medium tabular-nums">{activeProducts.length} SKUs</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Low-Stock Alerts Section */}
        <div className="rv-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#f03b2a]/10 text-[#f03b2a] flex items-center justify-center border border-[#f03b2a]/30">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Critical Low-Stock Alerts</h3>
                <p className="text-xs text-[#b8b5c0]">Products requiring immediate warehouse reorder</p>
              </div>
            </div>
            <span className="text-xs text-[#b8b5c0]">
              {lowStockAlerts.length} items flagged
            </span>
          </div>

          {lowStockAlerts.length === 0 ? (
            <div className="p-8 text-center text-[#b8b5c0] bg-black/40 rounded-xl border border-white/[0.06]">
              <p className="text-sm font-semibold text-[#45b558]">All inventory levels healthy</p>
              <p className="text-xs mt-1">No products are currently at or below reorder limits.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {lowStockAlerts.map((prod) => (
                <div
                  key={prod.id}
                  className="bg-black/50 border border-[#f03b2a]/25 rounded-xl p-4 flex items-center justify-between gap-3 hover:border-[#f03b2a]/50 transition-colors"
                >
                  <div>
                    <div className="flex items-center space-x-1.5">
                      <span className="font-semibold text-[#f7f7f8] text-xs">{prod.name}</span>
                      <span className="text-[10px] text-[#b8b5c0] font-mono">({prod.sku})</span>
                    </div>
                    <div className="mt-1 flex items-center space-x-2 text-[11px]">
                      <span className="text-[#f03b2a] font-semibold">Stock: {prod.stock}</span>
                      <span className="text-[#b8b5c0]">/ Limit: {prod.reorder_level}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleQuickRestock(prod.id)}
                    disabled={restockingId === prod.id}
                    className="px-3 py-1.5 bg-[#f03b2a]/15 hover:bg-[#f03b2a]/25 border border-[#f03b2a]/40 text-[#f7f7f8] rounded-full text-xs font-medium flex items-center space-x-1 transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{restockingId === prod.id ? 'Adding...' : '+10 Restock'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
