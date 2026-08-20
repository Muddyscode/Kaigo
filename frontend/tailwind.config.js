/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0B1220",
        panel: "#141C2E",
        line: "#243049",
        cream: "#E8E4D9",
        amber: "#F5B942",
        go: "#1F6F4A",
      },
      fontFamily: {
        display: ["Syne", "sans-serif"],
        sans: ["IBM Plex Sans", "sans-serif"],
      },
    },
  },
  plugins: [],
};
