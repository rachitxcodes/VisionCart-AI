import React, { useEffect, useRef, useState } from 'react';

export const GLOW_VIDEO_URL =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/e859f229-8ebd-43fb-a5a0-58006ba75327.mp4';

export const DASHBOARD_TOP_GLOW_URL =
  'https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/e0e14572-12e1-4c08-b471-a21521844945.png';

/**
 * Deterministic PRNG so the starfield never flickers or moves between renders.
 */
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
      const count = Math.min(360, Math.max(140, Math.floor((vw * vh) / 5200)));

      for (let i = 0; i < count; i++) {
        const x = rand() * vw;
        const y = rand() * vh;
        const r = 0.45 + Math.pow(rand(), 2.2) * 1.35;
        const alpha = 0.16 + rand() * 0.68;
        const tint = rand();
        if (tint > 0.88) {
          ctx.fillStyle = `rgba(216, 180, 254, ${alpha.toFixed(2)})`;
        } else {
          ctx.fillStyle = `rgba(247, 247, 248, ${alpha.toFixed(2)})`;
        }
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
 * Fallback arching violet/magenta planet rim rendered with a smooth radial/polar color LUT.
 * Displays immediately before video loads, on mobile/portrait, and for reduced motion.
 */
export const PlanetRimCanvas: React.FC<{
  width?: number;
  height?: number;
  className?: string;
  style?: React.CSSProperties;
}> = ({ width, height, className = '', style }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderRim = () => {
      const targetW = width || canvas.clientWidth || window.innerWidth;
      const targetH = height || canvas.clientHeight || 420;
      if (targetW <= 0 || targetH <= 0) return;

      // Render into a half-res offscreen buffer with a polar/radial LUT for smooth banding-free glow
      const rw = Math.max(160, Math.min(840, Math.round(targetW * 0.5)));
      const rh = Math.max(100, Math.min(420, Math.round(targetH * 0.5)));
      canvas.width = rw;
      canvas.height = rh;

      const img = ctx.createImageData(rw, rh);
      const data = img.data;

      // Planet geometry: massive horizon arc centered below viewport
      const cx = rw * 0.5;
      const radius = rw * 1.12;
      const horizonY = rh * 0.48;
      const cy = horizonY + radius;

      // Precompute radial LUT (-1.0 inside planet ... 0 at rim ... +1.0 outer corona)
      const lutSize = 512;
      const lutR = new Uint8Array(lutSize);
      const lutG = new Uint8Array(lutSize);
      const lutB = new Uint8Array(lutSize);
      const lutA = new Uint8Array(lutSize);

      for (let i = 0; i < lutSize; i++) {
        // Map i in [0..511] to signed radial offset u in [-0.35 .. +0.65]
        const u = -0.35 + (i / (lutSize - 1)) * 1.0;
        let rCol = 0;
        let gCol = 0;
        let bCol = 0;
        let alpha = 0;

        if (u < 0) {
          // Inside planet body: sharp rim dropoff into deep violet shadow
          const inside = Math.exp(u * 26);
          const rimCore = Math.exp(u * 75);
          rCol = Math.round(145 * inside + 75 * rimCore);
          gCol = Math.round(28 * inside + 70 * rimCore);
          bCol = Math.round(245 * inside + 10 * rimCore);
          alpha = Math.round(Math.min(255, 220 * inside));
        } else {
          // Outer atmosphere corona: intense magenta-violet rim fading outward
          const tightRim = Math.exp(-u * 48);
          const midGlow = Math.exp(-u * 10.5);
          const outerHalo = Math.exp(-u * 4.2);

          rCol = Math.min(255, Math.round(235 * tightRim + 165 * midGlow + 78 * outerHalo));
          gCol = Math.min(255, Math.round(115 * tightRim + 28 * midGlow + 12 * outerHalo));
          bCol = Math.min(255, Math.round(255 * tightRim + 255 * midGlow + 165 * outerHalo));
          alpha = Math.min(255, Math.round(250 * tightRim + 185 * midGlow + 95 * outerHalo));
        }

        lutR[i] = rCol;
        lutG[i] = gCol;
        lutB[i] = bCol;
        lutA[i] = alpha;
      }

      for (let py = 0; py < rh; py++) {
        const dy = py - cy;
        // Fade cleanly near top/bottom edges so there is never a hard seam
        const topEdgeFade = Math.min(1, py / (rh * 0.14));
        const bottomEdgeFade = Math.min(1, Math.max(0, (rh - py) / (rh * 0.22)));
        const vFade = topEdgeFade * bottomEdgeFade;

        for (let px = 0; px < rw; px++) {
          const dx = px - cx;
          const dist = Math.sqrt(dx * dx + dy * dy);
          // Polar angular falloff so the sides taper smoothly to zero before horizontal edges
          const angle = Math.atan2(dx, -dy); // 0 at crest, +/- at sides
          const polarFade = Math.exp(-(angle * angle) * 4.6);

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
  }, [width, height]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
      style={{ mixBlendMode: 'screen', ...style }}
    />
  );
};

/**
 * Desktop-landscape-only glow video layered over the starfield at the top 1672x717 design-px.
 * Fades in over 0.8s once ready to play; omitted on mobile/portrait or reduced-motion.
 */
export const DesktopGlowVideo: React.FC<{
  enabled: boolean;
  className?: string;
}> = ({ enabled, className = '' }) => {
  const [ready, setReady] = useState(false);

  if (!enabled) return null;

  return (
    <video
      src={GLOW_VIDEO_URL}
      muted
      autoPlay
      loop
      playsInline
      onCanPlay={() => setReady(true)}
      onPlaying={() => setReady(true)}
      aria-hidden="true"
      className={`pointer-events-none select-none object-cover ${className}`}
      style={{
        mixBlendMode: 'screen',
        opacity: ready ? 1 : 0,
        transition: 'opacity 0.8s ease',
      }}
    />
  );
};

/**
 * Shared dark cosmic backdrop for secondary authenticated routes (/cashier, /admin/*, /guide, /login).
 */
export const RoyalVioletBackdrop: React.FC<{ subtleRim?: boolean }> = ({ subtleRim = true }) => {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <StarfieldCanvas />
      {subtleRim && (
        <PlanetRimCanvas className="absolute top-0 left-1/2 -translate-x-1/2 w-[140vw] max-w-[1672px] h-[340px] opacity-65" />
      )}
    </div>
  );
};
