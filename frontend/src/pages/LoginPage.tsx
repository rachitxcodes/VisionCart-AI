import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../api/auth';
import { UserRole } from '../types';
import { RoyalVioletBackdrop, DASHBOARD_TOP_GLOW_URL } from '../components/RoyalVioletSky';
import {
  Zap,
  LogIn,
  UserPlus,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  KeyRound,
  Mail,
  User as UserIcon,
  ArrowLeft,
  Eye,
  EyeOff,
} from 'lucide-react';

const showDemoLogin =
  Boolean((import.meta as any).env?.DEV) ||
  String((import.meta as any).env?.VITE_ENABLE_DEMO_LOGIN || '').toLowerCase() === 'true';

export const LoginPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('CASHIER');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const paramMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
    setMode(paramMode);
  }, [searchParams]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setError(null);
    setSearchParams(nextMode === 'register' ? { mode: 'register' } : {}, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const authData =
        mode === 'register'
          ? await authApi.register({
              full_name: fullName,
              email,
              password,
              role: selectedRole,
            })
          : await authApi.login(email, password);

      login(authData);
      if (authData.user.role === 'ADMIN') {
        navigate('/admin/dashboard');
      } else {
        navigate('/cashier');
      }
    } catch (err: any) {
      console.error('Authentication error:', err);
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail) && detail.length > 0) {
        setError(detail[0]?.msg || 'Please check your input and try again.');
      } else {
        setError(
          detail ||
            (mode === 'register'
              ? 'Could not create account. Please verify your details.'
              : 'Invalid email or password. Please verify credentials.')
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleFillDemo = (demoEmail: string, demoPass: string) => {
    switchMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  return (
    <div className="relative min-h-screen bg-black flex flex-col justify-center py-10 sm:px-6 lg:px-8 text-[#f7f7f8] overflow-x-hidden">
      <RoyalVioletBackdrop subtleRim={true} />

      <div className="relative z-10 sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <Link
          to="/"
          className="inline-flex items-center space-x-1.5 text-xs text-[#b8b5c0] hover:text-[#f7f7f8] mb-5 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Overview</span>
        </Link>

        <div className="flex justify-center mb-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#a020ff] to-[#7a1cf8] flex items-center justify-center text-white shadow-[0_0_28px_rgba(147,18,255,0.5)]">
            <Zap className="w-6 h-6 fill-current" />
          </div>
        </div>
        <h1 className="rv-display-font text-3xl font-bold tracking-tight text-[#f7f7f8]">
          <span className="rv-violet-text">VisionCart</span> AI
        </h1>
        <p className="mt-1.5 font-mono text-[11px] text-[#b8b5c0] tracking-wider uppercase">
          Retail Vision Checkout & Inventory Access
        </p>
      </div>

      <div className="relative z-10 mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="rv-glass rv-top-glow-line relative overflow-hidden py-7 px-6 sm:px-8 rounded-[14px]">
          <img
            src={DASHBOARD_TOP_GLOW_URL}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute top-0 left-1/2 -translate-x-1/2 w-[90%] h-[22px] object-cover"
            style={{ mixBlendMode: 'screen' }}
          />

          {/* Sign In / Create Account Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-black/60 border border-white/10 mb-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all ${
                mode === 'login'
                  ? 'rv-btn-primary text-white'
                  : 'text-[#b8b5c0] hover:text-[#f7f7f8]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2 rounded-full text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all ${
                mode === 'register'
                  ? 'rv-btn-primary text-white'
                  : 'text-[#b8b5c0] hover:text-[#f7f7f8]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create Account</span>
            </button>
          </div>

          {error && (
            <div className="mb-5 p-3 bg-[#f03b2a]/15 border border-[#f03b2a]/40 rounded-xl text-xs text-[#f7f7f8] flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 text-[#f03b2a] flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#f7f7f8] mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#b8b5c0]">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Vyas"
                    className="w-full bg-[#0a0710] border border-white/15 rounded-xl pl-9 pr-3 py-2.5 text-xs text-[#f7f7f8] placeholder-[#b8b5c0] focus:outline-none focus:border-[#9312ff] transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#f7f7f8] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#b8b5c0]">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@visioncart.ai"
                  className="w-full bg-[#0a0710] border border-white/15 rounded-xl pl-9 pr-3 py-2.5 text-xs text-[#f7f7f8] placeholder-[#b8b5c0] focus:outline-none focus:border-[#9312ff] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#f7f7f8] mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#b8b5c0]">
                  <KeyRound className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Minimum 6 characters' : '••••••••'}
                  className="w-full bg-[#0a0710] border border-white/15 rounded-xl pl-9 pr-10 py-2.5 text-xs text-[#f7f7f8] placeholder-[#b8b5c0] focus:outline-none focus:border-[#9312ff] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#b8b5c0] hover:text-[#f7f7f8] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Account Role Selector (Admin vs Cashier) during Registration */}
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#f7f7f8] mb-2">
                  Select Account Type
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('CASHIER')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedRole === 'CASHIER'
                        ? 'bg-[#45b558]/15 border-[#45b558] text-[#f7f7f8] shadow-[0_0_16px_rgba(69,181,88,0.2)]'
                        : 'bg-[#0a0710] border-white/12 text-[#b8b5c0] hover:border-white/25 hover:text-[#f7f7f8]'
                    }`}
                  >
                    <div className="flex items-center space-x-1.5 font-semibold text-xs">
                      <UserCheck
                        className={`w-4 h-4 ${
                          selectedRole === 'CASHIER' ? 'text-[#45b558]' : 'text-[#b8b5c0]'
                        }`}
                      />
                      <span>Cashier</span>
                    </div>
                    <p className="text-[10px] text-[#b8b5c0] mt-1 leading-snug">
                      Live counter POS, scanning & GST billing
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole('ADMIN')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedRole === 'ADMIN'
                        ? 'bg-[#9312ff]/20 border-[#9312ff] text-[#f7f7f8] shadow-[0_0_16px_rgba(147,18,255,0.28)]'
                        : 'bg-[#0a0710] border-white/12 text-[#b8b5c0] hover:border-white/25 hover:text-[#f7f7f8]'
                    }`}
                  >
                    <div className="flex items-center space-x-1.5 font-semibold text-xs">
                      <ShieldCheck
                        className={`w-4 h-4 ${
                          selectedRole === 'ADMIN' ? 'text-[#c77dff]' : 'text-[#b8b5c0]'
                        }`}
                      />
                      <span>Admin</span>
                    </div>
                    <p className="text-[10px] text-[#b8b5c0] mt-1 leading-snug">
                      Analytics, inventory CRUD, corrections & POS
                    </p>
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="rv-btn-primary w-full mt-2 py-3 px-4 rounded-full font-semibold text-xs flex items-center justify-center space-x-2 disabled:opacity-60"
            >
              {mode === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {isLoading
                      ? 'Creating Account...'
                      : `Create ${selectedRole === 'ADMIN' ? 'Admin' : 'Cashier'} Account`}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>{isLoading ? 'Signing in...' : 'Sign In'}</span>
                </>
              )}
            </button>
          </form>

          {/* Optional Demo Quick-Fill (development / explicitly enabled only) */}
          {showDemoLogin && (
            <div className="mt-6 pt-5 border-t border-white/[0.08]">
              <span className="block text-[10px] font-mono text-[#b8b5c0] uppercase tracking-wider text-center mb-2.5">
                Quick Demo Access
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => handleFillDemo('admin@visioncart.local', 'Admin@1234')}
                  className="p-2 rounded-xl border border-[#9312ff]/35 bg-[#9312ff]/10 hover:bg-[#9312ff]/20 text-[#d8b4fe] text-xs font-medium flex flex-col items-center justify-center space-y-0.5 transition-colors"
                >
                  <div className="flex items-center space-x-1 font-semibold text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Admin Demo</span>
                  </div>
                  <span className="text-[10px] text-[#b8b5c0]">admin@visioncart.local</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFillDemo('cashier@visioncart.local', 'Cashier@1234')}
                  className="p-2 rounded-xl border border-[#45b558]/35 bg-[#45b558]/10 hover:bg-[#45b558]/20 text-[#45b558] text-xs font-medium flex flex-col items-center justify-center space-y-0.5 transition-colors"
                >
                  <div className="flex items-center space-x-1 font-semibold text-[11px]">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Cashier Demo</span>
                  </div>
                  <span className="text-[10px] text-[#b8b5c0]">cashier@visioncart.local</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
