/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#12162b",
        surface: "#1a1f3a",
        raised: "#232950",
        line: "#2f3763",
        fg: "#eef0ff",
        muted: "#9aa2cf",
        me: "#ffb627",
        rival: "#3ddbd0",
        good: "#6ee7a0",
        bad: "#ff6b7a",
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["Figtree", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
