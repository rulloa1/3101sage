import React from 'react';
import { BRAND } from '../constants/brand';

// The property's mark: the OYO logo while the franchise runs, the new logo
// (VITE_LOGO_URL) or the name's initials once the brand switch is flipped.
export default function BrandMark({ className = '' }) {
    if (BRAND.logo) {
        return <img src={BRAND.logo} alt={BRAND.name} className={`${className} object-contain`} />;
    }
    return (
        <span
            aria-label={BRAND.name}
            className={`${className} inline-flex items-center justify-center font-display font-bold leading-none tracking-tight text-ink-900`}
        >
            {BRAND.initials}
        </span>
    );
}
