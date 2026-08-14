/**
 * Clerk's components do not inherit Tailwind, but they do read CSS variables —
 * so pointing them at the app's own tokens means one palette, and dark mode
 * follows the page without a second theme to keep in sync.
 */
export const CLERK_APPEARANCE = {
  variables: {
    colorPrimary: 'var(--color-accent)',
    colorPrimaryForeground: '#ffffff',
    colorBackground: 'var(--color-surface)',
    colorForeground: 'var(--color-ink)',
    colorMuted: 'var(--color-raised)',
    colorMutedForeground: 'var(--color-muted)',
    colorInput: 'var(--color-surface)',
    colorInputForeground: 'var(--color-ink)',
    colorBorder: 'var(--color-line)',
    colorRing: 'var(--color-accent)',
    colorDanger: 'var(--color-danger)',
    colorNeutral: 'var(--color-ink)',
    borderRadius: '0.625rem',
    fontFamily: 'var(--font-inter), ui-sans-serif, system-ui, sans-serif',
    fontFamilyMono: 'var(--font-geist-mono), ui-monospace, monospace',
  },
}
