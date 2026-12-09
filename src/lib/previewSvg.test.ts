import { describe, it, expect } from 'vitest'
import { heroImagePlaceholderSvg, heroVideoPreviewSvg, svgDataUrl } from './previewSvg'

describe('heroVideoPreviewSvg', () => {
  it('names the DVIDS video without referencing DVIDS or any other URL', () => {
    const svg = heroVideoPreviewSvg({ videoId: '996624', captionSrc: '', posterUrl: '' })
    expect(svg).toContain('DVIDS video 996624')
    expect(svg).not.toMatch(/dvidshub|https?:\/\/(?!www\.w3\.org)|\.m3u8|<image|href=/)
  })

  it('prompts for a source when no video is recognized', () => {
    const svg = heroVideoPreviewSvg({ videoId: null, captionSrc: '', posterUrl: '' })
    expect(svg).toContain('Paste a DVIDS source')
  })

  it('shows the captions row only when a captions path is set', () => {
    expect(heroVideoPreviewSvg({ videoId: '1', captionSrc: '', posterUrl: '' })).not.toContain('CLOSED CAPTIONS')
    expect(heroVideoPreviewSvg({ videoId: '1', captionSrc: '/a.vtt', posterUrl: '' })).toContain('CLOSED CAPTIONS')
  })

  it('escapes the poster path', () => {
    const svg = heroVideoPreviewSvg({ videoId: '1', captionSrc: '', posterUrl: '/p.png?a=1&b=<2>' })
    expect(svg).toContain('Poster: /p.png?a=1&amp;b=&lt;2&gt;')
    expect(svg).not.toContain('<2>')
  })
})

describe('heroImagePlaceholderSvg', () => {
  it('draws at the given size and labels it', () => {
    const svg = heroImagePlaceholderSvg(1920, 403.2)
    expect(svg).toContain('viewBox="0 0 1920 403"')
    expect(svg).toContain('1920 × 403px')
  })
})

describe('svgDataUrl', () => {
  it('percent-encodes the markup', () => {
    const url = svgDataUrl('<svg a="#"/>')
    expect(url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true)
    expect(url).not.toContain('#')
  })
})
