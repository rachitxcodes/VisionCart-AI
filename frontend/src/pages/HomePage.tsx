import React, { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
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
  ChevronRight,
  Terminal,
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
  const [videoReady, setVideoReady] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

  const isDesktopLandscape = viewport.vw >= 900 && viewport.vw >= viewport.vh;
  const videoEnabled = isDesktopLandscape && !prefersReducedMotion;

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
    { icon: Settings, label: 'Guide & Help', onClick: () => navigate('/guide') },
  ];

  const statRevenueValue = kpis ? formatRupees(kpis.total_revenue_paise) : '₹2,14,402';
  const statOrdersValue = kpis ? kpis.invoice_count.toLocaleString() : '6,412';
  const avgBasketLabel = kpis ? formatRupees(kpis.avg_basket_value_paise) : '₹342';
  const totalCheckoutsLabel = kpis ? kpis.invoice_count.toLocaleString() : '1,284';
  const lowStockDisplay =
    kpis !== null
      ? lowStockAlerts.length === 0
        ? 'All Healthy'
        : `${lowStockAlerts.length} Flagged`
      : 'Healthy';
  const userChipText = user
    ? `${user.full_name || user.email} · ${user.role}`
    : 'Guest · Store #01';

  return (
    <div className="relative min-h-screen w-full bg-black text-[#f7f7f8] flex flex-col overflow-x-hidden">
      {/* Layer 1: Full-Viewport Static Starfield */}
      <StarfieldCanvas />

      {/* Layer 2 & 3: Single Full-Bleed Planet Rim (Video fades in on desktop landscape, Canvas hides to avoid double arc) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[72vh] max-h-[680px] w-full overflow-hidden z-[1]">
        <PlanetRimCanvas
          visible={!videoEnabled || !videoReady}
          className="absolute inset-0 w-full h-full"
        />
        <DesktopGlowVideo
          enabled={videoEnabled}
          onReadyChange={setVideoReady}
          className="absolute inset-0 w-full h-full"
        />
      </div>

      {/* Full-Width Top Navigation */}
      <header className="rv-anim-nav relative z-30 w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between border-b border-white/[0.06] bg-black/45 backdrop-blur-md">
        <Link to="/" className="flex items-center space-x-2.5">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#a020ff] to-[#7a1cf8] flex items-center justify-center text-white shadow-[0_0_20px_rgba(147,18,255,0.45)]">
            <Zap className="w-5 h-5 fill-current" />
          </span>
          <div className="flex items-baseline space-x-2">
            <span className="text-[17px] font-bold tracking-tight text-[#f7f7f8]">
              VisionCart
            </span>
            <span className="hidden sm:inline-block font-mono text-[10px] uppercase tracking-widest text-[#b76cff]">
              POS v1.0
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav className="hidden md:flex items-center space-x-1 bg-white/[0.03] border border-white/[0.08] rounded-full px-1.5 py-1">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
                item.active
                  ? 'bg-[#1a1329] text-[#f7f7f8] border border-[#9312ff]/40'
                  : 'text-[#8b8988] hover:text-[#f7f7f8]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center space-x-2.5">
          {!token ? (
            <>
              <Link
                to="/login"
                className="hidden sm:inline-flex rv-btn-secondary px-4 py-2 rounded-full text-[13px] font-medium"
              >
                Sign In
              </Link>
              <Link
                to="/login?mode=register"
                className="hidden sm:inline-flex rv-btn-primary px-5 py-2 rounded-full text-[13px] font-semibold items-center space-x-1.5"
              >
                <span>Create Account</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </>
          ) : (
            <Link
              to={primaryCtaPath}
              className="hidden sm:inline-flex rv-btn-primary px-5 py-2 rounded-full text-[13px] font-semibold items-center space-x-1.5"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          )}

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="md:hidden p-2 rounded-xl bg-[#120d1d] border border-white/15 text-[#f7f7f8]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden relative z-30 mx-4 mt-2 p-4 rounded-xl rv-glass space-y-2">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3.5 py-2 rounded-lg text-sm font-medium ${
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

      {/* Editorial Hero (Full-Width Centered Composition) */}
      <section className="relative z-20 w-full px-4 sm:px-6 lg:px-8 pt-8 pb-6 md:pt-10 md:pb-8 text-center flex flex-col items-center">
        <div className="rv-anim-nav inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.1] mb-4">
          <Terminal className="w-3.5 h-3.5 text-[#b76cff]" />
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#d4d2d0]">
            18-SKU YOLO11 V2 · ONNX + FastAPI · GST Ledger
          </span>
        </div>

        <h1 className="rv-display-font text-[34px] sm:text-[50px] lg:text-[64px] leading-[1.05] text-[#f7f7f8] max-w-5xl">
          <span className="block rv-anim-line-1">
            Automated Checkout,
          </span>
          <span className="block rv-anim-line-2">
            Engineered for the <span className="rv-violet-text">Counter.</span>
          </span>
        </h1>

        <p className="rv-anim-lede mt-3.5 max-w-2xl text-[14px] sm:text-[15px] leading-relaxed text-[#8b8988] font-normal">
          Real-time 18-class product recognition, sticky cart smoothing, atomic GST-split billing, and role-based Admin & Cashier workspaces.
        </p>

        <div className="rv-anim-ctas mt-5 flex flex-wrap items-center justify-center gap-3">
          {!token ? (
            <>
              <Link
                to="/login?mode=register"
                className="rv-btn-primary px-6 py-2.5 rounded-full text-[13px] sm:text-[14px] font-semibold inline-flex items-center space-x-1.5"
              >
                <span>Create Account</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="rv-btn-secondary px-6 py-2.5 rounded-full text-[13px] sm:text-[14px] font-semibold"
              >
                Sign In
              </Link>
            </>
          ) : (
            <Link
              to={primaryCtaPath}
              className="rv-btn-primary px-6 py-2.5 rounded-full text-[13px] sm:text-[14px] font-semibold inline-flex items-center space-x-1.5"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          )}
          <Link
            to="/guide"
            className="rv-btn-secondary px-6 py-2.5 rounded-full text-[13px] sm:text-[14px] font-semibold"
          >
            Guide & Docs
          </Link>
        </div>

        {/* Capability Highlights Strip */}
        <div className="rv-anim-ctas mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full max-w-4xl text-left">
          <div className="rv-card rounded-xl px-4 py-2.5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#f7f7f8]">YOLO11 V2 Vision</p>
              <p className="text-[11px] text-[#8b8988]">18 Indian retail SKUs</p>
            </div>
            <span className="font-mono text-[10px] text-[#b76cff] bg-[#9312ff]/15 px-2 py-0.5 rounded">ONNX / PT</span>
          </div>
          <div className="rv-card rounded-xl px-4 py-2.5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#f7f7f8]">Atomic GST Billing</p>
              <p className="text-[11px] text-[#8b8988]">CGST / SGST + PDF receipt</p>
            </div>
            <span className="font-mono text-[10px] text-[#45b558] bg-[#45b558]/10 px-2 py-0.5 rounded">ACID</span>
          </div>
          <div className="rv-card rounded-xl px-4 py-2.5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-[#f7f7f8]">Role-Based Access</p>
              <p className="text-[11px] text-[#8b8988]">Admin & Cashier accounts</p>
            </div>
            <span className="font-mono text-[10px] text-[#d4d2d0] bg-white/[0.06] px-2 py-0.5 rounded">JWT</span>
          </div>
        </div>
      </section>

      {/* Full-Screen Edge-to-Edge Dashboard Panel extending to bottom edge */}
      <section className="rv-anim-dash relative z-20 w-full flex-1 flex flex-col px-3 sm:px-6 lg:px-8 pb-0">
        <div className="rv-glass rv-top-glow-line relative w-full flex-1 rounded-t-[14px] overflow-hidden flex flex-col md:flex-row">
          {/* Top Edge Glow Strip */}
          <img
            src={DASHBOARD_TOP_GLOW_URL}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute top-0 left-1/2 -translate-x-1/2 w-full h-[24px] object-cover z-20"
            style={{ mixBlendMode: 'screen' }}
          />

          {/* Sidebar */}
          <aside className="w-full md:w-[240px] border-b md:border-b-0 md:border-r border-white/[0.08] bg-black/45 p-4 flex flex-col justify-between flex-shrink-0">
            <div>
              <div className="flex items-center justify-between px-1.5 mb-3">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-md bg-[#9312ff]/20 border border-[#9312ff]/50 flex items-center justify-center text-[#b76cff]">
                    <Zap className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <span className="text-[13px] font-semibold text-[#f7f7f8] tracking-tight">
                    VisionCart Terminal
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

              <div className="flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0">
                {primarySidebarItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      onClick={item.onClick}
                      className={`flex items-center space-x-2.5 px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-colors ${
                        item.active
                          ? 'bg-[#9312ff]/20 text-[#f7f7f8] border border-[#9312ff]/45'
                          : 'text-[#8b8988] hover:text-[#f7f7f8] hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                <div className="hidden md:block my-2 border-t border-white/[0.07]" />

                {secondarySidebarItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      onClick={item.onClick}
                      className="flex items-center space-x-2.5 px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap text-[#8b8988] hover:text-[#f7f7f8] hover:bg-white/[0.04] transition-colors"
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="hidden md:flex mt-4 p-3 rounded-xl bg-white/[0.03] border border-[#9312ff]/25 items-center justify-between">
              <div>
                <p className="text-[12px] font-semibold text-[#f7f7f8]">YOLOv8 Engine</p>
                <p className="font-mono text-[10px] text-[#45b558]">Ready · Real-time</p>
              </div>
              <Link
                to="/cashier"
                className="rv-btn-primary px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
              >
                Launch
              </Link>
            </div>
          </aside>

          {/* Main Workspace Area */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Top Bar */}
            <div className="h-12 px-4 sm:px-6 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center space-x-2.5">
                <button
                  onClick={loadLiveMetrics}
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[#8b8988] hover:text-[#f7f7f8] border border-white/[0.07] transition-colors"
                  title="Refresh Metrics"
                  aria-label="Refresh Metrics"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                </button>
                <Link
                  to="/guide"
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[#8b8988] hover:text-[#f7f7f8] border border-white/[0.07] transition-colors"
                  title="Alerts & Guide"
                  aria-label="Alerts & Guide"
                >
                  <Bell className="w-3.5 h-3.5" />
                </Link>
                <span className="hidden sm:inline-block font-mono text-[11px] text-[#8b8988] pl-1">
                  {token && isAdmin ? 'LIVE STORE TELEMETRY' : 'STORE ANALYTICS PREVIEW'}
                </span>
              </div>

              <button
                onClick={() => navigate(token ? primaryCtaPath : '/login')}
                className="flex items-center space-x-2 px-3 py-1 rounded-full bg-white/[0.04] hover:bg-[#9312ff]/15 border border-white/[0.09] text-xs text-[#f7f7f8] transition-colors max-w-full"
              >
                <span className="w-2 h-2 rounded-full bg-[#45b558]" />
                <span className="truncate font-medium">{userChipText}</span>
              </button>
            </div>

            {/* Full-Width Dashboard Content Grid */}
            <div className="flex-1 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left 8 cols: KPIs + Chart */}
              <div className="lg:col-span-8 flex flex-col gap-4 min-h-0">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rv-anim-stagger-2">
                  <div className="rv-card rounded-xl p-4 flex flex-col justify-between">
                    <span className="text-xs text-[#8b8988] font-medium">
                      Revenue generated (last 30d)
                    </span>
                    <div className="flex items-baseline justify-between mt-2">
                      <span className="font-mono text-2xl font-semibold text-[#f7f7f8] tabular-nums">
                        {statRevenueValue}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#45b558] bg-[#45b558]/10 px-2 py-0.5 rounded-md">
                        +12.5%
                      </span>
                    </div>
                  </div>

                  <div className="rv-card rounded-xl p-4 flex flex-col justify-between">
                    <span className="text-xs text-[#8b8988] font-medium">
                      Completed checkouts
                    </span>
                    <div className="flex items-baseline justify-between mt-2">
                      <span className="font-mono text-2xl font-semibold text-[#f7f7f8] tabular-nums">
                        {statOrdersValue}
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#b76cff] bg-[#9312ff]/15 px-2 py-0.5 rounded-md">
                        30d window
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rv-card rounded-xl p-4 flex-1 min-h-[210px] flex flex-col rv-anim-stagger-3">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-semibold text-[#f7f7f8]">
                      Daily dynamics of sales
                    </span>
                    <span className="font-mono text-[11px] text-[#8b8988]">30D REVENUE</span>
                  </div>

                  <div className="flex-1 w-full min-h-[160px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                        <defs>
                          <linearGradient id="rvHomeSalesGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#a020ff" stopOpacity={0.44} />
                            <stop offset="100%" stopColor="#9312ff" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                        <XAxis
                          dataKey="date"
                          stroke="#8b8988"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <YAxis
                          stroke="#8b8988"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0b0811',
                            borderColor: 'rgba(147, 18, 255, 0.35)',
                            borderRadius: '10px',
                            fontSize: '12px',
                            color: '#f7f7f8',
                          }}
                          formatter={(val: any) => [`₹${Number(val).toLocaleString()}`, 'Sales']}
                        />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#a020ff"
                          strokeWidth={2.2}
                          fill="url(#rvHomeSalesGrad)"
                          fillOpacity={1}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Right 4 cols: Summary Card */}
              <div className="lg:col-span-4 rv-card rounded-xl p-4 flex flex-col justify-between rv-anim-stagger-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#f7f7f8]">
                      {currentMonthLabel}
                    </span>
                    <span className="font-mono text-[11px] text-[#8b8988]">MONTHLY</span>
                  </div>
                  <p className="text-xs text-[#8b8988] mt-0.5">Start date–Now (30-day summary)</p>

                  <div className="mt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs py-2 border-b border-white/[0.06]">
                      <span className="text-[#8b8988]">Total invoices</span>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono font-semibold text-[#f7f7f8] tabular-nums">
                          {totalCheckoutsLabel}
                        </span>
                        <span className="font-mono text-[11px] text-[#45b558]">+8.4%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs py-2 border-b border-white/[0.06]">
                      <span className="text-[#8b8988]">Avg. basket value</span>
                      <span className="font-mono font-semibold text-[#f7f7f8] tabular-nums">
                        {avgBasketLabel}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs py-2">
                      <span className="text-[#8b8988]">Stock alerts</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          lowStockAlerts.length > 0 ? 'text-[#f03b2a]' : 'text-[#45b558]'
                        }`}
                      >
                        {lowStockDisplay}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between text-xs text-[#8b8988]">
                  <span>Modules: Vision POS · Inventory</span>
                  <Link
                    to="/cashier"
                    className="text-[#b76cff] hover:text-white inline-flex items-center gap-0.5 font-medium"
                  >
                    <span>Open POS</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
