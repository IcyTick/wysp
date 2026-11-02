import { useId } from 'react';
import { cn } from '@/shared/lib/cn';

/** Official WYSP mark (from the supplied WYSP_light_spirit.svg). Scales from 20px to illustration size. */
export function LogoMark({ size = 30, className }: { size?: number; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const filter = `wysp-blur-${uid}`;
  const clip = `wysp-clip-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 30 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <g clipPath={`url(#${clip})`}>
        <g opacity="0.2" filter={`url(#${filter})`}>
          <circle cx="15" cy="15" r="9" fill="#8DEBFF" />
        </g>
        <ellipse
          opacity="0.65"
          cx="9.91282"
          cy="9.37962"
          rx="4.5"
          ry="6.9"
          transform="rotate(-28 9.91282 9.37962)"
          fill="#B8A5FF"
        />
        <ellipse
          opacity="0.75"
          cx="18.9362"
          cy="9.4937"
          rx="4.05"
          ry="6.9"
          transform="rotate(28 18.9362 9.4937)"
          fill="#8DEBFF"
        />
        <path
          d="M15.1558 6.6001C21.2015 11.2501 20.5969 17.0626 17.5741 19.9688C15.7604 22.2938 13.9467 23.4563 13.9467 25.2001C10.9238 22.8751 9.11012 17.0626 10.9238 13.5751C12.7375 10.6688 14.5512 10.0876 15.1558 6.6001Z"
          fill="#D9F9FF"
        />
        <circle cx="26.0996" cy="23.1001" r="1.5" fill="#FFD98A" />
        <circle cx="4.59961" cy="25.6001" r="1" fill="#8DEBFF" />
      </g>
      <defs>
        <filter
          id={filter}
          x="-1.2"
          y="-1.2"
          width="32.4"
          height="32.4"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="3.6" result="blur" />
        </filter>
        <clipPath id={clip}>
          <rect width="30" height="30" fill="white" />
        </clipPath>
      </defs>
    </svg>
  );
}

/** Mark + lowercase wordmark, as in the sidebar and auth headers. */
export function Logo({
  className,
  markSize = 30,
  wordmarkClassName,
}: {
  className?: string;
  markSize?: number;
  wordmarkClassName?: string;
}) {
  return (
    <span className={cn('text-ink inline-flex items-center gap-2', className)} aria-label="wysp">
      <LogoMark size={markSize} />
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
