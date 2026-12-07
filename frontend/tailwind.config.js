/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#000000",
        graphite: "#111111",
        "graphite-2": "#161616",
        chrome: {
          50: "#fafafa",
          100: "#f1f1f1",
          200: "#dedede",
          300: "#c4c4c4",
          400: "#a3a3a3",
          500: "#8a8a8a",
          600: "#6b6b6b",
          700: "#4a4a4a",
          800: "#2c2c2c",
          900: "#181818",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "SF Pro Display",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
      },
      boxShadow: {
        metal: "0 12px 40px -12px rgba(255,255,255,0.25), inset 0 1px 0 rgba(255,255,255,0.65)",
        glow: "0 0 30px rgba(255,255,255,0.14)",
        "inner-line": "inset 0 1px 0 rgba(255,255,255,0.06)",
      },
      backgroundImage: {
        chrome:
          "linear-gradient(135deg, #ffffff 0%, #d9d9d9 28%, #7d7d7d 52%, #f4f4f4 72%, #9c9c9c 100%)",
        "chrome-soft":
          "linear-gradient(160deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.02) 45%, rgba(255,255,255,0.08) 100%)",
        "metal-card":
          "linear-gradient(150deg, #171717 0%, #0b0b0b 46%, #141414 100%)",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translate3d(0,0,0) scale(1)" },
          "50%": { transform: "translate3d(0,-18px,0) scale(1.04)" },
        },
        sweep: {
          "0%": { transform: "translateX(-120%) rotate(8deg)" },
          "100%": { transform: "translateX(220%) rotate(8deg)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "0.35" },
          "50%": { opacity: "0.7" },
        },
      },
      animation: {
        float: "float 9s ease-in-out infinite",
        "float-slow": "float 14s ease-in-out infinite",
        sweep: "sweep 7s ease-in-out infinite",
        shimmer: "shimmer 2.4s linear infinite",
        "pulse-soft": "pulseSoft 4s ease-in-out infinite",
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};
