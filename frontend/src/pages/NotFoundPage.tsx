import React from 'react';
import { Link } from 'react-router-dom';
import { Zap } from 'lucide-react';
import { RoyalVioletBackdrop } from '../components/RoyalVioletSky';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="relative min-h-screen bg-black flex flex-col items-center justify-center p-4 text-[#f7f7f8]">
      <RoyalVioletBackdrop subtleRim={true} />
      <div className="relative z-10 rv-glass rv-top-glow-line rounded-[14px] p-8 max-w-md text-center">
        <div className="w-16 h-16 bg-gradient-to-br from-[#a020ff]/25 to-[#7a1cf8]/25 text-[#c77dff] rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[#9312ff]/40">
          <Zap className="w-8 h-8 fill-current" />
        </div>
        <h1 className="rv-display-font text-3xl font-bold text-[#f7f7f8] mb-2">404</h1>
        <p className="text-sm font-semibold text-[#f7f7f8] mb-1">Page Not Found</p>
        <p className="text-xs text-[#b8b5c0] mb-6">
          The requested route does not exist in VisionCart AI.
        </p>
        <Link
          to="/"
          className="rv-btn-primary inline-block font-semibold px-6 py-2.5 rounded-full text-xs"
        >
          Return to Application
        </Link>
      </div>
    </div>
  );
};
