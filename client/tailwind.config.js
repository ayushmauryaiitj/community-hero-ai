/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Custom Smart City palette
        brand: {
          darkest: '#030712', // bg-slate-950
          dark: '#0f172a',    // bg-slate-900
          card: '#1e293b',    // bg-slate-800
          border: '#334155',  // border-slate-700
          purple: '#8b5cf6',  // text-violet-500
          purpleDark: '#6d28d9', // text-violet-700
          accent: '#c084fc',   // text-purple-400
        }
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(139, 92, 246, 0.3)' },
          '100%': { boxShadow: '0 0 20px rgba(139, 92, 246, 0.7)' },
        }
      }
    },
  },
  plugins: [],
}
