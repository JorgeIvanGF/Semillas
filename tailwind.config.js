/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta institucional "Semillas del Saber"
        institucional: {
          azul: '#1E3A8A',   // blue-900
          amarillo: '#EAB308', // yellow-500
          blanco: '#FFFFFF',
        },
      },
    },
  },
  plugins: [],
};
