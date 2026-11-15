import { useId } from 'react';
import { cn } from '@/shared/lib/cn';

export interface LogoMarkProps {
  size?: number;
  className?: string;
  animated?: boolean;
}

/**
 * Official WYSP Light Spirit mark.
 * Directly based on the reference SVG:
 * Luminous spirit featuring fluttering wings, body tilting and moving around / forward / backward,
 * glow aura, and exactly the two circular particles from the SVG with a luminous glowing effect.
 * The animation gently decelerates and stops slowly when hovered.
 */
export function LogoMark({ size = 30, className, animated = true }: LogoMarkProps) {
  const uid = useId().replace(/:/g, '');
  const filter = `wysp-blur-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="-4 -4 38 38"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="xMidYMid meet"
      className={cn('overflow-visible select-none shrink-0 aspect-square wysp-logo-mark', className)}
      aria-hidden="true"
      focusable="false"
    >
      {/* The Light Spirit: Glow Aura + Wings + Flame Body */}
      <g className={cn(animated && 'wysp-spirit')}>
        {/* Luminous Glow Aura (from SVG: cx=15, cy=15, r=9, fill=#8DEBFF) */}
        <circle
          cx="15"
          cy="15"
          r="9"
          fill="#8DEBFF"
          filter={`url(#${filter})`}
          className={cn(animated && 'wysp-glow')}
        />

        {/* Left Fluttering Wing (from SVG: cx=9.91282, cy=9.37962, rx=4.5, ry=6.9, rotate -28, fill=#B8A5FF) */}
        <ellipse
          opacity="0.65"
          cx="9.91282"
          cy="9.37962"
          rx="4.5"
          ry="6.9"
          transform="rotate(-28 9.91282 9.37962)"
          fill="#B8A5FF"
          className={cn(animated && 'wysp-wing-left')}
        />

        {/* Right Fluttering Wing (from SVG: cx=18.9362, cy=9.4937, rx=4.05, ry=6.9, rotate 28, fill=#8DEBFF) */}
        <ellipse
          opacity="0.75"
          cx="18.9362"
          cy="9.4937"
          rx="4.05"
          ry="6.9"
          transform="rotate(28 18.9362 9.4937)"
          fill="#8DEBFF"
          className={cn(animated && 'wysp-wing-right')}
        />

        {/* Spirit Body Core (from SVG: flame path, tilts to sides) */}
        <path
          d="M15.1558 6.6001C21.2015 11.2501 20.5969 17.0626 17.5741 19.9688C15.7604 22.2938 13.9467 23.4563 13.9467 25.2001C10.9238 22.8751 9.11012 17.0626 10.9238 13.5751C12.7375 10.6688 14.5512 10.0876 15.1558 6.6001Z"
          fill="#D9F9FF"
          className={cn(animated && 'wysp-body')}
        />
      </g>

      {/* The Two Circular Light Particles from the Reference SVG with Glowing Effect */}
      {/* 1. Gold Particle (from SVG: cx=26.0996, cy=23.1001, r=1.5, fill=#FFD98A) */}
      <circle
        cx="26.0996"
        cy="23.1001"
        r="1.5"
        fill="#FFD98A"
        className={cn(animated && 'wysp-spark-gold')}
      />

      {/* 2. Cyan Particle (from SVG: cx=4.59961, cy=25.6001, r=1, fill=#8DEBFF) */}
      <circle
        cx="4.59961"
        cy="25.6001"
        r="1"
        fill="#8DEBFF"
        className={cn(animated && 'wysp-spark-cyan')}
      />

      <defs>
        <filter
          id={filter}
          x="-10"
          y="-10"
          width="50"
          height="50"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="3.6" result="blur" />
        </filter>
      </defs>
    </svg>
  );
}

export interface LogoProps {
  className?: string;
  markSize?: number;
  wordmarkClassName?: string;
  animated?: boolean;
}

/** Mark + lowercase wordmark, as in the sidebar and auth headers. */
export function Logo({
  className,
  markSize = 30,
  wordmarkClassName,
  animated = true,
}: LogoProps) {
  return (
    <span
      className={cn('text-ink inline-flex items-center gap-2 select-none group/logo', className)}
      aria-label="wysp"
    >
      <LogoMark size={markSize} animated={animated} />
      <span
        className={cn(
          'text-[1.625rem] font-normal leading-none tracking-[-0.01em]',
          wordmarkClassName,
        )}
        aria-hidden="true"
      >
        wysp
      </span>
    </span>
  );
}
