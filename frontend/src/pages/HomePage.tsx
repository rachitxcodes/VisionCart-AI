import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Zap,
  Search,
  LayoutDashboard,
  ScanLine,
  LogOut,
  Package,
  ShieldCheck,
  Settings,
  Bell,
  RefreshCw,
  Menu,
  X,
  ArrowUpRight,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { analyticsApi } from '../api/analytics';
import { DailyRevenueEntry, SummaryKPIs, LowStockAlert } from '../types';
import {
  StarfieldCanvas,
  PlanetRimCanvas,
  DesktopGlowVideo,
  DASHBOARD_TOP_GLOW_URL,
} from '../components/RoyalVioletSky';

const FALLBACK_SERIES = [
  { date: '01', revenue: 12400 },
  { date: '03', revenue: 16200 },
  { date: '05', revenue: 14800 },
  { date: '07', revenue: 21500 },
  { date: '09', revenue: 19200 },
  { date: '11', revenue: 26800 },
  { date: '13', revenue: 24900 },
  { date: '15', revenue: 31400 },
  { date: '17', revenue: 28700 },
  { date: '19', revenue: 36500 },
  { date: '21', revenue: 34200 },
  { date: '23', revenue: 42100 },
  { date: '25', revenue: 39800 },
  { date: '28', revenue: 46900 },
];

export const HomePage: React.FC = () => {
  const { user, token, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [viewport, setViewport] = useState({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1440,
    vh: typeof window !== 'undefined' ? window.innerHeight : 960,
  });
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live backend metrics when signed in as admin
  const [kpis, setKpis] = useState<SummaryKPIs | null>(null);
  const [dailyRevenue, setDailyRevenue] = useState<DailyRevenueEntry[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlert[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', onResize);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onMotionChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onMotionChange);

    return () => {
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMotionChange);
    };
  }, []);

  const loadLiveMetrics = async () => {
    if (!token || !isAdmin) return;
    setIsRefreshing(true);
    try {
      const [kpiRes, revRes, lowRes] = await Promise.all([
        analyticsApi.getKPIs(30),
        analyticsApi.getDailyRevenue(30),
        analyticsApi.getLowStockAlerts(),
      ]);
      setKpis(kpiRes);
      setDailyRevenue(revRes);
      setLowStockAlerts(lowRes);
    } catch (err) {
      console.warn('Could not load admin preview metrics:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadLiveMetrics();
  }, [token, isAdmin]);

  const isDesktopStage = viewport.vw >= 900 && viewport.vw >= viewport.vh;
  const scale = useMemo(
    () => Math.min(viewport.vw / 1672, viewport.vh / 941),
    [viewport.vw, viewport.vh]
  );
  const stageDesignHeight = useMemo(
    () => (isDesktopStage ? Math.max(941, viewport.vh / scale) : 941),
    [isDesktopStage, viewport.vh, scale]
  );

  const primaryCtaPath = token ? (isAdmin ? '/admin/dashboard' : '/cashier') : '/login';
  const primaryCtaLabel = token ? 'Open Console' : 'Get Started';

  const formatRupees = (paise: number) =>
    (paise / 100).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

  const chartData = useMemo(() => {
    if (dailyRevenue.length > 0) {
      return dailyRevenue.map((d) => ({
        date: d.day.slice(5),
        revenue: Math.round(d.revenue_paise / 100),
      }));
    }
    return FALLBACK_SERIES;
  }, [dailyRevenue]);

  const currentMonthLabel = useMemo(
    () => new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    []
  );

  const handleDisconnect = () => {
    if (token) {
      logout();
      setKpis(null);
      setDailyRevenue([]);
    } else {
      navigate('/login');
    }
  };

  const navItems = [
    { label: 'Home', to: '/', active: true },
    { label: 'Cashier POS', to: '/cashier', active: false },
    { label: 'Analytics', to: isAdmin ? '/admin/dashboard' : '/login', active: false },
    { label: 'Inventory', to: isAdmin ? '/admin/products' : '/login', active: false },
    { label: 'FAQ', to: '/guide', active: false },
  ];

  const primarySidebarItems = [
    { icon: Search, label: 'Search', onClick: () => navigate(isAdmin ? '/admin/products' : '/cashier'), active: false },
    { icon: LayoutDashboard, label: 'Dashboard', onClick: () => navigate(isAdmin ? '/admin/dashboard' : '/'), active: true },
    { icon: ScanLine, label: 'Cashier POS', onClick: () => navigate('/cashier'), active: false },
    { icon: LogOut, label: token ? 'Disconnect' : 'Sign In', onClick: handleDisconnect, active: false },
  ];

  const secondarySidebarItems = [
    { icon: Package, label: 'Products', onClick: () => navigate(isAdmin ? '/admin/products' : '/login') },
    { icon: ShieldCheck, label: 'Corrections', onClick: () => navigate(isAdmin ? '/admin/corrections' : '/login') },
    { icon: Settings, label: 'Settings', onClick: () => navigate('/guide') },
  ];

  const statRevenueValue = kpis ? formatRupees(kpis.total_revenue_paise) : '214,402';
  const statOrdersValue = kpis ? kpis.invoice_count.toLocaleString() : '6412';
  const avgBasketLabel = kpis ? formatRupees(kpis.avg_basket_value_paise) : '0.42s';
  const totalCheckoutsLabel = kpis ? kpis.invoice_count.toLocaleString() : '1,284';
  const stockHealthLabel =
    kpis !== null
      ? `${Math.max(0, 100 - lowStockAlerts.length * 4).toFixed(1)}%`
      : '68.2%';
  const userChipText = user
    ? `${user.full_name || user.email} · ${user.role}`
    : 'Alex T. · 0x3f4…9c7e';

  const renderDashboardContent = (compactDesktop: boolean) => (
    <div
      className={`rv-glass rv-top-glow-line relative overflow-hidden flex flex-col md:flex-row ${
        compactDesktop ? 'w-full h-full rounded-t-[14px]' : 'w-full rounded-[14px]'
      }`}
    >
      {/* Top Glow Strip blended directly along top edge */}
      <img
        src={DASHBOARD_TOP_GLOW_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute top-0 left-1/2 -translate-x-1/2 w-[92%] max-w-none h-[26px] object-cover z-20"
        style={{ mixBlendMode: 'screen' }}
      />

      {/* Sidebar */}
      <aside
        className={`border-b md:border-b-0 md:border-r border-white/[0.07] bg-black/40 flex flex-col justify-between flex-shrink-0 ${
          compactDesktop ? 'w-[216px] p-3.5' : 'w-full md:w-[220px] p-4'
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className="flex items-center justify-between px-1.5 mb-2.5">
            <div className="flex items-center space-x-2">
              <span className="w-6 h-6 rounded-md bg-[#9312ff]/25 border border-[#9312ff]/50 flex items-center justify-center text-[#c77dff]">
                <Zap className="w-3.5 h-3.5 fill-current" />
              </span>
              <span className="text-[13px] font-semibold text-[#f7f7f8] tracking-tight">
                VisionCart
              </span>
            </div>
            <button
              onClick={() => navigate('/guide')}
              className="text-[#8b8988] hover:text-[#f7f7f8] transition-colors"
              aria-label="Open Guide & Settings"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mobile: horizontal scrollable pills; Desktop: vertical nav */}
          <div className="flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {primarySidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className={`flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap transition-colors ${
                    item.active
                      ? 'bg-[#9312ff]/20 text-[#f7f7f8] border border-[#9312ff]/45 shadow-[0_0_14px_rgba(147,18,255,0.22)]'
                      : 'text-[#8b8988] hover:text-[#f7f7f8] hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="hidden md:block my-1.5 border-t border-white/[0.06]" />

            {secondarySidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  onClick={item.onClick}
                  className="flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-[12px] font-medium whitespace-nowrap text-[#8b8988] hover:text-[#f7f7f8] hover:bg-white/[0.04] transition-colors"
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Promo Card */}
        <div className="hidden md:flex mt-2 p-2.5 rounded-xl bg-gradient-to-br from-[#9312ff]/20 via-[#150d24] to-black/60 border border-[#9312ff]/30 items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-[#f7f7f8] flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#c77dff]" />
              <span>VisionCart Pro</span>
            </p>
            <p className="text-[10px] text-[#8b8988]">YOLOv8 Counter</p>
          </div>
          <Link
            to="/cashier"
            className="rv-btn-primary px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap"
          >
            Upgrade
          </Link>
        </div>
      </aside>

      {/* Main Dashboard Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Dashboard Top Bar */}
        <div className="h-[44px] px-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <button
              onClick={loadLiveMetrics}
              className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[#8b8988] hover:text-[#f7f7f8] border border-white/[0.06] transition-colors"
              title="Refresh Metrics"
              aria-label="Refresh Metrics"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
            <Link
              to="/guide"
              className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[#8b8988] hover:text-[#f7f7f8] border border-white/[0.06] transition-colors"
              title="Alerts & Guide"
              aria-label="Alerts & Guide"
            >
              <Bell className="w-3.5 h-3.5" />
            </Link>
            <span className="hidden sm:inline-block text-[11px] text-[#8b8988] pl-1">
              {token && isAdmin ? 'Live Store Telemetry' : 'Real-Time Retail Preview'}
            </span>
          </div>

          {/* User Chip */}
          <button
            onClick={() => navigate(token ? primaryCtaPath : '/login')}
            className="flex items-center space-x-2 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#9312ff]/15 border border-white/[0.09] text-[11px] text-[#f7f7f8] transition-colors max-w-full"
          >
            <span className="w-2 h-2 rounded-full bg-[#45b558] shadow-[0_0_8px_#45b558]" />
            <span className="truncate font-medium">{userChipText}</span>
          </button>
        </div>

        {/* Main Content Grid */}
        <div
          className={`flex-1 p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 ${
            compactDesktop ? 'overflow-hidden' : ''
          }`}
        >
          {/* Left 8 cols: 2 Stat Cards + Chart Card */}
          <div className="lg:col-span-8 flex flex-col gap-3 min-h-0">
            {/* Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rv-anim-stagger-2">
              <div className="rv-card rounded-xl px-3.5 py-2.5 flex flex-col justify-between">
                <span className="text-[11px] text-[#8b8988] font-medium">
                  Revenue generated (since inception)
                </span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-lg font-semibold text-[#f7f7f8] tabular-nums">
                    {statRevenueValue}
                  </span>
                  <span className="text-[11px] font-semibold text-[#45b558] bg-[#45b558]/10 px-1.5 py-0.5 rounded-md">
                    +12.5%
                  </span>
                </div>
              </div>

              <div className="rv-card rounded-xl px-3.5 py-2.5 flex flex-col justify-between">
                <span className="text-[11px] text-[#8b8988] font-medium">
                  Active sessions / orders
                </span>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="text-lg font-semibold text-[#f7f7f8] tabular-nums">
                    {statOrdersValue}
                  </span>
                  <span className="text-[11px] font-semibold text-[#f03b2a] bg-[#f03b2a]/10 px-1.5 py-0.5 rounded-md">
                    −3.1%
                  </span>
                </div>
              </div>
            </div>

            {/* Chart Card */}
            <div className="rv-card rounded-xl p-3 flex-1 min-h-[140px] flex flex-col rv-anim-stagger-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[12px] font-semibold text-[#f7f7f8]">
                  Daily dynamics of sales
                </span>
                <span className="text-[10px] text-[#8b8988]">30D curve</span>
              </div>

              <div className="flex-1 w-full min-h-[100px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rvHomeSalesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#a020ff" stopOpacity={0.48} />
                        <stop offset="100%" stopColor="#9312ff" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="date"
                      stroke="#8b8988"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#8b8988"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0b0812',
                        borderColor: 'rgba(147, 18, 255, 0.35)',
                        borderRadius: '10px',
                        fontSize: '11px',
                        color: '#f7f7f8',
                      }}
                      formatter={(val: any) => [`₹${Number(val).toLocaleString()}`, 'Sales']}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#a020ff"
                      strokeWidth={2}
                      fill="url(#rvHomeSalesGrad)"
                      fillOpacity={1}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Calendar / Summary Card */}
          <div className="lg:col-span-4 rv-card rounded-xl p-3.5 flex flex-col justify-between rv-anim-stagger-4">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#f7f7f8]">
                  {currentMonthLabel}
                </span>
                <span className="text-[10px] text-[#8b8988]">Monthly</span>
              </div>
              <p className="text-[10px] text-[#8b8988] mt-0.5">Start date–Now (monthly)</p>

              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] py-1 border-b border-white/[0.05]">
                  <span className="text-[#8b8988]">Total scans / orders</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="font-semibold text-[#f7f7f8] tabular-nums">
                      {totalCheckoutsLabel}
                    </span>
                    <span className="text-[10px] text-[#45b558] font-medium">+8.4%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] py-1 border-b border-white/[0.05]">
                  <span className="text-[#8b8988]">Avg. basket / speed</span>
                  <span className="font-semibold text-[#f7f7f8] tabular-nums">
                    {avgBasketLabel}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] py-1">
                  <span className="text-[#8b8988]">Match / stock health</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="font-semibold text-[#f7f7f8] tabular-nums">
                      {stockHealthLabel}
                    </span>
                    <span className="text-[10px] text-[#45b558] font-medium">+2.1%</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-[#8b8988]">
              <span>Connected apps: Charting · Terminals</span>
              <Link
                to="/cashier"
                className="text-[#c77dff] hover:text-white inline-flex items-center gap-0.5 font-medium"
              >
                <span>Open</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen w-full bg-black text-[#f7f7f8] overflow-x-hidden">
      {/* Layer 1: Static Full-Viewport Starfield */}
      <StarfieldCanvas />

      {isDesktopStage ? (
        /* DESKTOP LANDSCAPE: Exact 1672x941 Scaled Stage extending cleanly to bottom edge */
        <div className="relative w-screen h-screen overflow-hidden z-10">
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: '50%',
              width: '1672px',
              height: `${stageDesignHeight}px`,
              transform: `translateX(-50%) scale(${scale})`,
              transformOrigin: 'top center',
            }}
          >
            {/* Layer 2: Fallback Planet Rim Canvas (top 1672x717) */}
            <PlanetRimCanvas
              width={1672}
              height={717}
              className="absolute top-0 left-0 w-[1672px] h-[717px]"
            />

            {/* Layer 3: Desktop Landscape Glow Video (top 1672x717, screen blend) */}
            <DesktopGlowVideo
              enabled={isDesktopStage && !prefersReducedMotion}
              className="absolute top-0 left-0 w-[1672px] h-[717px]"
            />

            {/* 1. Top Nav */}
            <header className="rv-anim-nav absolute top-[28px] left-[234px] w-[1204px] h-[52px] flex items-center justify-between z-30">
              <Link to="/" className="flex items-center space-x-2.5 group">
                <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#a020ff] to-[#7a1cf8] flex items-center justify-center text-white shadow-[0_0_20px_rgba(147,18,255,0.55)]">
                  <Zap className="w-5 h-5 fill-current" />
                </span>
                <span className="text-[18px] font-semibold tracking-tight text-[#f7f7f8]">
                  VisionCart
                </span>
              </Link>

              <nav className="flex items-center space-x-1.5 bg-[#0d0a16]/75 border border-white/[0.08] rounded-full px-2 py-1 backdrop-blur-md">
                {navItems.map((item) => (
                  <Link
                    key={item.label}
                    to={item.to}
                    className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
                      item.active
                        ? 'bg-[#1b152a] text-[#f7f7f8] border border-white/[0.12] shadow-sm'
                        : 'text-[#8b8988] hover:text-[#f7f7f8]'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <Link
                to={primaryCtaPath}
                className="rv-btn-primary px-5 py-2.5 rounded-full text-[13px] font-semibold inline-flex items-center space-x-1.5"
              >
                <span>{primaryCtaLabel}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </header>

            {/* 2. Hero */}
            <section className="absolute top-[178px] left-[234px] w-[1204px] text-center z-20 flex flex-col items-center">
              <h1 className="rv-display-font text-[84px] leading-[1.04] tracking-[-0.03em] text-[#f7f7f8]">
                <span className="block rv-anim-line-1">
                  <span className="rv-violet-text">VisionCart</span> Scan Smarter,
                </span>
                <span className="block rv-anim-line-2">Faster, Safer.</span>
              </h1>

              <p className="rv-anim-lede mt-6 max-w-[660px] text-[17px] leading-[1.55] text-[#8b8988] font-normal">
                The first fully integrated AI retail checkout experience. No manual bottlenecks, no delays — VisionCart empowers you to bill directly from live counter vision and real-time analytics.
              </p>

              <div className="rv-anim-ctas mt-8 flex items-center justify-center space-x-4">
                <Link
                  to={primaryCtaPath}
                  className="rv-btn-primary px-7 py-3 rounded-full text-[14px] font-semibold inline-flex items-center space-x-2"
                >
                  <span>{primaryCtaLabel}</span>
                </Link>
                <Link
                  to="/guide"
                  className="rv-btn-secondary px-7 py-3 rounded-full text-[14px] font-semibold"
                >
                  Learn More
                </Link>
              </div>
            </section>

            {/* 3. Dashboard Panel (1204px wide, starting at y=651, extending cleanly to bottom edge) */}
            <section
              className="rv-anim-dash absolute left-[234px] w-[1204px] z-20"
              style={{
                top: '651px',
                height: `${stageDesignHeight - 651}px`,
              }}
            >
              {renderDashboardContent(true)}
            </section>
          </div>
        </div>
      ) : (
        /* MOBILE / PORTRAIT: Clean stacked layout with canvas planet rim & zero horizontal overflow */
        <div className="relative z-10 w-full min-h-screen flex flex-col overflow-x-hidden">
          {/* Cropped Planet Rim Canvas */}
          <PlanetRimCanvas className="absolute top-0 left-0 w-full h-[360px]" />

          {/* Mobile Top Nav */}
          <header className="rv-anim-nav relative z-30 px-4 pt-4 pb-2 flex items-center justify-between">
            <Link to="/" className="flex items-center space-x-2">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#a020ff] to-[#7a1cf8] flex items-center justify-center text-white shadow-[0_0_18px_rgba(147,18,255,0.55)]">
                <Zap className="w-5 h-5 fill-current" />
              </span>
              <span className="text-base font-semibold text-[#f7f7f8]">VisionCart</span>
            </Link>

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Menu"
              className="p-2 rounded-xl bg-[#110c1b] border border-white/15 text-[#f7f7f8]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </header>

          {/* Mobile Menu Drawer */}
          {mobileMenuOpen && (
            <div className="relative z-30 mx-4 mb-4 p-4 rounded-2xl rv-glass space-y-2">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-3.5 py-2 rounded-xl text-sm font-medium ${
                    item.active
                      ? 'bg-[#9312ff]/20 text-white border border-[#9312ff]/40'
                      : 'text-[#8b8988] hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to={primaryCtaPath}
                onClick={() => setMobileMenuOpen(false)}
                className="rv-btn-primary block text-center mt-2 px-4 py-2.5 rounded-full text-sm font-semibold"
              >
                {primaryCtaLabel}
              </Link>
            </div>
          )}

          {/* Mobile Hero (~3 lines centered) */}
          <section className="relative z-20 px-5 pt-10 pb-8 text-center flex flex-col items-center">
            <h1 className="rv-display-font text-[40px] sm:text-[52px] leading-[1.08] tracking-[-0.03em] text-[#f7f7f8] max-w-[340px] sm:max-w-lg">
              <span className="rv-anim-line-1 block">
                <span className="rv-violet-text">VisionCart</span> Scan
              </span>
              <span className="rv-anim-line-2 block">Smarter, Faster, Safer.</span>
            </h1>

            <p className="rv-anim-lede mt-4 text-sm leading-relaxed text-[#8b8988] max-w-md">
              The first fully integrated AI retail checkout experience. No manual bottlenecks, no delays — bill directly from live counter vision.
            </p>

            <div className="rv-anim-ctas mt-6 flex flex-wrap items-center justify-center gap-3 w-full">
              <Link
                to={primaryCtaPath}
                className="rv-btn-primary px-6 py-2.5 rounded-full text-sm font-semibold"
              >
                {primaryCtaLabel}
              </Link>
              <Link
                to="/guide"
                className="rv-btn-secondary px-6 py-2.5 rounded-full text-sm font-semibold"
              >
                Learn More
              </Link>
            </div>
          </section>

          {/* Mobile Dashboard Stack */}
          <section className="rv-anim-dash relative z-20 px-3 pb-6 flex-1">
            {renderDashboardContent(false)}
          </section>
        </div>
      )}
    </div>
  );
};
