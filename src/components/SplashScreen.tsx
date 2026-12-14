import { useEffect, useState } from 'react';

interface SplashScreenProps {
  engineReady: boolean;
  onComplete: () => void;
}

const SPLASH_DURATION_MS = 6200;
const FADE_OUT_MS = 550;

const SNOW_FLAKES = [
  { left: '6%', size: 5, delay: '0s', duration: '7.2s', opacity: 0.55 },
  { left: '14%', size: 3, delay: '1.1s', duration: '6.1s', opacity: 0.42 },
  { left: '22%', size: 6, delay: '0.4s', duration: '8.4s', opacity: 0.62 },
  { left: '31%', size: 4, delay: '2.3s', duration: '6.8s', opacity: 0.48 },
  { left: '39%', size: 5, delay: '0.8s', duration: '7.9s', opacity: 0.52 },
  { left: '47%', size: 3, delay: '1.9s', duration: '5.8s', opacity: 0.38 },
  { left: '55%', size: 6, delay: '0.2s', duration: '8.1s', opacity: 0.6 },
  { left: '64%', size: 4, delay: '2.7s', duration: '6.4s', opacity: 0.45 },
  { left: '72%', size: 5, delay: '1.5s', duration: '7.5s', opacity: 0.55 },
  { left: '81%', size: 4, delay: '0.6s', duration: '6.9s', opacity: 0.48 },
  { left: '89%', size: 6, delay: '2.1s', duration: '8.3s', opacity: 0.58 },
  { left: '95%', size: 3, delay: '1.3s', duration: '6.2s', opacity: 0.4 },
] as const;

function getStageMessage(progress: number): string {
  if (progress < 28) return '3B sahne ve dokular hazırlanıyor...';
  if (progress < 58) return 'Antakya & İskenderun yolları kuruluyor...';
  if (progress < 86) return 'Karakterler sahneye çıkıyor...';
  return 'Hazır!';
}

export function SplashScreen({ engineReady, onComplete }: SplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let fadeTimeout: number | undefined;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const linear = Math.min(1, elapsed / SPLASH_DURATION_MS);
      // Smooth Google Play style curve: brisk launch, steady middle, clean finish
      const eased =
        linear < 0.72
          ? (linear / 0.72) * 0.84
          : 0.84 + ((linear - 0.72) / 0.28) * 0.16;

      // Hold gently at 96% until 3D engine finishes initializing
      const capped = engineReady ? eased : Math.min(0.96, eased);
      const pct = Math.min(100, Math.round(capped * 100));
      setProgress(pct);

      if (linear >= 1 && engineReady) {
        setFadingOut(true);
        fadeTimeout = window.setTimeout(() => {
          onComplete();
        }, FADE_OUT_MS);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (fadeTimeout !== undefined) {
        window.clearTimeout(fadeTimeout);
      }
    };
  }, [engineReady, onComplete]);

  return (
    <div
      data-testid="splash-screen"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden px-6 py-10 transition-opacity duration-500 ${
        fadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 34%, rgba(180, 83, 9, 0.34) 0%, rgba(127, 29, 29, 0.22) 32%, #130d09 76%)',
        backgroundColor: '#130d09',
      }}
    >
      {/* Subtle Ambient Light Rays */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 40% at 50% 25%, rgba(251, 191, 36, 0.16), transparent 70%)',
        }}
      />

      {/* Gentle Animated Winter Snow Particles */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {SNOW_FLAKES.map((flake, idx) => (
          <span
            key={idx}
            className="animate-splash-snow absolute top-0 rounded-full bg-amber-50"
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              animationDelay: flake.delay,
              animationDuration: flake.duration,
              boxShadow: '0 0 8px rgba(255, 250, 240, 0.65)',
            }}
          />
        ))}
      </div>

      {/* Top Spacer for Vertical Balance */}
      <div className="h-4" />

      {/* Center Google Play Style Logo & Title */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="animate-splash-logo relative flex items-center justify-center">
          {/* Soft Backlight Halo */}
          <div
            aria-hidden="true"
            className="absolute h-40 w-40 rounded-full opacity-55 sm:h-48 sm:w-48"
            style={{
              background:
                'radial-gradient(circle, rgba(245, 158, 11, 0.45) 0%, rgba(220, 38, 38, 0.18) 52%, transparent 74%)',
            }}
          />
          <svg
            viewBox="0 0 180 180"
            className="relative h-32 w-32 drop-shadow-[0_14px_34px_rgba(0,0,0,0.65)] sm:h-40 sm:w-40"
            role="img"
            aria-label="Hatay Koşusu Logo"
          >
            <defs>
              <linearGradient id="splashArchFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2d1d13" />
                <stop offset="100%" stopColor="#160f0a" />
              </linearGradient>
              <linearGradient id="splashGoldGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fde68a" />
                <stop offset="55%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
              <linearGradient id="splashRunnerGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fb923c" />
                <stop offset="100%" stopColor="#dc2626" />
              </linearGradient>
            </defs>

            {/* Outer Ornamental Rounded Crest */}
            <rect
              x="14"
              y="14"
              width="152"
              height="152"
              rx="36"
              fill="url(#splashArchFill)"
              stroke="url(#splashGoldGrad)"
              strokeWidth="4.5"
            />
            {/* Inner Stone Arch Silhouette */}
            <path
              d="M44 142 V84 C44 54 64 36 90 36 C116 36 136 54 136 84 V142"
              fill="none"
              stroke="#fde68a"
              strokeOpacity="0.45"
              strokeWidth="3"
            />
            <path
              d="M34 142 H146"
              stroke="#f59e0b"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Dynamic Runner + Scarf Emblem */}
            <circle cx="96" cy="60" r="10.5" fill="#fde68a" />
            <path
              d="M84 74 C94 74 103 80 107 90 L121 102 L113 111 L98 99 L88 126 L75 122 L84 94 L68 90 L73 77 Z"
              fill="url(#splashRunnerGrad)"
            />
            {/* Flowing Scarf */}
            <path
              d="M86 74 C72 72 60 77 52 84 C61 85 72 84 82 81 Z"
              fill="#f8fafc"
            />
            {/* Speed Track Accent */}
            <path
              d="M48 132 L126 132"
              stroke="#f59e0b"
              strokeOpacity="0.55"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <h1 className="font-display mt-6 text-4xl font-black tracking-wide text-amber-50 drop-shadow-[0_4px_18px_rgba(0,0,0,0.75)] sm:text-5xl">
          HATAY KOŞUSU
        </h1>
        <p className="mt-2 text-xs font-semibold tracking-[0.28em] text-amber-300/85 uppercase sm:text-sm">
          Antakya · İskenderun 3D
        </p>
      </div>

      {/* Bottom Smooth Progress Bar & Percentage */}
      <div className="relative z-10 w-full max-w-sm pb-2">
        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-amber-100/85 sm:text-sm">
          <span className="truncate pr-3">{getStageMessage(progress)}</span>
          <span className="font-display font-bold tabular-nums text-amber-300">
            %{progress}
          </span>
        </div>

        <div
          className="h-2.5 w-full overflow-hidden rounded-full border border-amber-200/15"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full origin-left rounded-full transition-transform duration-150 ease-out"
            style={{
              transform: `scaleX(${Math.max(0.02, progress / 100)})`,
              background:
                'linear-gradient(90deg, #dc2626 0%, #f59e0b 55%, #fde68a 100%)',
              boxShadow: '0 0 14px rgba(245, 158, 11, 0.55)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
