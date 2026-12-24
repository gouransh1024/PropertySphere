import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0f1117',
        slatecard: '#171a23',
        graphite: '#222634',
        steel: '#2f3548',
        lavender: {
          DEFAULT: '#b49cff',
          soft: '#d6cbff',
          deep: '#8e6dff',
          glow: 'rgba(180, 156, 255, 0.28)',
        },
        neon: {
          DEFAULT: '#00f5d4',
          soft: '#6effeb',
          deep: '#00c9ae',
          glow: 'rgba(0, 245, 212, 0.28)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 10px 30px -8px rgba(0, 245, 212, 0.45)',
        lavender: '0 10px 30px -8px rgba(180, 156, 255, 0.42)',
        glass: '0 18px 48px -18px rgba(0, 0, 0, 0.55)',
      },
    },
  },
  plugins: [],
};

export default config;
