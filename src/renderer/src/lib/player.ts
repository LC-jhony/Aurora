export interface TrackFormat {
  codec?: string
  container?: string
  sampleRate?: number | null
  bitrate?: number | null
  bitsPerSample?: number | null
  lossless: boolean
}

export interface Track {
  id: string
  title: string
  artist: string
  album: string
  genre: string
  year?: number | null
  trackNo?: number | null
  src: string
  file?: File
  duration?: number | null
  colors: [string, string]
  format?: TrackFormat | null
  picture?: string | null
  analyzing: boolean
}

export interface SavedPlaylist {
  name: string
  ids: string[]
  createdAt: number
}

export type LibraryView = 'all' | 'artist' | 'album' | 'quality'
export type RepeatMode = 'off' | 'all' | 'one'

export const EQ_FREQS = [60, 230, 910, 3600, 14000]
export const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6k', '14k']

export const PRESETS: Record<string, { eq: number[]; preamp: number }> = {
  flat: { eq: [0, 0, 0, 0, 0], preamp: 0 },
  bass: { eq: [8, 5, 0, -1, -2], preamp: -3 },
  vocal: { eq: [-2, 0, 4, 3, 0], preamp: -2 },
  vshape: { eq: [6, 2, -3, 2, 6], preamp: -4 },
  treble: { eq: [-2, -1, 1, 4, 7], preamp: -3 },
  warm: { eq: [4, 3, 1, -2, -3], preamp: -3 }
}

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v))

export const fmt = (sec: number): string => {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export const uid = (): string =>
  `trk_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`

export const dbToLinear = (db: number): number => Math.pow(10, db / 20)

export const AUDIO_RE = /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm|weba|mp4|aiff|aif|dsf|dff)$/i

export const isAudioFile = (file: File): boolean =>
  AUDIO_RE.test(file.name) || (file.type != null && file.type.startsWith('audio/'))

const IMAGE_RE = /\.(jpe?g|png|webp|avif|gif)$/i

export const isImageFile = (file: File): boolean =>
  IMAGE_RE.test(file.name) || (file.type != null && file.type.startsWith('image/'))

/** Ruta relativa de la carpeta contenedora (webkitRelativePath cuando viene de un input de carpeta). */
export const directoryOf = (file: File): string => {
  const path = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name
  const index = path.lastIndexOf('/')
  return index === -1 ? '' : path.slice(0, index)
}

/**
 * Busca carátulas (cover.jpg, folder.png, artwork.webp, etc.) agrupadas por carpeta.
 * Devuelve el File elegido por directorio, priorizando los nombres típicos de carátula.
 */
export function buildCoverMap(files: File[]): Map<string, File> {
  const best = new Map<string, { file: File; priority: number }>()
  for (const file of files) {
    if (!isImageFile(file)) continue
    const directory = directoryOf(file)
    const name = file.name.toLowerCase()
    const priority = /^(cover|folder|album|front|artwork|car[aá]tula|portada)/.test(name) ? 0 : 1
    const current = best.get(directory)
    if (!current || priority < current.priority) {
      best.set(directory, { file, priority })
    }
  }
  return new Map([...best].map(([directory, entry]) => [directory, entry.file]))
}

export function parseFilename(filename: string): { artist: string; title: string } {
  let name = filename.replace(/\.[^.]+$/, '')
  name = name.replace(/^\d{1,3}[\s._-]+/, '').trim()
  if (!name) name = filename.replace(/\.[^.]+$/, '')
  const match = name.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  if (match) return { artist: match[1].trim(), title: match[2].trim() }
  return { artist: 'Artista desconocido', title: name }
}

export function hashColors(str: string): [string, string] {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0
  const hue1 = Math.abs(h) % 360
  const hue2 = (hue1 + 40 + (Math.abs(h >> 9) % 110)) % 360
  return [`hsl(${hue1}, 68%, 58%)`, `hsl(${hue2}, 72%, 46%)`]
}

export function qualityLabel(track: Track): string {
  const f = track.format
  if (!f) return 'Desconocido'
  if (
    f.lossless &&
    ((f.bitsPerSample != null && f.bitsPerSample >= 24) ||
      (f.sampleRate != null && f.sampleRate >= 96000))
  ) {
    return 'Hi-Res Lossless'
  }
  if (f.lossless) return 'Lossless (CD)'
  if (f.bitrate != null && f.bitrate >= 256000) return 'Alta calidad'
  if (f.bitrate != null && f.bitrate >= 128000) return 'Estándar'
  return 'Comprimido'
}

export const QUALITY_RANK: Record<string, number> = {
  'Hi-Res Lossless': 0,
  'Lossless (CD)': 1,
  'Alta calidad': 2,
  Estándar: 3,
  Comprimido: 4,
  Desconocido: 5
}

export interface QualityBadge {
  text: string
  color: 'lossless' | 'hires' | 'neutral'
}

export function formatBadges(track: Track, compact = false): QualityBadge[] {
  const f = track.format
  if (!f) return []
  const badges: QualityBadge[] = []
  if (f.codec) badges.push({ text: f.codec, color: 'neutral' })
  if (f.bitsPerSample != null && f.sampleRate != null) {
    badges.push({
      text: `${f.bitsPerSample}/${Math.round(f.sampleRate / 1000)}`,
      color: f.lossless ? 'lossless' : 'neutral'
    })
  } else if (f.sampleRate != null) {
    badges.push({ text: `${Math.round(f.sampleRate / 1000)}kHz`, color: 'neutral' })
  }
  if (f.lossless && !compact) badges.push({ text: 'LOSSLESS', color: 'lossless' })
  return badges
}

export const badgeClass = (color: QualityBadge['color']): string => {
  if (color === 'lossless') {
    return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
  }
  if (color === 'hires') {
    return 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
  }
  return 'border-border bg-muted/50 text-muted-foreground'
}
