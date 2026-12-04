import React, { useEffect, useRef, useState } from 'react';

export const GLOW_VIDEO_URL =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/e859f229-8ebd-43fb-a5a0-58006ba75327.mp4';

export const DASHBOARD_TOP_GLOW_URL =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/e0e14572-12e1-4c08-b471-a21521844945.png';

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Full-viewport static procedural starfield canvas on pure black (#000000).
 * Never animated with JS or CSS.
 */
export const StarfieldCanvas: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, vw, vh);

      const rand = mulberry32(20261204);
      const count = Math.min(340, Math.max(120, Math.floor((vw * vh) / 5600)));

      for (let i = 0; i < count; i++) {
        const x = rand() * vw;
        const y = rand() * vh;
        const r = 0.4 + Math.pow(rand(), 2.4) * 1.2;
        const alpha = 0.14 + rand() * 0.56;
        const tint = rand();
        ctx.fillStyle =
          tint > 0.88
            ? `rgba(216, 180, 254, ${alpha.toFixed(2)})`
            : `rgba(247, 247, 248, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`fixed inset-0 w-screen h-screen pointer-events-none ${className}`}
    />
  );
};

/**
 * Fallback arching violet/magenta planet rim rendered with a smooth polar/radial LUT.
 * Fades out cleanly when desktop glow video becomes active so there is never a double arc.
 */
export const PlanetRimCanvas: React.FC<{
  visible?: boolean;
  className?: string;
  style?: React.CSSProperties;
}> = ({ visible = true, className = '', style }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderRim = () => {
      const targetW = canvas.clientWidth || window.innerWidth;
      const targetH = canvas.clientHeight || 420;
      if (targetW <= 0 || targetH <= 0) return;

      const rw = Math.max(180, Math.min(900, Math.round(targetW * 0.5)));
      const rh = Math.max(100, Math.min(420, Math.round(targetH * 0.5)));
      canvas.width = rw;
      canvas.height = rh;

      const img = ctx.createImageData(rw, rh);
      const data = img.data;

      const cx = rw * 0.5;
      const radius = rw * 1.25;
      const horizonY = rh * 0.54;
      const cy = horizonY + radius;

      const lutSize = 512;
      const lutR = new Uint8Array(lutSize);
      const lutG = new Uint8Array(lutSize);
      const lutB = new Uint8Array(lutSize);
      const lutA = new Uint8Array(lutSize);

      for (let i = 0; i < lutSize; i++) {
        const u = -0.35 + (i / (lutSize - 1)) * 1.0;
        let rCol = 0;
        let gCol = 0;
        let bCol = 0;
        let alpha = 0;

        if (u < 0) {
          const inside = Math.exp(u * 28);
          const rimCore = Math.exp(u * 78);
          rCol = Math.round(145 * inside + 75 * rimCore);
          gCol = Math.round(28 * inside + 70 * rimCore);
          bCol = Math.round(245 * inside + 10 * rimCore);
          alpha = Math.round(Math.min(255, 210 * inside));
        } else {
          const tightRim = Math.exp(-u * 50);
          const midGlow = Math.exp(-u * 11);
          const outerHalo = Math.exp(-u * 4.5);

          rCol = Math.min(255, Math.round(235 * tightRim + 165 * midGlow + 78 * outerHalo));
          gCol = Math.min(255, Math.round(115 * tightRim + 28 * midGlow + 12 * outerHalo));
          bCol = Math.min(255, Math.round(255 * tightRim + 255 * midGlow + 165 * outerHalo));
          alpha = Math.min(255, Math.round(245 * tightRim + 180 * midGlow + 90 * outerHalo));
        }

        lutR[i] = rCol;
        lutG[i] = gCol;
        lutB[i] = bCol;
        lutA[i] = alpha;
      }

      for (let py = 0; py < rh; py++) {
        const dy = py - cy;
        const topEdgeFade = Math.min(1, py / (rh * 0.14));
        const bottomEdgeFade = Math.min(1, Math.max(0, (rh - py) / (rh * 0.24)));
        const vFade = topEdgeFade * bottomEdgeFade;

        for (let px = 0; px < rw; px++) {
          const dx = px - cx;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const angle = Math.atan2(dx, -dy);
          const polarFade = Math.exp(-(angle * angle) * 3.8);

          const u = (dist - radius) / (rw * 0.42);
          const lutNorm = (u + 0.35) / 1.0;

          let idx = Math.floor(lutNorm * (lutSize - 1));
          if (idx < 0) idx = 0;
          if (idx >= lutSize) idx = lutSize - 1;

          const outIdx = (py * rw + px) * 4;
          const strength = polarFade * vFade;
          data[outIdx] = lutR[idx];
          data[outIdx + 1] = lutG[idx];
          data[outIdx + 2] = lutB[idx];
          data[outIdx + 3] = Math.round(lutA[idx] * strength);
        }
      }

      ctx.putImageData(img, 0, 0);
    };

    renderRim();
    window.addEventListener('resize', renderRim);
    return () => window.removeEventListener('resize', renderRim);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
      style={{
        mixBlendMode: 'screen',
        opacity: visible ? 1 : 0,
        transition: 'opacity 0.6s ease',
        ...style,
      }}
    />
  );
};

/**
 * Full-bleed desktop-landscape glow video with radial edge feathering so zero rectangular seam ever shows.
 */
export const DesktopGlowVideo: React.FC<{
  enabled: boolean;
  onReadyChange?: (ready: boolean) => void;
  className?: string;
}> = ({ enabled, onReadyChange, className = '' }) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setReady(false);
      onReadyChange?.(false);
    }
  }, [enabled, onReadyChange]);

  if (!enabled) return null;

  const markReady = () => {
    if (!ready) {
      setReady(true);
      onReadyChange?.(true);
    }
  };

  return (
    <video
      src={GLOW_VIDEO_URL}
      muted
      autoPlay
      loop
      playsInline
      onCanPlay={markReady}
      onPlaying={markReady}
      aria-hidden="true"
      className={`pointer-events-none select-none object-cover ${className}`}
      style={{
        mixBlendMode: 'screen',
        opacity: ready ? 0.92 : 0,
        transition: 'opacity 0.8s ease',
        maskImage:
          'linear-gradient(to bottom, rgba(0,0,0,1) 65%, rgba(0,0,0,0) 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, rgba(0,0,0,1) 65%, rgba(0,0,0,0) 100%)',
      }}
    />
  );
};

/**
 * Shared dark cosmic backdrop for secondary authenticated routes.
 */
export const RoyalVioletBackdrop: React.FC<{ subtleRim?: boolean }> = ({ subtleRim = true }) => {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <StarfieldCanvas />
      {subtleRim && (
        <PlanetRimCanvas className="absolute top-0 left-0 w-full h-[320px] opacity-45" />
      )}
    </div>
  );
};
