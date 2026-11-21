import {
  createThemes,
  DEFAULT_PALETTE,
  DEFAULT_SUBDUED_PALETTE,
} from '@bsky.app/alf'

/**
 * QuantWave Obsidian + Ember Palette
 * Benchmarked against Mobbin dark-mode feeds (X true-black canvas, Substack
 * ember-orange CTAs, Threads neutral zinc elevation) while remaining 100%
 * compatible with ALF's light, dim, and dark theme inversion pipeline.
 */
const QUANTWAVE_PALETTE = {
  ...DEFAULT_PALETTE,
  contrast_0: '#FFFFFF',
  contrast_25: '#FAFAFA',
  contrast_50: '#F4F4F5',
  contrast_100: '#E4E4E7',
  contrast_200: '#D4D4D8',
  contrast_300: '#A1A1AA',
  contrast_400: '#8E8E98',
  contrast_500: '#71717A',
  contrast_600: '#52525B',
  contrast_700: '#3F3F46',
  contrast_800: '#27272A',
  contrast_900: '#1D1D21',
  contrast_950: '#141417',
  contrast_975: '#0B0B0E',
  contrast_1000: '#000000',
  primary_25: '#FFF8F4',
  primary_50: '#FFEDE2',
  primary_100: '#FFD6BD',
  primary_200: '#FFB88E',
  primary_300: '#FF9459',
  primary_400: '#FF7328',
  primary_500: '#FF5A00',
  primary_600: '#E04E00',
  primary_700: '#BA3F00',
  primary_800: '#943200',
  primary_900: '#6B2300',
  primary_950: '#471700',
  primary_975: '#2B0D00',
}

const QUANTWAVE_SUBDUED_PALETTE = {
  ...DEFAULT_SUBDUED_PALETTE,
  contrast_0: '#FFFFFF',
  contrast_25: '#FAFAFB',
  contrast_50: '#F4F4F6',
  contrast_100: '#E5E5EA',
  contrast_200: '#CECED6',
  contrast_300: '#ADADB8',
  contrast_400: '#8F8F9D',
  contrast_500: '#71717F',
  contrast_600: '#585866',
  contrast_700: '#454552',
  contrast_800: '#32323D',
  contrast_900: '#23232C',
  contrast_950: '#1A1A22',
  contrast_975: '#14141B',
  contrast_1000: '#0D0E12',
  primary_25: '#FFF8F4',
  primary_50: '#FFEEE4',
  primary_100: '#FFD9C2',
  primary_200: '#FFBC94',
  primary_300: '#FF9960',
  primary_400: '#FF7831',
  primary_500: '#FF600A',
  primary_600: '#E35204',
  primary_700: '#BD4202',
  primary_800: '#963402',
  primary_900: '#6E2604',
  primary_950: '#4A1903',
  primary_975: '#2E1002',
}

const QUANTWAVE_THEMES = createThemes({
  defaultPalette: QUANTWAVE_PALETTE,
  subduedPalette: QUANTWAVE_SUBDUED_PALETTE,
})

export const themes = {
  lightPalette: QUANTWAVE_THEMES.light.palette,
  darkPalette: QUANTWAVE_THEMES.dark.palette,
  dimPalette: QUANTWAVE_THEMES.dim.palette,
  light: QUANTWAVE_THEMES.light,
  dark: QUANTWAVE_THEMES.dark,
  dim: QUANTWAVE_THEMES.dim,
}

/**
 * @deprecated use ALF and access palette from `useTheme()`
 */
export const lightPalette = QUANTWAVE_THEMES.light.palette
/**
 * @deprecated use ALF and access palette from `useTheme()`
 */
export const darkPalette = QUANTWAVE_THEMES.dark.palette
/**
 * @deprecated use ALF and access palette from `useTheme()`
 */
export const dimPalette = QUANTWAVE_THEMES.dim.palette
/**
 * @deprecated use ALF and access theme from `useTheme()`
 */
export const light = QUANTWAVE_THEMES.light
/**
 * @deprecated use ALF and access theme from `useTheme()`
 */
export const dark = QUANTWAVE_THEMES.dark
/**
 * @deprecated use ALF and access theme from `useTheme()`
 */
export const dim = QUANTWAVE_THEMES.dim
