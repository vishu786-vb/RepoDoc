/** @type {import('tailwindcss').Config} */
import typography from '@tailwindcss/typography'

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: { extend: {
    fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] },
    colors: { ink: '#17213b', muted: '#68738d', violet: '#7058f5', cyan: '#37bce8' },
    boxShadow: { soft: '0 20px 60px rgba(51, 73, 130, .10)' },
    typography: (theme) => ({
      repodoc: {
        css: {
          '--tw-prose-body':        theme('colors.slate[300]'),
          '--tw-prose-headings':    theme('colors.white'),
          '--tw-prose-bullets':     theme('colors.blue[400]'),
          '--tw-prose-hr':          theme('colors.slate[700]'),
          '--tw-prose-code':        theme('colors.blue[200]'),
          '--tw-prose-pre-bg':      'rgba(2,8,21,.82)',
          '--tw-prose-pre-code':    theme('colors.slate[300]'),
          '--tw-prose-links':       theme('colors.blue[300]'),
          '--tw-prose-bold':        theme('colors.white'),
          'h3': { marginTop: '1.25em', marginBottom: '.4em' },
          'ul > li': { marginTop: '.2em', marginBottom: '.2em' },
          'p': { marginTop: '.5em', marginBottom: '.5em' },
        },
      },
    }),
  }},
  plugins: [typography],
}