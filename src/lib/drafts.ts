// Validation for the autosaved drafts both tools keep in localStorage. Anything
// malformed falls back to the defaults field by field; null when the stored value
// isn't a draft at all. Pure, so it's unit-tested.
import { HEIGHT_PRESETS, PRESETS, type HeightPresetKey, type SimPresetKey } from './hero'
import type { HlsSource } from './heroVideo'

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}
function str(x: unknown): string {
  return typeof x === 'string' ? x : ''
}
function num(x: unknown, fallback: number, min: number, max: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? Math.min(Math.max(x, min), max) : fallback
}

/** Hero Image height settings at their defaults ("Reset settings" restores these). */
export const DEFAULT_IMAGE_SETTINGS = {
  heightPreset: 'standard' as HeightPresetKey,
  customMin: 350,
  customVw: 21,
  customMax: 700,
}

export interface HeroImageDraft {
  mode: 'pc' | 'url'
  dnnFile: string
  urlInput: string
  alt: string
  focalX: number
  focalY: number
  simPreset: SimPresetKey
  heightPreset: HeightPresetKey
  customMin: number
  customVw: number
  customMax: number
}

export function coerceHeroImageDraft(raw: unknown): HeroImageDraft | null {
  if (!isObj(raw) || (raw.mode !== 'pc' && raw.mode !== 'url')) return null
  const d = DEFAULT_IMAGE_SETTINGS
  const heightPreset = HEIGHT_PRESETS.some(p => p.key === raw.heightPreset) ? (raw.heightPreset as HeightPresetKey) : d.heightPreset
  const simPreset = PRESETS.some(p => p.key === raw.simPreset) ? (raw.simPreset as SimPresetKey) : '1080p'
  const customMin = num(raw.customMin, d.customMin, 50, 1999)
  return {
    mode: raw.mode,
    dnnFile: str(raw.dnnFile),
    urlInput: str(raw.urlInput),
    alt: str(raw.alt),
    focalX: num(raw.focalX, 50, 0, 100),
    focalY: num(raw.focalY, 50, 0, 100),
    simPreset,
    heightPreset,
    customMin,
    customVw: num(raw.customVw, d.customVw, 1, 100),
    customMax: num(raw.customMax, d.customMax, customMin + 1, 2000),
  }
}

/** Hero Video options at their defaults ("Reset settings" restores these). */
export const DEFAULT_VIDEO_SETTINGS = { hlsSource: 'dnn' as HlsSource, includeFontAwesomeCdn: false }

export interface HeroVideoDraft {
  dvidsInput: string
  hlsSource: HlsSource
  includeFontAwesomeCdn: boolean
}

export function coerceHeroVideoDraft(raw: unknown): HeroVideoDraft | null {
  if (!isObj(raw) || typeof raw.dvidsInput !== 'string') return null
  return {
    dvidsInput: raw.dvidsInput,
    hlsSource: raw.hlsSource === 'cdn' ? 'cdn' : 'dnn',
    includeFontAwesomeCdn: raw.includeFontAwesomeCdn === true,
  }
}
