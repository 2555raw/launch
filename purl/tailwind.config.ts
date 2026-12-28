import type { Config } from 'tailwindcss'

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0e090a', 2: '#150d0f', 3: '#1c1215', 4: '#251719' },
        line: 'rgba(255,240,235,0.08)',
        cream: '#f6f1ea',
        mute: '#a99b98',
        dim: '#6f6264',
        violet: { DEFAULT: '#9b5cf0', soft: '#c7a6ff', deep: '#5d2fa8' },
        ember: { DEFAULT: '#e5532b', soft: '#ff8a5c', deep: '#8f2a17' },
        yarn: { orange: '#e8862e', brown: '#5b3423', lime: '#b9d84a' },
      },
      fontFamily: {
        sans: ['"Inter Tight Variable"', '"PingFang SC"', '"Noto Sans SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      letterSpacing: { tightest: '-0.055em' },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'none' } },
        pulseDot: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.35' } },
      },
      animation: {
        rise: 'rise .8s cubic-bezier(.2,.7,.2,1) both',
        pulseDot: 'pulseDot 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
} satisfies Config
