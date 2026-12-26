/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#000000",
        surface: "#1e1e1e",
        "surface-2": "#2e2e2e",
        "surface-3": "#3c3c3c",
        graphite: "#181818",
        "graphite-2": "#1e1e1e",
        success: "#e1e1e1",
        warn: "#e1e1e1",
        danger: "#e1e1e1",
        chrome: {
          50: "#ffffff",
          100: "#f7f7f7",
          200: "#eaeaea",
          300: "#cccccc",
          400: "#a6a6a6",
          500: "#939393",
          600: "#737373",
          700: "#4a4a4a",
          800: "#2e2e2e",
          900: "#1e1e1e",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Text",
          "SF Pro Display",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Display",
          "SF Pro Text",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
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
