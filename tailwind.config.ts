import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sand: "#F7F4EE",
        ink: "#16130F",
        muted: "#7A736A",
        line: "#E7E0D3",
        gold: {
          DEFAULT: "#B08D4F",
          soft: "#D8BE8A",
          light: "#F1E7D4",
          deep: "#8C6C34",
        },
        emeraldx: "#2F6B54",
        wine: "#8C3B3B",
      },
      fontFamily: {
        sans: ["Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Fraunces", "Cormorant Garamond", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(22,19,15,0.04), 0 12px 32px -18px rgba(22,19,15,0.18)",
        lift: "0 18px 50px -20px rgba(22,19,15,0.28)",
      },
      borderRadius: {
        xl2: "1.15rem",
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-600px 0" },
          "100%": { backgroundPosition: "600px 0" },
        },
      },
      animation: {
        fadeUp: "fadeUp .45s ease both",
      },
    },
  },
  plugins: [],
};

export default config;
