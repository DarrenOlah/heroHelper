import { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  parseDvidsInput,
  generateVideoHtml,
  generateVideoPreviewHtml,
  PREVIEW_VISIBLE_HEIGHT_RATIO,
  type HlsSource,
} from '../lib/heroVideo'
import { heroVideoPreviewSvg, svgDataUrl } from '../lib/previewSvg'
import { parseHeroVideoHtml, type HeroVideoImport } from '../lib/parseHeroVideo'
import { SectionLabel } from './SectionLabel'
import { MissingFields } from './MissingFields'
import { ImportButton, type ImportParseResult } from './ImportButton'
import { ToolActions } from './ToolActions'
import { coerceHeroVideoDraft, DEFAULT_VIDEO_SETTINGS, type HeroVideoDraft } from '../lib/drafts'

const CAPTION_STORAGE_KEY = 'heroHelper-video-caption-folder'
const POSTER_STORAGE_KEY = 'heroHelper-video-poster-folder'
// The DVIDS source and options autosave (debounced); the caption and poster paths
// are already remembered under their own keys.
const DRAFT_KEY = 'heroHelper-video-draft'

interface VideoState {
  dvidsInput: string
  captionSrc: string
  posterUrl: string
  hlsSource: HlsSource
  includeFontAwesomeCdn: boolean
}

// Allow path-style chars including DNN versioning query strings (?ver=...).
const DNN_PATH_PATTERN = /[^a-zA-Z0-9/_\-. ?=&%]/g

function sanitizeDnnPath(val: string): string {
  return val.replace(DNN_PATH_PATTERN, '')
}

function freshState(): VideoState {
  return {
    dvidsInput: '',
    captionSrc: localStorage.getItem(CAPTION_STORAGE_KEY) ?? '',
    posterUrl: localStorage.getItem(POSTER_STORAGE_KEY) ?? '',
    ...DEFAULT_VIDEO_SETTINGS,
  }
}

function initialState(): VideoState {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    const draft = raw ? coerceHeroVideoDraft(JSON.parse(raw)) : null
    if (draft) return { ...freshState(), ...draft }
  } catch {
    // unreadable draft → start fresh
  }
  return freshState()
}

export function HeroVideoTool() {
  const [state, setState] = useState<VideoState>(initialState)
  // The caption/poster paths start from the last-used values; only changes from those
  // (or any DVIDS input) count as the user having started.
  const [initialPaths] = useState(() => ({ captionSrc: state.captionSrc, posterUrl: state.posterUrl }))
  const [captionWarned, setCaptionWarned] = useState(false)
  const [posterWarned, setPosterWarned] = useState(false)
  const [copied, setCopied] = useState(false)
  // App's right-aligned nav-row portal target (holds the Import button).
  const [navSlot, setNavSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNavSlot(document.getElementById('tool-nav-slot'))
  }, [])

  const { dvidsInput, captionSrc, posterUrl, hlsSource, includeFontAwesomeCdn } = state

  const parsed = useMemo(() => parseDvidsInput(dvidsInput), [dvidsInput])
  const dvidsAttempted = dvidsInput.trim() !== ''
  const hasDvids = parsed !== null
  const hasCaption = captionSrc.trim() !== ''
  const hasPoster = posterUrl.trim() !== ''
  const isComplete = hasDvids && hasCaption && hasPoster
  const started =
    dvidsAttempted || captionSrc !== initialPaths.captionSrc || posterUrl !== initialPaths.posterUrl
  const missing: string[] = []
  if (!hasDvids) {
    missing.push(
      dvidsAttempted
        ? 'Check the DVIDS source: it isn’t an embed code, dvidshub.net URL, or video ID.'
        : 'Paste the DVIDS source.',
    )
  }
  if (!hasCaption) missing.push('Enter the closed captions path.')
  if (!hasPoster) missing.push('Enter the poster image path.')

  // Once the DVIDS source parses, the preview is the real player (captions/poster passed
  // through even when empty, so the user can preview as they go). Until then it's a
  // still mock-up of the player that loads nothing.
  const previewHtml = useMemo(() => {
    if (!parsed) return ''
    return generateVideoPreviewHtml({ m3u8Url: parsed.m3u8Url, captionSrc, posterUrl })
  }, [parsed, captionSrc, posterUrl])
  const mockupSrc = useMemo(
    () => (parsed ? '' : svgDataUrl(heroVideoPreviewSvg({ videoId: null, captionSrc, posterUrl }))),
    [parsed, captionSrc, posterUrl],
  )

  const html = useMemo(() => {
    if (!isComplete || !parsed) return ''
    return generateVideoHtml({
      m3u8Url: parsed.m3u8Url,
      captionSrc,
      posterUrl,
      hlsSource,
      includeFontAwesomeCdn,
    })
  }, [isComplete, parsed, captionSrc, posterUrl, hlsSource, includeFontAwesomeCdn])

  const handleCaption = (val: string) => {
    const clean = sanitizeDnnPath(val)
    localStorage.setItem(CAPTION_STORAGE_KEY, clean)
    setState(s => ({ ...s, captionSrc: clean }))
    if (clean.trim()) setCaptionWarned(false)
  }

  const handlePoster = (val: string) => {
    const clean = sanitizeDnnPath(val)
    localStorage.setItem(POSTER_STORAGE_KEY, clean)
    setState(s => ({ ...s, posterUrl: clean }))
    if (clean.trim()) setPosterWarned(false)
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(html).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  // ---- import (parse pasted HTML back into the editor) ----
  // Caption/poster paths are saved defaults, not work; only the video + toggles count.
  const isPristine = dvidsInput.trim() === '' && hlsSource === 'dnn' && !includeFontAwesomeCdn

  const parseImport = (raw: string): ImportParseResult<HeroVideoImport> => {
    const out = parseHeroVideoHtml(raw)
    if (!out) {
      return {
        ok: false,
        error: "Couldn't recognize a hero video in that HTML. Paste the code this tool generated (the whole block).",
      }
    }
    const notes: string[] = []
    const caption = sanitizeDnnPath(out.captionSrc)
    const poster = sanitizeDnnPath(out.posterUrl)
    if (!caption) notes.push('No closed-caption path was found.')
    else if (caption !== out.captionSrc) notes.push('Characters the caption path field doesn’t allow were removed.')
    if (!poster) notes.push('No poster image path was found.')
    else if (poster !== out.posterUrl) notes.push('Characters the poster path field doesn’t allow were removed.')
    if (out.unknownHlsSrc) {
      notes.push(`The HLS.js script (${out.unknownHlsSrc}) matched neither option, so “DNN bundled” was selected.`)
    }
    return {
      ok: true,
      value: { ...out, captionSrc: caption, posterUrl: poster },
      summary: `Imported DVIDS video ${out.videoId}.`,
      notes,
    }
  }

  const applyImport = (v: HeroVideoImport) => {
    // Imported paths become the saved defaults too (same as typing them).
    localStorage.setItem(CAPTION_STORAGE_KEY, v.captionSrc)
    localStorage.setItem(POSTER_STORAGE_KEY, v.posterUrl)
    setState({
      dvidsInput: `https://www.dvidshub.net/video/${v.videoId}`,
      captionSrc: v.captionSrc,
      posterUrl: v.posterUrl,
      hlsSource: v.hlsSource,
      includeFontAwesomeCdn: v.includeFontAwesomeCdn,
    })
    setCaptionWarned(false)
    setPosterWarned(false)
    setCopied(false)
  }

  // Autosave the DVIDS source and options (debounced).
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const draft: HeroVideoDraft = { dvidsInput, hlsSource, includeFontAwesomeCdn }
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
      } catch {
        // storage full or blocked → keep working without autosave
      }
    }, 400)
    return () => clearTimeout(t)
  }, [dvidsInput, hlsSource, includeFontAwesomeCdn])

  const settingsAreDefault =
    hlsSource === DEFAULT_VIDEO_SETTINGS.hlsSource && includeFontAwesomeCdn === DEFAULT_VIDEO_SETTINGS.includeFontAwesomeCdn

  // Reset only the options (HLS.js and Font Awesome sources), keeping the video and paths.
  const handleResetSettings = () => setState(s => ({ ...s, ...DEFAULT_VIDEO_SETTINGS }))

  const handleReset = () => {
    localStorage.removeItem(DRAFT_KEY)
    setState(freshState())
    setCaptionWarned(false)
    setPosterWarned(false)
  }

  return (
    <>
    <ToolActions
      canDiscard={!isPristine}
      onDiscard={handleReset}
      discardWhat="the DVIDS video and options"
      onResetSettings={handleResetSettings}
      canResetSettings={!settingsAreDefault}
      resetHint="The HLS.js and Font Awesome options go back to their defaults. The video, captions, and poster paths are kept."
    />
    <div className="flex flex-col lg:flex-row gap-4 items-start">

      {navSlot &&
        createPortal(
          <ImportButton
            title="Import from generated HTML"
            intro="Paste a hero video block this tool generated to recover the DVIDS video, caption and poster paths, and options."
            parse={parseImport}
            replaceWarning={isPristine ? null : 'This replaces the video and options currently in the editor.'}
            onApply={applyImport}
          />,
          navSlot,
        )}

      {/* ── LEFT: Inputs ── */}
      <div className="w-full lg:w-80 xl:w-96 shrink-0 space-y-4">

        {/* Section 1: DVIDS source */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <SectionLabel number={1} title="DVIDS source" done={hasDvids} />
          <label className="block text-xs font-medium text-gray-700 mb-1">
            Paste DVIDS embed code, URL, or video ID <span className="text-red-500">*</span>
          </label>
          <textarea
            value={dvidsInput}
            onChange={e => setState(s => ({ ...s, dvidsInput: e.target.value }))}
            rows={3}
            placeholder={'<iframe src="https://www.dvidshub.net/video/embed/996624" ...>'}
            className="w-full px-2 py-1.5 border border-gray-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
          />
          {parsed ? (
            <div className="mt-2 px-2 py-1.5 bg-green-50 border border-green-200 rounded-lg text-xs">
              <p className="text-green-700">Found DVIDS video <span className="font-mono font-semibold">{parsed.videoId}</span>.</p>
              <p className="mt-0.5 text-green-600 font-mono break-all">→ {parsed.m3u8Url}</p>
            </div>
          ) : dvidsAttempted ? (
            <p className="mt-1 text-xs text-red-500 font-medium">Could not find a DVIDS video ID in that input.</p>
          ) : (
            <p className="mt-1 text-xs text-gray-400">
              Accepts the full <code>{'<iframe>'}</code> embed code, a dvidshub.net URL, or a bare video ID.
            </p>
          )}
        </div>

        {/* Section 2: Closed captions */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <SectionLabel number={2} title="Closed captions" done={hasCaption} />
          <label className="block text-xs font-medium text-gray-700 mb-1">
            VTT path on DNN <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={captionSrc}
            onChange={e => handleCaption(e.target.value)}
            onBlur={() => { if (!captionSrc.trim()) setCaptionWarned(true) }}
            placeholder="/Portals/0/Videos/captions.vtt"
            className={`w-full px-2 py-1.5 border rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500
              ${captionWarned ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
          />
          {captionWarned && (
            <p className="mt-1 text-xs text-red-500 font-medium">Captions path is required.</p>
          )}
          <p className="mt-1 text-xs text-gray-400">
            DNN path to your uploaded <code>.vtt</code> file. Required for accessibility.
          </p>
        </div>

        {/* Section 3: Poster image */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <SectionLabel number={3} title="Poster image" done={hasPoster} />
          <label className="block text-xs font-medium text-gray-700 mb-1">
            Poster path on DNN <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={posterUrl}
            onChange={e => handlePoster(e.target.value)}
            onBlur={() => { if (!posterUrl.trim()) setPosterWarned(true) }}
            placeholder="/Portals/0/Videos/poster.png"
            className={`w-full px-2 py-1.5 border rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500
              ${posterWarned ? 'border-red-400 bg-red-50' : 'border-gray-300'}`}
          />
          {posterWarned && (
            <p className="mt-1 text-xs text-red-500 font-medium">Poster path is required.</p>
          )}
          <p className="mt-1 text-xs text-gray-400">
            DNN path to your poster image. Shown before play and after the final loop.
          </p>
        </div>

        {/* Section 4: Options */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 bg-blue-600 text-white">
              4
            </div>
            <h2 className="text-base font-semibold text-gray-800">Options</h2>
          </div>

          <label className="text-xs font-medium text-gray-700 block mb-1.5">HLS.js source</label>
          <div className="flex gap-2">
            {([
              { id: 'dnn', label: 'DNN bundled' },
              { id: 'cdn', label: 'Public CDN' },
            ] as { id: HlsSource; label: string }[]).map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setState(s => ({ ...s, hlsSource: id }))}
                className={`flex-1 px-3 py-1.5 rounded-lg border-2 text-xs font-medium transition-colors
                  ${hlsSource === id
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-400">
            {hlsSource === 'dnn'
              ? <>Loads HLS.js from AFPIMS at <span className="font-mono break-all">/desktopmodules/sharedlibrary/validatedplugins/hls.js/hls.min.js</span>. Use on DNN sites that already include it.</>
              : <>Loads HLS.js from <span className="font-mono break-all">cdn.jsdelivr.net</span>. Use on sites where the DNN bundled copy is unavailable.</>}
          </p>

          <label className="text-xs font-medium text-gray-700 block mt-4 mb-1.5">Font Awesome icons</label>
          <div className="flex gap-2">
            {([
              { id: false, label: 'DNN bundled' },
              { id: true, label: 'Include CDN' },
            ] as { id: boolean; label: string }[]).map(({ id, label }) => (
              <button
                key={String(id)}
                onClick={() => setState(s => ({ ...s, includeFontAwesomeCdn: id }))}
                className={`flex-1 px-3 py-1.5 rounded-lg border-2 text-xs font-medium transition-colors
                  ${includeFontAwesomeCdn === id
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-400">
            {includeFontAwesomeCdn
              ? <>Adds a Font Awesome 6 stylesheet from <span className="font-mono break-all">cdnjs.cloudflare.com</span>. Use on sites that don't already include Font Awesome.</>
              : <>Relies on Font Awesome already being loaded by the host page (default on AFPIMS / DNN). The player's icons need <span className="font-mono">fa-solid fa-*</span> classes from Font Awesome 6.</>}
          </p>

          <p className="mt-3 text-[10px] text-gray-400 italic">
            The live preview always loads HLS.js and Font Awesome from public CDNs since this tool isn't running inside DNN. The toggles only affect the generated code.
          </p>
        </div>

      </div>

      {/* ── RIGHT: preview, with the HTML output below it ── */}
      <div className="w-full flex-1 min-w-0 flex flex-col gap-4">

        {/* Preview: the real player once there's a DVIDS video, a mock-up before that */}
        <div className="rounded-xl overflow-hidden border border-gray-200 bg-white shadow-sm">
          <div className="bg-gray-100 px-3 py-1.5 border-b border-gray-200 flex items-center gap-3 flex-wrap">
            <span className="text-xs text-gray-500 font-medium">{parsed ? 'Live preview' : 'Preview'}</span>
            <span className="text-[10px] text-gray-400">
              {parsed ? 'Top of a 16:9 browser window (like 1920 × 1080) — the striped strip is where your page content starts.' : 'Mock-up at 16:9 — paste a DVIDS source to play the real video here.'}
            </span>
          </div>
          {parsed ? (
            // The iframe is a full 16:9 window (so 70vh means what it does on a real
            // page); the wrapper shows only its top — the hero plus a strip below.
            <div className="overflow-hidden" style={{ aspectRatio: `1 / ${PREVIEW_VISIBLE_HEIGHT_RATIO}` }}>
              <iframe
                key={previewHtml}
                srcDoc={previewHtml}
                className="block w-full bg-gray-500"
                style={{ aspectRatio: '16 / 9', border: 0 }}
                sandbox="allow-scripts allow-same-origin"
                title="Hero video live preview"
              />
            </div>
          ) : (
            <img src={mockupSrc} alt="Mock-up of the hero video player" className="block w-full" />
          )}
        </div>

        {/* HTML output */}
        <div>
          <div className={`bg-white rounded-xl shadow-sm border p-4 transition-opacity
            ${isComplete || started ? 'border-gray-100 opacity-100' : 'border-gray-100 opacity-50 pointer-events-none'}`}>
            <SectionLabel number={5} title="Your HTML code" done={false} />

            {isComplete ? (
              <>
                <p className="text-xs text-gray-500 mb-3">
                  Copy and paste into your DNN Text/HTML module.
                </p>
                <div className="bg-gray-900 rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-gray-700">
                    <span className="text-xs text-gray-400 font-medium">HTML</span>
                    <button
                      onClick={handleCopy}
                      className={`text-xs font-medium px-3 py-1 rounded-md transition-colors
                        ${copied ? 'bg-green-500 text-white' : 'bg-gray-700 text-gray-200 hover:bg-gray-600'}`}
                    >
                      {copied ? '✓ Copied!' : 'Copy to clipboard'}
                    </button>
                  </div>
                  <pre className="p-3 text-xs text-green-300 overflow-x-auto overflow-y-auto whitespace-pre font-mono leading-relaxed" style={{ maxHeight: '500px' }}>
                    {html}
                  </pre>
                </div>
              </>
            ) : (
              <MissingFields
                started={started}
                missing={missing}
                idle="Fill in the DVIDS source, captions path, and poster path to generate the code."
              />
            )}
          </div>
        </div>

      </div>
    </div>
    </>
  )
}
