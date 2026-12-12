/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Space Grotesk"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#F7F6F2',
        ink: '#1C1917',
        hairline: '#E4E2DB',
        accent: {
          DEFAULT: '#0F625B',
          hover: '#0B4D47',
          soft: '#ECF5F4',
          border: '#B8DAD6',
        },
      },
    },
  },
  plugins: [],
};
