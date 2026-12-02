import React from 'react';

/**
 * Custom SkyGuard AI Brand Logo:
 * Earth globe with green continents & cyan oceans, orbiting weather cloud, and golden thunderbolt.
 */
export default function SkyGuardLogo({ size = 40, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="SkyGuard AI Earth & Weather Logo"
    >
      <defs>
        <linearGradient id="sg-ocean" x1="8" y1="8" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0ea5e9" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id="sg-land" x1="16" y1="14" x2="46" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
        <linearGradient id="sg-bolt" x1="36" y1="22" x2="48" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Outer Atmosphere Halo */}
      <circle cx="32" cy="33" r="24" stroke="#22c55e" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 3" />

      {/* Earth Sphere */}
      <circle cx="32" cy="33" r="20" fill="url(#sg-ocean)" />

      {/* Stylized Earth Continents (including India-inspired peninsula) */}
      <path
        d="M21 20C25 18 31 19 34 23C37 27 33 32 35 37C36 40 31 46 28 45C25 44 25 39 22 36C18 33 17 22 21 20Z"
        fill="url(#sg-land)"
      />
      <path
        d="M39 21C43 22 48 27 47 33C46 38 42 40 39 38C37 36 40 31 38 27C37 24 37 21 39 21Z"
        fill="url(#sg-land)"
        opacity="0.9"
      />

      {/* Specular Shine */}
      <ellipse cx="24" cy="22" rx="7" ry="4" transform="rotate(-25 24 22)" fill="white" fillOpacity="0.18" />

      {/* Weather Cloud Top-Left */}
      <path
        d="M14 23C11.8 23 10 21.2 10 19C10 17 11.5 15.3 13.4 15C14.3 12.1 17 10 20.2 10C24 10 27.1 13 27.2 16.8C29 17.2 30.3 18.8 30.3 20.7C30.3 22.9 28.5 23 26.2 23H14Z"
        fill="#f8fafc"
        stroke="#bae6fd"
        strokeWidth="1.2"
      />

      {/* Golden Lightning Bolt */}
      <path
        d="M44 12L36 25H42L38 36L50 22H44L48 12H44Z"
        fill="url(#sg-bolt)"
        stroke="#fef08a"
        strokeWidth="0.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
