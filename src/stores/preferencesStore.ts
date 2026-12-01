import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  DEFAULT_BRAND_THEME,
  DEFAULT_COLOR_SCHEME,
  normalizeBrandTheme,
  normalizeColorScheme,
  type BrandThemeId,
  type ColorSchemePreference,
} from '../theme/brandThemes'

export type UserPreferencesState = {
  brandTheme: BrandThemeId
  colorScheme: ColorSchemePreference
  /** Local-only: seasonal chrome (hat + header). Default on; users can turn off in Apariencia. */
  festiveDecorations: boolean
}

/** Fields synced from / owned by the API. */
export type SyncedUserPreferences = {
  brandTheme: BrandThemeId
  colorScheme: ColorSchemePreference
}

type PreferencesStore = UserPreferencesState & {
  setPreferences: (prefs: SyncedUserPreferences) => void
  setFestiveDecorations: (enabled: boolean) => void
  reset: () => void
}

const defaults: UserPreferencesState = {
  brandTheme: DEFAULT_BRAND_THEME,
  colorScheme: DEFAULT_COLOR_SCHEME,
  festiveDecorations: true,
}

export const usePreferencesStore = create<PreferencesStore>()(
  persist(
    (set) => ({
      ...defaults,
      setPreferences: (prefs) =>
        set({
          brandTheme: normalizeBrandTheme(prefs.brandTheme),
          colorScheme: normalizeColorScheme(prefs.colorScheme),
        }),
      setFestiveDecorations: (enabled) => set({ festiveDecorations: enabled }),
      reset: () => set({ brandTheme: defaults.brandTheme, colorScheme: defaults.colorScheme }),
    }),
    {
      name: 'pos-preferences',
      partialize: (state) => ({
        brandTheme: state.brandTheme,
        colorScheme: state.colorScheme,
        festiveDecorations: state.festiveDecorations,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<UserPreferencesState>
        return {
          ...current,
          ...p,
          festiveDecorations: p.festiveDecorations ?? true,
        }
      },
    },
  ),
)
