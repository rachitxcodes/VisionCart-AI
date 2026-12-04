import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types';
import { RoyalVioletBackdrop } from './RoyalVioletSky';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, token } = useAuth();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="relative min-h-screen bg-black flex flex-col items-center justify-center p-4 text-[#f7f7f8]">
        <RoyalVioletBackdrop subtleRim={true} />
        <div className="relative z-10 rv-glass rv-top-glow-line border-[#f03b2a]/35 rounded-[14px] p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-[#f03b2a]/10 text-[#f03b2a] border border-[#f03b2a]/30 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl font-bold">403</span>
          </div>
          <h2 className="text-xl font-bold mb-2 text-[#f7f7f8]">Access Denied</h2>
          <p className="text-[#8b8988] text-sm mb-6">
            Your role (<span className="text-[#f03b2a] font-mono font-semibold">{user.role}</span>) does not have permission to view this page.
          </p>
          <a
            href="/cashier"
            className="rv-btn-primary inline-block font-semibold px-6 py-2.5 rounded-full text-sm"
          >
            Go to Cashier POS
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
