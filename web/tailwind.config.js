/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bull: '#ef4444',
        bear: '#22c55e',
        brand: '#2563eb'
      }
    }
  },
  plugins: []
};
