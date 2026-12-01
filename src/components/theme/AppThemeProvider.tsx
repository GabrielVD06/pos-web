import { MantineProvider, useMantineColorScheme } from '@mantine/core'
import { useEffect, useMemo, useRef } from 'react'
import { createAppTheme } from '../../theme/createAppTheme'
import {
  FESTIVE_SEASON_ATTR,
  shouldShowFestiveDecorations,
} from '../../theme/festiveDecorations'
import { usePreferencesStore } from '../../stores/preferencesStore'

function ThemeSync() {
  const brandTheme = usePreferencesStore((s) => s.brandTheme)
  const colorScheme = usePreferencesStore((s) => s.colorScheme)
  const festiveDecorations = usePreferencesStore((s) => s.festiveDecorations)
  const { setColorScheme } = useMantineColorScheme()
  // Mantine recreates setColorScheme each render — keep a ref to avoid effect loops.
  const setColorSchemeRef = useRef(setColorScheme)
  setColorSchemeRef.current = setColorScheme

  useEffect(() => {
    document.documentElement.setAttribute('data-app-theme', brandTheme)
  }, [brandTheme])

  useEffect(() => {
    setColorSchemeRef.current(colorScheme)
    // Keep Mantine storage aligned with app preferences (single source of truth).
    try {
      localStorage.setItem('mantine-color-scheme-value', colorScheme)
    } catch {
      // ignore quota / private mode
    }
  }, [colorScheme])

  // Seasonal chrome only — never touches color-scheme / Mantine.
  useEffect(() => {
    const root = document.documentElement
    if (shouldShowFestiveDecorations(festiveDecorations)) {
      root.setAttribute('data-season', FESTIVE_SEASON_ATTR)
    } else {
      root.removeAttribute('data-season')
    }
    return () => {
      root.removeAttribute('data-season')
    }
  }, [festiveDecorations])

  return null
}

type Props = {
  children: React.ReactNode
}

export function AppThemeProvider({ children }: Props) {
  const brandTheme = usePreferencesStore((s) => s.brandTheme)
  const colorScheme = usePreferencesStore((s) => s.colorScheme)
  const theme = useMemo(() => createAppTheme(brandTheme), [brandTheme])

  // Lock when user chose Claro/Oscuro; let Mantine follow OS only for "auto".
  const forceColorScheme = colorScheme === 'auto' ? undefined : colorScheme

  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme={colorScheme}
      forceColorScheme={forceColorScheme}
    >
      <ThemeSync />
      {children}
    </MantineProvider>
  )
}
