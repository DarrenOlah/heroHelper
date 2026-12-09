// Mock-up SVGs for the tool previews. They give a rough idea of the output before the
// user has supplied the real thing: the video mock-up stands in until a DVIDS source is
// recognized (then the real player takes over), and the image placeholder shows the
// hero's shape before an image is chosen. Preview only — never in the copy output.

const STRIPE_A = '#6b7280'
const STRIPE_B = '#737b88'
const TEXT = '#f3f4f6'
const FONT = 'Arial, Helvetica, sans-serif'

function escapeXml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Keep long paths from running off the frame. */
function clip(s: string, max: number): string {
  return s.length > max ? `…${s.slice(s.length - max + 1)}` : s
}

function stripes(w: number, h: number, size: number): string {
  return (
    `<defs><pattern id="st" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
    `<rect width="${size}" height="${size}" fill="${STRIPE_A}"/><rect width="${size / 2}" height="${size}" fill="${STRIPE_B}"/>` +
    `</pattern></defs><rect width="${w}" height="${h}" fill="url(#st)"/>`
  )
}

function text(x: number, y: number, size: number, content: string, weight = 'normal'): string {
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${TEXT}" text-anchor="middle" dominant-baseline="middle">${escapeXml(content)}</text>`
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Striped stand-in for the hero image at a simulated screen width × hero height. */
export function heroImagePlaceholderSvg(width: number, height: number, note?: string): string {
  const w = Math.round(width)
  const h = Math.round(height)
  const unit = Math.min(w / 16, h / 5)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
    stripes(w, h, Math.round(unit)) +
    text(w / 2, h / 2 - unit * 0.6, Math.round(unit * 0.9), 'Hero image', 'bold') +
    text(w / 2, h / 2 + unit * 0.6, Math.round(unit * 0.55), note ?? `${w} × ${h}px at this screen width`) +
    `</svg>`
  )
}

export interface HeroVideoPreviewInput {
  /** The DVIDS video id, or null when no source has been recognized yet. */
  videoId: string | null
  captionSrc: string
  posterUrl: string
}

// Drawn at a 1280px-wide viewport, so the player's 40px buttons, 12px gaps, and
// 12px/20px bar padding map 1:1 onto the template's CSS.
const VW = 1280
const VH = 720
const BTN = 40
const BAR_Y = VH - 12 - BTN

function button(x: number, icon: string): string {
  return `<g transform="translate(${x} ${BAR_Y})"><rect width="${BTN}" height="${BTN}" fill="#000" fill-opacity=".5"/>${icon}</g>`
}

const PAUSE_ICON = `<rect x="14" y="13" width="4" height="14" fill="#fff"/><rect x="22" y="13" width="4" height="14" fill="#fff"/>`
const MUTED_ICON =
  `<path d="M11 17h4l5-4v14l-5-4h-4z" fill="#fff"/>` +
  `<path d="M24 16l6 8M30 16l-6 8" stroke="#fff" stroke-width="2"/>`
const CC_ICON =
  `<rect x="10" y="13" width="20" height="14" rx="2" fill="none" stroke="#fff" stroke-width="2"/>` +
  `<text x="20" y="20.5" font-family="${FONT}" font-size="8" font-weight="bold" fill="#fff" text-anchor="middle" dominant-baseline="middle">CC</text>`
const FULLSCREEN_ICON = `<path d="M12 17v-5h5M23 12h5v5M28 23v5h-5M17 28h-5v-5" fill="none" stroke="#fff" stroke-width="2"/>`

/** A still mock-up of the hero video player: poster stand-in, captions row, control bar. */
export function heroVideoPreviewSvg({ videoId, captionSrc, posterUrl }: HeroVideoPreviewInput): string {
  const lines = [
    text(VW / 2, VH / 2 - 70, 56, 'Hero video', 'bold'),
    text(VW / 2, VH / 2 - 10, 28, videoId ? `DVIDS video ${videoId}` : 'Paste a DVIDS source to choose the video'),
  ]
  if (posterUrl.trim()) lines.push(text(VW / 2, VH / 2 + 34, 22, `Poster: ${clip(posterUrl.trim(), 70)}`))

  // Captions sit in their own row just above the control bar (uppercase, on a dark band).
  let captions = ''
  if (captionSrc.trim()) {
    const cap = 'CLOSED CAPTIONS APPEAR HERE'
    const capW = cap.length * 21 + 32
    const capY = BAR_Y - 6 - 50
    captions =
      `<rect x="${(VW - capW) / 2}" y="${capY}" width="${capW}" height="50" fill="#000" fill-opacity=".75"/>` +
      text(VW / 2, capY + 26, 32, cap)
  }

  const volume =
    `<g transform="translate(124 ${BAR_Y})"><rect width="100" height="${BTN}" fill="#000" fill-opacity=".5"/>` +
    `<rect x="10" y="18" width="80" height="4" fill="#fff" fill-opacity=".6"/><rect x="10" y="14" width="10" height="12" fill="#FFCC01"/></g>`

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${VH}" width="${VW}" height="${VH}">` +
    stripes(VW, VH, 48) +
    lines.join('') +
    captions +
    button(20, PAUSE_ICON) +
    button(72, MUTED_ICON) +
    volume +
    button(236, CC_ICON) +
    button(VW - 20 - BTN, FULLSCREEN_ICON) +
    `</svg>`
  )
}
