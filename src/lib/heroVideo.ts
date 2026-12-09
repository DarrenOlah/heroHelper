import templateHtml from '../templates/heroVideo.html?raw'
import { HELPER_URL } from './config'

export type HlsSource = 'dnn' | 'cdn'

export const DNN_HLS_SCRIPT_SRC = '/desktopmodules/sharedlibrary/validatedplugins/hls.js/hls.min.js'
export const CDN_HLS_SCRIPT_SRC = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js'
export const CDN_FONT_AWESOME_HREF = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css'

export interface ParsedDvids {
  videoId: string
  m3u8Url: string
}

export interface GenerateVideoHtmlInput {
  m3u8Url: string
  captionSrc: string
  posterUrl: string
  hlsSource: HlsSource
  includeFontAwesomeCdn: boolean
}

// Accepts a DVIDS iframe embed snippet, a dvidshub.net URL (embed or watch),
// or a bare numeric video ID. Returns null when no ID can be extracted.
export function parseDvidsInput(raw: string): ParsedDvids | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  let candidate = trimmed
  const iframeSrc = trimmed.match(/\bsrc\s*=\s*["']([^"']+)["']/i)
  if (iframeSrc) candidate = iframeSrc[1]

  const urlMatch = candidate.match(/dvidshub\.net\/video(?:\/embed)?\/(\d+)/i)
  if (urlMatch) return buildParsed(urlMatch[1])

  const idMatch = candidate.match(/^\d+$/)
  if (idMatch) return buildParsed(idMatch[0])

  return null
}

function buildParsed(videoId: string): ParsedDvids {
  return { videoId, m3u8Url: `https://www.dvidshub.net/video/${videoId}.m3u8` }
}

// JS line terminators U+2028 / U+2029 must be escaped inside string literals.
// Built via new RegExp() so the source is parseable (a literal /<U+2028>/ is
// rejected by TS — those code points end the regex literal, like a newline).
const LS_RE = new RegExp(' ', 'g')
const PS_RE = new RegExp(' ', 'g')

// Escape a value so it can be safely inserted between double quotes in a JS
// string literal. Prevents user input from breaking out of `var x = "..."`.
function escapeForJsString(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n')
    .replace(LS_RE, '\\u2028')
    .replace(PS_RE, '\\u2029')
}

function replaceAllToken(input: string, token: string, replacement: string): string {
  return input.split(token).join(replacement)
}

export function generateVideoHtml({ m3u8Url, captionSrc, posterUrl, hlsSource, includeFontAwesomeCdn }: GenerateVideoHtmlInput): string {
  const hlsScriptSrc = hlsSource === 'cdn' ? CDN_HLS_SCRIPT_SRC : DNN_HLS_SCRIPT_SRC
  let out = templateHtml
  out = replaceAllToken(out, '__M3U8_URL__', escapeForJsString(m3u8Url))
  out = replaceAllToken(out, '__CAPTION_SRC__', escapeForJsString(captionSrc))
  out = replaceAllToken(out, '__POSTER_URL__', escapeForJsString(posterUrl))
  out = replaceAllToken(out, '__HLS_SCRIPT_SRC__', escapeForJsString(hlsScriptSrc))
  out = replaceAllToken(out, '__APP_VERSION__', __APP_VERSION__)
  out = replaceAllToken(out, '__HELPER_URL__', HELPER_URL)
  if (includeFontAwesomeCdn) {
    out = `<link rel="stylesheet" href="${CDN_FONT_AWESOME_HREF}">\n` + out
  }
  return out
}

// In-browser preview always forces both CDN sources regardless of user toggles:
//   - HLS.js: DNN's bundled copy resolves to 404 outside DNN.
//   - Font Awesome: heroHelper itself doesn't bundle it, so the player's
//     control icons would render empty without an injected stylesheet.
// The user-visible *output* still honours both toggles independently.
//
// The preview iframe stands in for a whole browser window, so the hero takes the
// height it would on a real page (capped at 70vh, cropped by object-fit) and the rest
// of the window shows a striped "page content" placeholder instead of black.
export const PREVIEW_PAGE_CONTENT_LABEL = 'Page content continues here'

// The tool shows only the top of that window: the hero (56.25vw capped at 70vh of a
// 16:9 window = 39.375% of the width) plus a short strip of page content below it.
export const PREVIEW_STRIP_VW = 6
export const PREVIEW_VISIBLE_HEIGHT_RATIO = (0.5625 * 0.7 * 100 + PREVIEW_STRIP_VW) / 100

export function generateVideoPreviewHtml(opts: Omit<GenerateVideoHtmlInput, 'hlsSource' | 'includeFontAwesomeCdn'>): string {
  const module = generateVideoHtml({ ...opts, hlsSource: 'cdn', includeFontAwesomeCdn: true })
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
html,body{margin:0;min-height:100%}
body{background:repeating-linear-gradient(45deg,#6b7280 0 24px,#737b88 24px 48px)}
.hh-page-content{min-height:30vh;box-sizing:border-box;padding-top:${PREVIEW_STRIP_VW / 2}vw;text-align:center;font:600 clamp(12px,1.6vw,26px)/1 Arial,Helvetica,sans-serif;color:#f3f4f6}
.hh-page-content span{display:inline-block;transform:translateY(-50%)}
</style></head><body>
${module}
<div class="hh-page-content"><span>${PREVIEW_PAGE_CONTENT_LABEL}</span></div>
</body></html>`
}
