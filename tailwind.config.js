/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'hacker-green': '#00ff88',
        'hacker-dark': '#000000',
        'hacker-secondary': '#0a0a0a',
      },
      fontFamily: {
        'hacker': ['HackerNoon', 'Share Tech Mono', 'Courier New', 'monospace'],
        'mono': ['Share Tech Mono', 'Courier New', 'monospace'],
      },
      textShadow: {
        'glow': '0 0 5px #00ff88, 0 0 10px #00ff88, 0 0 15px #00ff88',
        'glow-sm': '0 0 3px #00ff88',
        'glow-lg': '0 0 8px #00ff88, 0 0 16px #00ff88, 0 0 24px #00ff88',
      },
      boxShadow: {
        'glow': '0 0 10px #00ff88, inset 0 0 10px rgba(0, 255, 136, 0.1)',
        'glow-lg': '0 0 20px #00ff88, inset 0 0 20px rgba(0, 255, 136, 0.1)',
      },
      animation: {
        'glow-pulse': 'glowPulse 2s ease-in-out infinite alternate',
        'cursor-blink': 'blink 1s infinite',
        'ticker-up': 'tickerUp 0.6s ease-out',
        'ticker-down': 'tickerDown 0.6s ease-out',
        'ticker-flash': 'tickerFlash 0.8s ease-in-out',
        'number-transition': 'numberTransition 1.2s ease-in-out',
        'grid-move': 'gridMove 20s linear infinite',
        'typewriter': 'typewriter 0.5s ease-in-out',
        'slide-in': 'slideIn 0.3s ease-out',
        'slide-out': 'slideOut 0.3s ease-in',
        'fade-in': 'fadeIn 0.2s ease-in',
        'fade-out': 'fadeOut 0.2s ease-out',
        'scale-in': 'scaleIn 0.2s ease-out',
        'bounce-subtle': 'bounceSubtle 0.6s ease-in-out',
      },
      keyframes: {
        glowPulse: {
          from: {
            textShadow: '0 0 5px #00ff88, 0 0 10px #00ff88, 0 0 15px #00ff88',
          },
          to: {
            textShadow: '0 0 10px #00ff88, 0 0 20px #00ff88, 0 0 30px #00ff88',
          },
        },
        blink: {
          '0%, 50%': { opacity: '1' },
          '51%, 100%': { opacity: '0' },
        },
        tickerUp: {
          '0%': { transform: 'translateY(0)', opacity: '1' },
          '50%': { transform: 'translateY(-20px)', opacity: '0.3' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        tickerDown: {
          '0%': { transform: 'translateY(0)', opacity: '1' },
          '50%': { transform: 'translateY(20px)', opacity: '0.3' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        tickerFlash: {
          '0%': { backgroundColor: 'transparent', boxShadow: 'none' },
          '25%': { backgroundColor: 'rgba(0, 255, 136, 0.1)', boxShadow: '0 0 10px rgba(0, 255, 136, 0.3)' },
          '50%': { backgroundColor: 'rgba(255, 255, 0, 0.1)', boxShadow: '0 0 15px rgba(255, 255, 0, 0.4)' },
          '75%': { backgroundColor: 'rgba(0, 255, 136, 0.1)', boxShadow: '0 0 10px rgba(0, 255, 136, 0.3)' },
          '100%': { backgroundColor: 'transparent', boxShadow: 'none' },
        },
        numberTransition: {
          '0%': { opacity: '1', transform: 'scale(1)', textShadow: '0 0 3px currentColor' },
          '25%': { opacity: '0.3', transform: 'scale(1.05)', textShadow: '0 0 5px currentColor' },
          '50%': { opacity: '0.1', transform: 'scale(1.1)', textShadow: '0 0 8px currentColor' },
          '75%': { opacity: '0.3', transform: 'scale(1.05)', textShadow: '0 0 5px currentColor' },
          '100%': { opacity: '1', transform: 'scale(1)', textShadow: '0 0 3px currentColor' },
        },
        gridMove: {
          '0%': { transform: 'translate(0, 0)' },
          '100%': { transform: 'translate(50px, 50px)' },
        },
        typewriter: {
          from: { opacity: '0', transform: 'translateX(-10px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        slideIn: {
          from: { opacity: '0', transform: 'translateX(20px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        slideOut: {
          from: { opacity: '1', transform: 'translateX(0)' },
          to: { opacity: '0', transform: 'translateX(-20px)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        fadeOut: {
          from: { opacity: '1' },
          to: { opacity: '0' },
        },
        scaleIn: {
          from: { opacity: '0', transform: 'scale(0.95)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        bounceSubtle: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-5px)' },
        },
      },
    },
  },
  plugins: [],
};














