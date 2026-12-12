import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // STEM teal (2026-12 redesign). Video compositions never use brand-*, so this changes
        // the app only; rendered clips keep their own palette.
        brand: {
          50: '#EEF7F8',
          100: '#D5ECEF',
          200: '#ACD8DE',
          300: '#7BBCC6',
          400: '#4A9DAB',
          500: '#2A8293',
          600: '#1B6C80',
          700: '#175A6B',
          800: '#154A58',
          900: '#133D49',
          950: '#0A252D',
        },
        // The sidebar: one tone step off the white work area, like the video platforms' shells.
        frame: '#F7F7F8',
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        // The app's own face. `sans` stays as it was because video compositions inherit it.
        ui: ['Be Vietnam Pro', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
      },
    },
  },
  plugins: [],
};
export default config;
