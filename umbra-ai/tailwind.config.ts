import type { Config } from "tailwindcss";

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: v("bg"),
        side: v("side"),
        panel: v("panel"),
        surface: v("surface"),
        raised: v("raised"),
        line: v("line"),
        fg: v("fg"),
        muted: v("muted"),
        faint: v("faint"),
        priv: v("priv"),
        privfg: v("privfg"),
        ember: "#679ff3",
        rust: "#3a74cb",
        cocoa: "#2d3f5b",
        sky: "#5b8def",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      letterSpacing: { tightest: "-0.045em" },
      keyframes: {
        drift: {
          "0%,100%": { transform: "translate3d(0,0,0) rotate(var(--r,0deg))" },
          "50%": { transform: "translate3d(calc(var(--dx,20px) * 3),calc(var(--dy,-30px) * 3),0) rotate(calc(var(--r,0deg) + 10deg)) scale(1.08)" },
        },
        auroraA: {
          "0%": { transform: "translate3d(-8%,0,0) skewX(-14deg) scaleY(1)", opacity: ".75" },
          "33%": { transform: "translate3d(6%,-5%,0) skewX(6deg) scaleY(1.2)", opacity: "1" },
          "66%": { transform: "translate3d(12%,4%,0) skewX(14deg) scaleY(.9)", opacity: ".85" },
          "100%": { transform: "translate3d(-8%,0,0) skewX(-14deg) scaleY(1)", opacity: ".75" },
        },
        auroraB: {
          "0%": { transform: "translate3d(8%,3%,0) skewX(12deg) scaleY(1.1)", opacity: ".9" },
          "50%": { transform: "translate3d(-10%,-6%,0) skewX(-10deg) scaleY(.85)", opacity: ".65" },
          "100%": { transform: "translate3d(8%,3%,0) skewX(12deg) scaleY(1.1)", opacity: ".9" },
        },
        pulseDot: { "0%,100%": { opacity: "1", transform: "scale(1)" }, "50%": { opacity: ".35", transform: "scale(.8)" } },
        fadeUp: { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
        scroll: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        spin: { to: { transform: "rotate(360deg)" } },
      },
      animation: {
        drift: "drift var(--t,22s) ease-in-out infinite",
        auroraA: "auroraA var(--t,24s) ease-in-out infinite",
        auroraB: "auroraB var(--t,28s) ease-in-out infinite",
        pulseDot: "pulseDot 1.2s ease-in-out infinite",
        fadeUp: "fadeUp .25s ease-out both",
        scroll: "scroll 40s linear infinite",
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
} satisfies Config;
