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
        ember: "#f0876a",
        rust: "#c8553d",
        cocoa: "#5a3a2e",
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
          "50%": { transform: "translate3d(var(--dx,20px),var(--dy,-30px),0) rotate(calc(var(--r,0deg) + 4deg))" },
        },
        pulseDot: { "0%,100%": { opacity: "1", transform: "scale(1)" }, "50%": { opacity: ".35", transform: "scale(.8)" } },
        fadeUp: { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
        scroll: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        spin: { to: { transform: "rotate(360deg)" } },
      },
      animation: {
        drift: "drift var(--t,22s) ease-in-out infinite",
        pulseDot: "pulseDot 1.2s ease-in-out infinite",
        fadeUp: "fadeUp .25s ease-out both",
        scroll: "scroll 40s linear infinite",
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
} satisfies Config;
