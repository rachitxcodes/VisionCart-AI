/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        rv: {
          bg: '#000000',
          surface: '#0b0812',
          elevated: '#120d1d',
          text: '#f7f7f8',
          muted: '#8b8988',
          violet: '#9312ff',
          violetBright: '#a020ff',
          violetDeep: '#7a1cf8',
          green: '#45b558',
          red: '#f03b2a',
        },
        brand: {
          50: '#faf5ff',
          100: '#f3e8ff',
          500: '#9312ff',
          600: '#a020ff',
          700: '#7a1cf8',
        }
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Syne"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
}
