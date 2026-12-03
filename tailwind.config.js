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
        cream: '#fffaf3',
        muted: '#f8f2f0',
        line: '#efe3de',
      },
      fontFamily: {
        sans: ['Karla', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(41, 37, 36, 0.04), 0 4px 16px -4px rgba(41, 37, 36, 0.08)',
        lift: '0 2px 4px rgba(41, 37, 36, 0.05), 0 12px 32px -8px rgba(154, 52, 18, 0.18)',
      },
    },
  },
  plugins: [],
};
