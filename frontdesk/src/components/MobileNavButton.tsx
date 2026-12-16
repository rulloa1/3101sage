import React from 'react';
import { AppIcon } from './AppIcon';

export const MobileNavButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="Open navigation menu"
    className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer shrink-0 transition-colors duration-state-change"
  >
    <AppIcon name="menu" size={20} />
  </button>
);
