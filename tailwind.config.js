/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./public/**/*.{html,js}'],
  theme: {
    extend: {
      colors: {
        clinic: {
          50: '#eff8ff',
          100: '#dbeefe',
          600: '#1674b8',
          700: '#145c91',
          900: '#123c5a'
        }
      },
      boxShadow: {
        panel: '0 12px 34px -24px rgb(15 42 66 / 35%)'
      }
    }
  },
  plugins: []
};
