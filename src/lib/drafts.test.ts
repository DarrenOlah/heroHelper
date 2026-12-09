import { describe, it, expect } from 'vitest'
import { coerceHeroImageDraft, coerceHeroVideoDraft, DEFAULT_IMAGE_SETTINGS } from './drafts'

describe('coerceHeroImageDraft', () => {
  it('rejects anything that is not an image draft', () => {
    expect(coerceHeroImageDraft(null)).toBeNull()
    expect(coerceHeroImageDraft({ mode: 'other' })).toBeNull()
  })

  it('keeps valid fields and defaults or clamps malformed ones', () => {
    const d = coerceHeroImageDraft({
      mode: 'url', urlInput: 'https://x/y.png', alt: 'A', focalX: 140, focalY: 'x',
      heightPreset: 'huge', simPreset: 'tablet', customMin: 300, customMax: 100,
    })!
    expect(d.mode).toBe('url')
    expect(d.urlInput).toBe('https://x/y.png')
    expect(d.focalX).toBe(100)
    expect(d.focalY).toBe(50)
    expect(d.heightPreset).toBe(DEFAULT_IMAGE_SETTINGS.heightPreset)
    expect(d.simPreset).toBe('tablet')
    expect(d.customMax).toBe(301)
  })
})

describe('coerceHeroVideoDraft', () => {
  it('rejects anything that is not a video draft', () => {
    expect(coerceHeroVideoDraft({})).toBeNull()
  })

  it('keeps the DVIDS input and validates the options', () => {
    expect(coerceHeroVideoDraft({ dvidsInput: '996624', hlsSource: 'x', includeFontAwesomeCdn: 'yes' })).toEqual({
      dvidsInput: '996624', hlsSource: 'dnn', includeFontAwesomeCdn: false,
    })
  })
})
