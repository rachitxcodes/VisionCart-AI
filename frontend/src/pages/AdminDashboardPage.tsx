import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { analyticsApi } from '../api/analytics';
import { productsApi } from '../api/products';
import { DailyRevenueEntry, TopProductEntry, SummaryKPIs, LowStockAlert } from '../types';
import { DASHBOARD_TOP_GLOW_URL } from '../components/RoyalVioletSky';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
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

export const AdminDashboardPage: React.FC = () => {
  const [days, setDays] = useState<number>(30);
  const [kpis, setKpis] = useState<SummaryKPIs | null>(null);
  const [dailyRevenue, setDailyRevenue] = useState<DailyRevenueEntry[]>([]);
  const [topProducts, setTopProducts] = useState<TopProductEntry[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlert[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [restockingId, setRestockingId] = useState<number | null>(null);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      const [kpiRes, revRes, topRes, lowRes] = await Promise.all([
        analyticsApi.getKPIs(days),
        analyticsApi.getDailyRevenue(days),
        analyticsApi.getTopProducts(6),
        analyticsApi.getLowStockAlerts(),
      ]);

      setKpis(kpiRes);
      setDailyRevenue(revRes);
      setTopProducts(topRes);
      setLowStockAlerts(lowRes);
    } catch (err) {
      console.error('Failed to load analytics dashboard data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [days]);

  const handleQuickRestock = async (productId: number) => {
    try {
      setRestockingId(productId);
      await productsApi.adjustStock(productId, {
        action: 'ADD',
        quantity: 10,
        reason: 'QUICK_RESTOCK_DASHBOARD',
      });
      const updatedLow = await analyticsApi.getLowStockAlerts();
      setLowStockAlerts(updatedLow);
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

  const chartData = dailyRevenue.map((d) => ({
    date: d.day.slice(5),
    revenue: Math.round(d.revenue_paise / 100),
    invoices: d.invoice_count,
  }));

  const topProductsChartData = topProducts.map((p) => ({
    name: p.product_name.length > 14 ? p.product_name.substring(0, 14) + '...' : p.product_name,
    qty: p.total_qty,
    revenue: Math.round(p.total_revenue_paise / 100),
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="rv-display-font text-2xl sm:text-3xl font-bold tracking-tight text-[#f7f7f8]">
            Analytics & Performance
          </h1>
          <p className="text-xs text-[#8b8988] mt-1">
            Real-time financial performance, product velocity, and automated stock alerts
          </p>
        </div>

        {/* Date Filter & Refresh */}
        <div className="flex items-center space-x-2">
          <div className="bg-[#0e0a18] border border-white/10 rounded-full p-1 flex">
            {[7, 14, 30].map((d) => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3.5 py-1 rounded-full text-xs font-medium transition-colors ${
                  days === d
                    ? 'rv-btn-primary text-white'
                    : 'text-[#8b8988] hover:text-[#f7f7f8]'
                }`}
              >
                Last {d}d
              </button>
            ))}
          </div>

          <button
            onClick={fetchDashboardData}
            disabled={isLoading}
            className="p-2 bg-[#0e0a18] hover:bg-[#191229] border border-white/10 rounded-full text-[#8b8988] hover:text-[#f7f7f8] transition-colors disabled:opacity-50"
            title="Refresh Dashboard"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          <Link
            to="/guide#guide-9"
            className="p-2 bg-[#0e0a18] hover:bg-[#191229] border border-white/10 rounded-full text-[#8b8988] hover:text-[#c77dff] transition-colors"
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
              <span className="text-xs font-medium text-[#8b8988]">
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
            <span className="block text-[11px] text-[#8b8988] mt-1">
              Over the last {days} days
            </span>
          </div>

          <div className="rv-card rounded-2xl p-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#8b8988]">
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
              <span className="block text-[11px] text-[#8b8988] mt-1">
                Completed checkouts
              </span>
            </div>
          </div>

          <div className="rv-card rounded-2xl p-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#8b8988]">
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
              <span className="block text-[11px] text-[#8b8988] mt-1">
                Per customer receipt
              </span>
            </div>
          </div>

          <div className="rv-card rounded-2xl p-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#8b8988]">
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
              <span className="block text-[11px] text-[#8b8988] mt-1">
                Items at/below reorder limit
              </span>
            </div>
          </div>
        </div>

        {/* Visualizations Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Daily dynamics of sales (Violet AreaChart) */}
          <div className="lg:col-span-7 rv-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Daily dynamics of sales</h3>
                <p className="text-xs text-[#8b8988]">Gross revenue in ₹ over time</p>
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
                  <XAxis dataKey="date" stroke="#8b8988" fontSize={11} />
                  <YAxis stroke="#8b8988" fontSize={11} tickFormatter={(val) => `₹${val}`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b0812',
                      borderColor: 'rgba(147, 18, 255, 0.35)',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: '#f7f7f8',
                    }}
                    formatter={(value: any) => [`₹${value.toLocaleString()}`, 'Revenue']}
                    labelFormatter={(label) => `Date: ${label}`}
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
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-semibold text-[#f7f7f8]">Top Selling Products</h3>
                <p className="text-xs text-[#8b8988]">Highest quantity sold</p>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProductsChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#8b8988" fontSize={10} />
                  <YAxis stroke="#8b8988" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0b0812',
                      borderColor: 'rgba(147, 18, 255, 0.35)',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: '#f7f7f8',
                    }}
                    formatter={(val: any, name: any) => [
                      name === 'qty' ? `${val} units` : `₹${val}`,
                      name === 'qty' ? 'Units Sold' : 'Revenue',
                    ]}
                  />
                  <Bar dataKey="qty" fill="#9312ff" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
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
                <p className="text-xs text-[#8b8988]">Products requiring immediate warehouse reorder</p>
              </div>
            </div>
            <span className="text-xs text-[#8b8988]">
              {lowStockAlerts.length} items flagged
            </span>
          </div>

          {lowStockAlerts.length === 0 ? (
            <div className="p-8 text-center text-[#8b8988] bg-black/40 rounded-xl border border-white/[0.06]">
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
                      <span className="text-[10px] text-[#8b8988] font-mono">({prod.sku})</span>
                    </div>
                    <div className="mt-1 flex items-center space-x-2 text-[11px]">
                      <span className="text-[#f03b2a] font-semibold">Stock: {prod.stock}</span>
                      <span className="text-[#8b8988]">/ Limit: {prod.reorder_level}</span>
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
