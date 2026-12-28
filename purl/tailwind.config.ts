import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: 'rgb(var(--ink) / <alpha-value>)', 2: 'rgb(var(--ink2) / <alpha-value>)', 3: 'rgb(var(--ink3) / <alpha-value>)', 4: 'rgb(var(--ink4) / <alpha-value>)' },
        line: 'rgb(var(--line) / var(--line-a))',
        cream: 'rgb(var(--cream) / <alpha-value>)',
        mute: 'rgb(var(--mute) / <alpha-value>)',
        dim: 'rgb(var(--dim) / <alpha-value>)',
        white: 'rgb(var(--hl) / <alpha-value>)',
        violet: { DEFAULT: 'rgb(var(--acc) / <alpha-value>)', soft: 'rgb(var(--acc-soft) / <alpha-value>)', deep: 'rgb(var(--acc-deep) / <alpha-value>)' },
        ember: { DEFAULT: '#e5532b', soft: '#ff8a5c', deep: '#8f2a17' },
        yarn: { orange: '#e8862e', brown: '#5b3423', lime: '#b9d84a' },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: { lg: 'calc(var(--r) * 0.55)', xl: 'calc(var(--r) * 0.75)', '2xl': 'var(--r)' },
      letterSpacing: { tightest: '-0.055em' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'none' } },
        pulseDot: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.35' } },
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
      },
      animation: {
        rise: 'rise .8s cubic-bezier(.2,.7,.2,1) both',
        pulseDot: 'pulseDot 1.8s ease-in-out infinite',
        marquee: 'marquee 48s linear infinite',
      },
    },
  },
  plugins: [],
} satisfies Config
