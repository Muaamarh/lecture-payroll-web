import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#1E3A5F',
          deep: '#152A46',
          soft: '#2B4E7C',
          tint: '#EFF4FA',
        },
        canvas: '#F8FAFC',
        emerald: {
          DEFAULT: '#059669',
          deep: '#047857',
          tint: '#ECFDF5',
        },
        amber: {
          DEFAULT: '#F59E0B',
          deep: '#B45309',
          tint: '#FFFBEB',
        },
        danger: {
          DEFAULT: '#EF4444',
          deep: '#B91C1C',
          tint: '#FEF2F2',
        },
      },
      fontFamily: {
        cairo: ['Cairo', 'Tajawal', 'system-ui', 'sans-serif'],
        tajawal: ['Tajawal', 'Cairo', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 12px rgba(30, 58, 95, 0.04)',
        elevated: '0 4px 20px rgba(30, 58, 95, 0.08)',
        drawer: '0 12px 40px rgba(15, 23, 42, 0.18)',
      },
      borderRadius: {
        card: '14px',
      },
    },
  },
  plugins: [],
} satisfies Config;
