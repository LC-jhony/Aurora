import { useEffect, useState } from 'react'

export type ResolvedTheme = 'light' | 'dark'

const QUERY = '(prefers-color-scheme: dark)'

/** Sigue el tema del sistema (vía nativeTheme en Electron, con matchMedia como fallback). */
export function useSystemTheme(): ResolvedTheme {
  const [theme, setTheme] = useState<ResolvedTheme>(() =>
    typeof window !== 'undefined' && window.matchMedia(QUERY).matches ? 'dark' : 'light'
  )

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useEffect(() => {
    const media = window.matchMedia(QUERY)
    const onMediaChange = (): void => setTheme(media.matches ? 'dark' : 'light')
    media.addEventListener('change', onMediaChange)

    const unsubscribe = window.api?.onThemeChange?.((dark) => setTheme(dark ? 'dark' : 'light'))

    return () => {
      media.removeEventListener('change', onMediaChange)
      unsubscribe?.()
    }
  }, [])

  return theme
}
