import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  Zap,
  ShoppingCart,
  LayoutDashboard,
  Package,
  LogOut,
  ShieldCheck,
  User as UserIcon,
  BookOpen,
  Menu,
  X,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  const links = [
    { to: '/', label: 'Home', icon: Zap, show: true },
    { to: '/cashier', label: 'Cashier POS', icon: ShoppingCart, show: true },
    { to: '/admin/dashboard', label: 'Analytics', icon: LayoutDashboard, show: isAdmin },
    { to: '/admin/products', label: 'Products', icon: Package, show: isAdmin },
    { to: '/admin/corrections', label: 'Corrections', icon: ShieldCheck, show: isAdmin },
    { to: '/guide', label: 'Guide Hub', icon: BookOpen, show: true },
  ].filter((l) => l.show);

  return (
    <header className="bg-black/80 backdrop-blur-xl text-[#f7f7f8] border-b border-[#9312ff]/20 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Lightning Bolt Logo */}
          <Link to="/" className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#a020ff] to-[#7a1cf8] flex items-center justify-center text-white shadow-[0_0_20px_rgba(147,18,255,0.45)]">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div>
              <span className="text-lg font-semibold tracking-tight text-[#f7f7f8] block leading-none">
                VisionCart AI
              </span>
              <span className="block text-[10px] text-[#c77dff] font-medium tracking-wider uppercase mt-0.5">
                Royal Violet POS
              </span>
            </div>
          </Link>

          {/* Desktop Center Navigation Pills */}
          <nav className="hidden lg:flex items-center space-x-1 bg-[#0e0a18]/80 border border-white/[0.08] rounded-full px-1.5 py-1">
            {links.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#1c152d] text-[#f7f7f8] border border-[#9312ff]/45 shadow-[0_0_12px_rgba(147,18,255,0.22)]'
                      : 'text-[#8b8988] hover:text-[#f7f7f8]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* User Profile & Logout + Mobile Toggle */}
          <div className="flex items-center space-x-3">
            <div className="hidden md:flex items-center space-x-2 text-right">
              <div>
                <p className="text-xs font-medium text-[#f7f7f8]">{user?.full_name || user?.email}</p>
                <div className="flex items-center justify-end space-x-1">
                  {isAdmin ? (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#9312ff]/20 text-[#d8b4fe] border border-[#9312ff]/40">
                      <ShieldCheck className="w-3 h-3 mr-0.5" /> ADMIN
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#45b558]/15 text-[#45b558] border border-[#45b558]/35">
                      <UserIcon className="w-3 h-3 mr-0.5" /> CASHIER
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center space-x-1.5 text-xs text-[#8b8988] hover:text-[#f03b2a] px-3.5 py-2 rounded-full bg-[#120d1d] hover:bg-[#f03b2a]/10 border border-white/10 hover:border-[#f03b2a]/40 transition-colors"
              title="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>

            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle Navigation"
              className="lg:hidden p-2 rounded-xl bg-[#120d1d] border border-white/10 text-[#f7f7f8]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Nav */}
        {mobileMenuOpen && (
          <nav className="lg:hidden pb-4 pt-2 border-t border-white/[0.08] flex flex-wrap gap-2">
            {links.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center space-x-1.5 px-3 py-2 rounded-full text-xs font-medium ${
                    active
                      ? 'bg-[#9312ff]/25 text-white border border-[#9312ff]/45'
                      : 'bg-[#120d1d] text-[#8b8988] hover:text-white border border-white/[0.07]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>
    </header>
  );
};
