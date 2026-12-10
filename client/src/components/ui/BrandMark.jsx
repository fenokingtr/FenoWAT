import React from 'react';

export function BrandMark({ size = 32 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#141418" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
      <path d="M10 10H26V14.2H14.6V17.4H23.2V21.4H14.6V26.5H10V10Z" fill="#f4f4f6" />
      <rect x="21.5" y="21.5" width="5" height="5" rx="1.4" fill="#e11d48" />
    </svg>
  );
}
