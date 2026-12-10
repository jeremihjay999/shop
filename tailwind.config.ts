import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './context/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // Black/charcoal scale — replaces the old sky-blue brand palette.
        // Every existing brand-* class now maps to this scale automatically.
        brand: {
          50:  '#f7f7f7',
          100: '#efefef',
          200: '#d9d9d9',
          300: '#b0b0b0',
          400: '#888888',
          500: '#5a5a5a',
          600: '#2a2a2a',  // primary action colour — dark charcoal
          700: '#1a1a1a',  // hover state
          800: '#111111',
          900: '#000000',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

export default config
