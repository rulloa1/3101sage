import React from 'react';

interface OyoBrandMarkProps {
  size?: 'sm' | 'md';
}

export const OyoBrandMark: React.FC<OyoBrandMarkProps> = ({ size = 'md' }) => {
  const dims = size === 'sm' ? 'w-8 h-8 text-[11px]' : 'w-9 h-9 text-[12px]';
  return (
    <div
      className={`${dims} rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 font-display font-extrabold tracking-tight select-none shadow-xs`}
      aria-hidden="true"
    >
      OYO
    </div>
  );
};
