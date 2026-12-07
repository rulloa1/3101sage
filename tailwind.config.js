/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dark operations shell
        // Dark operations shell. Every neutral surface and text colour reads a
        // CSS variable, so html.theme-light can swap the palette in one place
        // (src/index.css). Dark values are the original ones.
        shell: {
          950: 'rgb(var(--shell-950) / <alpha-value>)',
          900: 'rgb(var(--shell-900) / <alpha-value>)',
          850: 'rgb(var(--shell-850) / <alpha-value>)',
          800: 'rgb(var(--shell-800) / <alpha-value>)',
          700: 'rgb(var(--shell-700) / <alpha-value>)',
          600: 'rgb(var(--shell-600) / <alpha-value>)',
          500: 'rgb(var(--shell-500) / <alpha-value>)',
        },
        // Foreground on neutral surfaces: white on dark, ink on light.
        // `fg` with an alpha (bg-fg/[0.06], border-fg/10) is the hairline and
        // hover tint that used to be white-at-low-opacity.
        fg: {
          DEFAULT: 'rgb(var(--fg) / <alpha-value>)',
          2: 'rgb(var(--fg-2) / <alpha-value>)',
          3: 'rgb(var(--fg-3) / <alpha-value>)',
          muted: 'rgb(var(--fg-muted) / <alpha-value>)',
          subtle: 'rgb(var(--fg-subtle) / <alpha-value>)',
        },
        // Brand accent follows the brand mode (src/index.css): OYO red while
        // the franchise is active, the warm Thirty-One Sage brown once
        // VITE_BRAND_MODE=independent puts html.brand-independent on the page.
        brand: {
          300: 'rgb(var(--brand-300) / <alpha-value>)',
          400: 'rgb(var(--brand-400) / <alpha-value>)',
          500: 'rgb(var(--brand-500) / <alpha-value>)',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
        },
        navy: {
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
        ink: {
          700: '#2b3038',
          800: '#1c2026',
          900: '#14171c',
          950: '#0d0f12',
        },
        bone: {
          50: '#faf9f6',
          100: '#f5f2ec',
          200: '#ebe6dc',
          300: '#dcd4c5',
        },
        brass: {
          200: '#e7d9be',
          300: '#d4bc94',
          400: '#c2a578',
          500: '#ab8a59',
          600: '#8d6f43',
          700: '#6d552f',
        },
        gold: {
          500: '#eab308',
          600: '#ca8a04',
          700: '#a16207',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      spacing: {
        '4.5': '1.125rem',
      },
      boxShadow: {
        'xs': '0 1px 2px 0 rgba(15, 23, 42, 0.06)',
        'soft': '0 1px 2px rgba(16, 20, 26, 0.04), 0 8px 24px -18px rgba(16, 20, 26, 0.28)',
        'card-hover': '0 2px 4px rgba(16, 20, 26, 0.04), 0 18px 36px -24px rgba(16, 20, 26, 0.34)',
        'panel': '0 1px 2px rgba(16, 20, 26, 0.05), 0 24px 48px -32px rgba(16, 20, 26, 0.30)',
        'gold-glow': '0 0 20px -3px rgba(194, 165, 120, 0.35)',
        'rail': '0 18px 40px -28px rgba(0, 0, 0, 0.9)',
        'lift': '0 16px 32px -20px rgba(0, 0, 0, 0.85)',
      },
      blur: {
        'xs': '2px',
      },
      keyframes: {
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        cardIn: {
          from: { opacity: '0', transform: 'translateY(10px) scale(0.99)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        scaleIn: {
          from: { opacity: '0', transform: 'translateY(8px) scale(0.97)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
      },
      animation: {
        fadeIn: 'fadeIn 0.18s ease-out both',
        slideUp: 'slideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) both',
        cardIn: 'cardIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both',
        scaleIn: 'scaleIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) both',
      },
    },
  },
  plugins: [],
}
