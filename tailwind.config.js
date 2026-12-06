/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Birincil: sıcak terrakota (beyaz metinle 700/800 tonları AA kontrastı sağlar)
        brand: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316',
          600: '#ea580c',
          700: '#c2410c',
          800: '#9a3412',
          900: '#7c2d12',
        },
        // Vurgu: taze yeşillik (başarı / "hemen yapabilirsin")
        herb: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
        },
        // Handwerker uygulaması: kobalt + turkuaz karo paleti
        cobalt: {
          50: '#eef3ff',
          100: '#dbe5ff',
          200: '#bccdfd',
          300: '#8eaaf8',
          400: '#5f84ec',
          500: '#3b63d6',
          600: '#2450c4',
          700: '#1740a8',
          800: '#163683',
          900: '#142d63',
          950: '#0a1430',
        },
        tq: {
          50: '#effcfb',
          100: '#d5f3f1',
          200: '#a9e8e4',
          400: '#3cc4bd',
          500: '#19a7a0',
          600: '#12827d',
          700: '#0f6966',
          800: '#07504f',
        },
        coral: {
          50: '#fef3f2',
          100: '#fde4e1',
          500: '#e0533f',
          600: '#c8372d',
          700: '#a72b23',
        },
        cream: '#fffaf3',
        muted: '#f8f2f0',
        line: '#efe3de',
      },
      fontFamily: {
        sans: ['Karla', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
        jakarta: ['"Plus Jakarta Sans"', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(41, 37, 36, 0.04), 0 4px 16px -4px rgba(41, 37, 36, 0.08)',
        lift: '0 2px 4px rgba(41, 37, 36, 0.05), 0 12px 32px -8px rgba(154, 52, 18, 0.18)',
        tile: '0 1px 2px rgba(16, 27, 59, 0.05), 0 8px 24px -12px rgba(23, 64, 168, 0.22)',
        'tile-lg': '0 2px 4px rgba(16, 27, 59, 0.06), 0 18px 40px -16px rgba(23, 64, 168, 0.35)',
      },
    },
  },
  plugins: [],
};
