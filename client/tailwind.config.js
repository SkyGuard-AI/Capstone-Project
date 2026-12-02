/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        space: {
          950: '#020706',
          900: '#040d0b',
          800: '#081b16',
          700: '#0f2d25'
        },
        earth: {
          50: '#f1faf3',
          100: '#ddf4e3',
          200: '#bce8c8',
          300: '#88d6a0',
          400: '#4bbd72',
          500: '#22a050',
          600: '#16803e',
          700: '#146534',
          800: '#14512c',
          900: '#124225'
        },
        neon: {
          cyan: '#00f0ff',
          amber: '#ffb020',
          fault: '#ff2e63',
          healed: '#10b981'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace']
      }
    }
  },
  plugins: []
};
