import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/auth';
import { RoyalVioletBackdrop, DASHBOARD_TOP_GLOW_URL } from '../components/RoyalVioletSky';
import { Zap, LogIn, ShieldCheck, UserCheck, AlertCircle, KeyRound, Mail, ArrowLeft } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const showDemoLogin =
    (import.meta as any).env?.VITE_ENABLE_DEMO_LOGIN === 'true' ||
    ((import.meta as any).env?.DEV &&
      (import.meta as any).env?.VITE_ENABLE_DEMO_LOGIN !== 'false');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const authData = await authApi.login(email, password);
      login(authData);
      if (authData.user.role === 'ADMIN') {
        navigate('/admin/dashboard');
      } else {
        navigate('/cashier');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setError(
        err.response?.data?.detail || 'Invalid email or password. Please verify credentials.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleFillDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div className="relative min-h-screen bg-black flex flex-col justify-center py-12 sm:px-6 lg:px-8 text-[#f7f7f8] overflow-x-hidden">
      <RoyalVioletBackdrop subtleRim={true} />

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <Link
          to="/"
          className="inline-flex items-center space-x-1.5 text-xs text-[#8b8988] hover:text-[#f7f7f8] mb-6 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Overview</span>
        </Link>

        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#a020ff] to-[#7a1cf8] flex items-center justify-center text-white shadow-[0_0_32px_rgba(147,18,255,0.55)]">
            <Zap className="w-7 h-7 fill-current" />
          </div>
        </div>
        <h1 className="rv-display-font text-3xl font-bold tracking-tight text-[#f7f7f8]">
          <span className="rv-violet-text">VisionCart</span> AI
        </h1>
        <p className="mt-2 text-xs text-[#8b8988] tracking-wider uppercase font-medium">
          AI Retail Checkout & Inventory Platform
        </p>
      </div>

      <div className="relative z-10 mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="rv-glass rv-top-glow-line relative overflow-hidden py-8 px-6 sm:px-10 rounded-[14px]">
          <img
            src={DASHBOARD_TOP_GLOW_URL}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute top-0 left-1/2 -translate-x-1/2 w-[90%] h-[22px] object-cover"
            style={{ mixBlendMode: 'screen' }}
          />

          {error && (
            <div className="mb-6 p-3 bg-[#f03b2a]/15 border border-[#f03b2a]/40 rounded-xl text-xs text-[#f7f7f8] flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-[#f03b2a] flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-medium text-[#f7f7f8] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8b8988]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@visioncart.ai"
                  className="w-full bg-black/70 border border-white/15 rounded-xl pl-9 pr-3 py-2.5 text-xs text-[#f7f7f8] placeholder-[#8b8988] focus:outline-none focus:border-[#9312ff] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#f7f7f8] mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#8b8988]">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-black/70 border border-white/15 rounded-xl pl-9 pr-3 py-2.5 text-xs text-[#f7f7f8] placeholder-[#8b8988] focus:outline-none focus:border-[#9312ff] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="rv-btn-primary w-full mt-2 py-3 px-4 rounded-full font-semibold text-xs flex items-center justify-center space-x-2 disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{isLoading ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          {/* Demo Credentials Quick-Fill (development / explicitly enabled only) */}
          {showDemoLogin && (
            <div className="mt-8 pt-6 border-t border-white/[0.08]">
              <span className="block text-[11px] font-medium text-[#8b8988] uppercase tracking-wider text-center mb-3">
                One-Click Demo Accounts
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleFillDemo('admin@visioncart.local', 'Admin@1234')}
                  className="p-2.5 rounded-xl border border-[#9312ff]/40 bg-[#9312ff]/10 hover:bg-[#9312ff]/20 text-[#d8b4fe] text-xs font-medium flex flex-col items-center justify-center space-y-1 transition-colors"
                >
                  <div className="flex items-center space-x-1 font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Admin Demo</span>
                  </div>
                  <span className="text-[10px] text-[#8b8988]">admin@visioncart.local</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFillDemo('cashier@visioncart.local', 'Cashier@1234')}
                  className="p-2.5 rounded-xl border border-[#45b558]/40 bg-[#45b558]/10 hover:bg-[#45b558]/20 text-[#45b558] text-xs font-medium flex flex-col items-center justify-center space-y-1 transition-colors"
                >
                  <div className="flex items-center space-x-1 font-semibold">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Cashier Demo</span>
                  </div>
                  <span className="text-[10px] text-[#8b8988]">cashier@visioncart.local</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
