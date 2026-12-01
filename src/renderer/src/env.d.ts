/// <reference types="vite/client" />

interface Window {
  api: {
    onThemeChange: (callback: (dark: boolean) => void) => () => void
  }
}
