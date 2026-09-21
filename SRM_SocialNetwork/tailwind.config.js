/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        srm: {
          blue: "#003366",
          gold: "#D4AF37",
          accent: "#2563EB",
          light: "#F8FAFC",
          dark: "#0F172A",
          card: "#1E293B"
        },
      },
    },
  },
  plugins: [],
};
