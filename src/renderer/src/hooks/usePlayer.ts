import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  buildCoverMap,
  clamp,
  dbToLinear,
  directoryOf,
  hashColors,
  isAudioFile,
  parseFilename,
  PRESETS,
  uid,
  type LibraryView,
  type RepeatMode,
  type SavedPlaylist,
  type Track
} from '@/lib/player'

const EQ_FREQS = [60, 230, 910, 3600, 14000]

// Tracks storage keys
const TRACKS_STORAGE_KEY = 'aurora_tracks'

// Save track metadata to localStorage (without File/ObjectURL references that can't persist)
function saveTracksToStorage(tracks: Track[]): void {
  try {
    const tracksForStorage = tracks.map((track) => ({
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      genre: track.genre,
      year: track.year,
      trackNo: track.trackNo,
      // Note: src and file/picture are Object URLs that can't persist across sessions
      // They will be re-created when tracks are re-added
      duration: track.duration,
      colors: track.colors,
      format: track.format,
      analyzing: track.analyzing
    }))
    localStorage.setItem(TRACKS_STORAGE_KEY, JSON.stringify(tracksForStorage))
  } catch {
    // almacenamiento no disponible
  }
}

// Load tracks from localStorage if available
function loadTracksFromStorage(): Track[] {
  try {
    const data = localStorage.getItem(TRACKS_STORAGE_KEY)
    if (!data) return []
    const tracks: Track[] = JSON.parse(data)
    // The picture Object URLs would need the original files to exist
    // We return the track metadata without re-creating Object URLs
    return tracks
  } catch {
    return []
  }
}

interface DspSettings {
  eqValues?: number[]
  preampDb?: number
  gainDb?: number
  volume?: number
  muted?: boolean
}

function readDsp(): DspSettings {
  try {
    return JSON.parse(localStorage.getItem('aurora_dsp') || '{}') as DspSettings
  } catch {
    return {}
  }
}

function readPlaylists(): SavedPlaylist[] {
  try {
    return JSON.parse(localStorage.getItem('aurora_playlists') || '[]') as SavedPlaylist[]
  } catch {
    return []
  }
}

export function usePlayer() {
  const dsp = useMemo(readDsp, [])

  // Initialize tracks from localStorage on first render
  const tracksFromStorage = useMemo(loadTracksFromStorage, [])
  
  // Source-of-truth refs, initialized from storage
  const tracksRef = useRef<Track[]>(tracksFromStorage)
  const orderRef = useRef<number[]>([])
  const posRef = useRef(0)
  const shuffleRef = useRef(false)
  const repeatRef = useRef<RepeatMode>('off')

  const audioRef = useRef<HTMLAudioElement | null>(null)
  if (!audioRef.current && typeof Audio !== 'undefined') {
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.volume = clamp(dsp.volume ?? 0.7, 0, 1)
    audioRef.current = audio
  }

  const audioCtxRef = useRef<AudioContext | null>(null)
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null)
  const preampRef = useRef<GainNode | null>(null)
  const eqRefs = useRef<BiquadFilterNode[]>([])
  const gainRef = useRef<GainNode | null>(null)

  const tracksRef = useRef<Track[]>([])
  const orderRef = useRef<number[]>([])
  const posRef = useRef(0)
  const shuffleRef = useRef(false)
  const repeatRef = useRef<RepeatMode>('off')

  const [tracks, setTracks] = useState<Track[]>([])
  const [order, setOrder] = useState<number[]>([])
  const [pos, setPos] = useState(0)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('off')
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolumeState] = useState(clamp(dsp.volume ?? 0.7, 0, 1))
  const [muted, setMuted] = useState(dsp.muted ?? false)
  const [eqValues, setEqValues] = useState<number[]>(
    Array.isArray(dsp.eqValues) && dsp.eqValues.length === 5 ? dsp.eqValues : [0, 0, 0, 0, 0]
  )
  const [preampDb, setPreampDb] = useState(dsp.preampDb ?? 0)
  const [gainDb, setGainDb] = useState(dsp.gainDb ?? 0)
  const [libraryView, setLibraryView] = useState<LibraryView>('all')
  const [search, setSearch] = useState('')
  const [playlists, setPlaylists] = useState<SavedPlaylist[]>(readPlaylists)
  const [outputs, setOutputs] = useState<MediaDeviceInfo[]>([])
  const [outputLabel, setOutputLabel] = useState('Salida')

  const currentTrack = order.length > 0 ? (tracks[order[pos]] ?? null) : null

  const commitQueue = useCallback(() => {
    setTracks([...tracksRef.current])
    setOrder([...orderRef.current])
    setPos(posRef.current)
  }, [])

  const initAudioGraph = useCallback(() => {
    const audio = audioRef.current
    if (!audio || audioCtxRef.current) return
    try {
      const Ctx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return
      const ctx = new Ctx({ latencyHint: 'interactive' })
      const source = ctx.createMediaElementSource(audio)
      const preamp = ctx.createGain()
      preamp.gain.value = dbToLinear(preampDb)
      const bands = EQ_FREQS.map((frequency) => {
        const filter = ctx.createBiquadFilter()
        filter.type = 'peaking'
        filter.frequency.value = frequency
        filter.Q.value = 1
        filter.gain.value = 0
        return filter
      })
      const gain = ctx.createGain()
      gain.gain.value = dbToLinear(gainDb)

      let previous: AudioNode = source
      for (const node of [preamp, ...bands, gain]) {
        previous.connect(node)
        previous = node
      }
      previous.connect(ctx.destination)

      audioCtxRef.current = ctx
      sourceRef.current = source
      preampRef.current = preamp
      eqRefs.current = bands
      gainRef.current = gain

      bands.forEach((node, index) => {
        node.gain.setTargetAtTime(eqValues[index] ?? 0, ctx.currentTime, 0.02)
      })
    } catch (error) {
      console.warn('[Aurora] AudioContext no disponible', error)
    }
  }, [eqValues, gainDb, preampDb])

  const safePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    initAudioGraph()
    const ctx = audioCtxRef.current
    if (ctx?.state === 'suspended') void ctx.resume().catch(() => {})
    void audio.play().catch(() => {})
  }, [initAudioGraph])

  const resetNowPlaying = useCallback(() => {
    setCurrentTime(0)
    setDuration(0)
  }, [])

  const loadTrack = useCallback(
    (autoplay: boolean) => {
      const audio = audioRef.current
      const track = tracksRef.current[orderRef.current[posRef.current]]
      if (!audio || !track) {
        resetNowPlaying()
        return
      }
      if (audio.src !== track.src) audio.src = track.src
      else audio.currentTime = 0
      setCurrentTime(0)
      setDuration(track.duration ?? 0)
      if (autoplay) safePlay()
    },
    [resetNowPlaying, safePlay]
  )

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (!tracksRef.current.length) {
      document.getElementById('aurora-file-input')?.click()
      return
    }
    if (!audio.src) {
      loadTrack(true)
      return
    }
    if (audio.paused) safePlay()
    else audio.pause()
  }, [loadTrack, safePlay])

  const next = useCallback(
    (auto = false) => {
      if (!orderRef.current.length) return
      if (auto && repeatRef.current === 'one') {
        const audio = audioRef.current
        if (audio) audio.currentTime = 0
        safePlay()
        return
      }
      if (posRef.current < orderRef.current.length - 1) posRef.current += 1
      else if (repeatRef.current === 'all') posRef.current = 0
      else if (auto) {
        const audio = audioRef.current
        audio?.pause()
        if (audio) audio.currentTime = 0
        posRef.current = 0
        setPos(0)
        loadTrack(false)
        return
      } else posRef.current = 0
      setPos(posRef.current)
      loadTrack(true)
    },
    [loadTrack, safePlay]
  )

  const prev = useCallback(() => {
    const audio = audioRef.current
    if (!orderRef.current.length) return
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      return
    }
    posRef.current = posRef.current > 0 ? posRef.current - 1 : orderRef.current.length - 1
    setPos(posRef.current)
    loadTrack(true)
  }, [loadTrack])

  const playById = useCallback(
    (id: string) => {
      const index = tracksRef.current.findIndex((track) => track.id === id)
      if (index === -1) return
      const target = orderRef.current.indexOf(index)
      if (target === -1) return
      if (target === posRef.current && audioRef.current?.src) {
        togglePlay()
        return
      }
      posRef.current = target
      setPos(target)
      loadTrack(true)
    },
    [loadTrack, togglePlay]
  )

  const seekRatio = useCallback((ratio: number) => {
    const audio = audioRef.current
    if (!audio?.duration) return
    audio.currentTime = clamp(ratio, 0, 1) * audio.duration
    setCurrentTime(audio.currentTime)
  }, [])

  const seekBy = useCallback((delta: number) => {
    const audio = audioRef.current
    if (!audio?.duration) return
    audio.currentTime = clamp(audio.currentTime + delta, 0, audio.duration)
    setCurrentTime(audio.currentTime)
  }, [])

  const setVolume = useCallback((value: number) => {
    const nextVolume = clamp(value, 0, 1)
    const audio = audioRef.current
    if (audio) {
      audio.volume = nextVolume
      if (nextVolume > 0 && audio.muted) audio.muted = false
    }
    setVolumeState(nextVolume)
    setMuted(nextVolume === 0)
  }, [])

  const toggleMute = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.muted = !audio.muted
    setMuted(audio.muted)
  }, [])

  const toggleShuffle = useCallback(() => {
    const next = !shuffleRef.current
    shuffleRef.current = next
    setShuffle(next)
    const currentIndex = orderRef.current[posRef.current]
    if (next) {
      const rest = tracksRef.current
        .map((_, index) => index)
        .filter((index) => index !== currentIndex)
      for (let i = rest.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[rest[i], rest[j]] = [rest[j], rest[i]]
      }
      orderRef.current = currentIndex !== undefined ? [currentIndex, ...rest] : rest
      posRef.current = 0
    } else {
      orderRef.current = tracksRef.current.map((_, index) => index)
      posRef.current = Math.max(0, orderRef.current.indexOf(currentIndex))
    }
    setPos(posRef.current)
    setOrder([...orderRef.current])
  }, [])

  const cycleRepeat = useCallback(() => {
    const modes: RepeatMode[] = ['off', 'all', 'one']
    const next = modes[(modes.indexOf(repeatRef.current) + 1) % modes.length]
    repeatRef.current = next
    setRepeat(next)
  }, [])

// Play all tracks from a specific album
  const playAlbum = useCallback((albumName: string) => {
    const albumTracks = tracksRef.current.filter(
      (track) => track.album === albumName && track.album !== 'Archivo local'
    )
    if (!albumTracks.length) {
      toast.warning(`No se encontraron pistas del álbum: ${albumName}`)
      return
    }
    // Set order to album tracks, preserving the selected track's position if possible
    const currentTrackId = currentTrack?.id
    let startIndex = 0
    if (currentTrackId) {
      const currentIndex = tracksRef.current.findIndex((t) => t.id === currentTrackId)
      if (currentIndex >= 0) {
        startIndex = currentIndex
      }
    }
    // Find the index of the first album track in the current order
    const currentOrderSet = new Set(orderRef.current)
    const albumIndices = albumTracks.map((track) => tracksRef.current.indexOf(track))
    const firstAlbumIndex = albumIndices.findIndex((i) => i >= 0)
    
    // Build new order: all album tracks, maintaining their relative order
    const newOrder = [...orderRef.current].filter((idx) => {
      const track = tracksRef.current[idx]
      return track && track.album === albumName && track.album !== 'Archivo local'
    })
    
    // If the current track is from this album, keep its position relative to album start
    if (currentTrackId && newOrder.length > 0) {
      const currentInOrder = orderRef.current.indexOf(
        orderRef.current.findIndex((idx) => tracksRef.current[idx]?.id === currentTrackId)
      )
      if (currentInOrder >= 0 && currentInOrder < newOrder.length) {
        posRef.current = currentInOrder
      } else {
        posRef.current = 0
      }
    } else {
      posRef.current = 0
    }
    
    orderRef.current = newOrder
    setPos(posRef.current)
    setOrder([...orderRef.current])
    loadTrack(true)
  }, [currentTrack, loadTrack, setPos, setOrder, orderRef, tracksRef, toast])

  const enrichTrack = useCallback(
    async (id: string) => {
      const track = tracksRef.current.find((item) => item.id === id)
      const file = track?.file
      if (!track || !file) return
      const trackRef = track
      trackRef.analyzing = true
      commitQueue()

      try {
        const mm = await import('music-metadata-browser')
        const parser = (mm as unknown as { default?: typeof mm }).default ?? mm
        const metadata = await parser.parseBlob(file)
        const common = metadata.common
        const format = metadata.format

        if (common.title) trackRef.title = common.title
        if (common.artist) trackRef.artist = common.artist
        if (common.album) trackRef.album = common.album
        if (Array.isArray(common.genre) && common.genre.length) trackRef.genre = common.genre[0]
        if (common.year) trackRef.year = common.year
        if (common.track?.no) trackRef.trackNo = common.track.no

        const picture = Array.isArray(common.picture) ? common.picture[0] : undefined
        if (picture?.data) {
          const data = picture.data as Uint8Array
          const bytes = new Uint8Array(data.buffer as ArrayBuffer, data.byteOffset, data.byteLength)
          const blob = new Blob([bytes], { type: picture.format || 'image/jpeg' })
          if (trackRef.picture) URL.revokeObjectURL(trackRef.picture)
          trackRef.picture = URL.createObjectURL(blob)
        }

        trackRef.format = {
          codec: (format.codec || format.container || '').toUpperCase(),
          container: format.container || '',
          sampleRate: format.sampleRate ?? null,
          bitrate: format.bitrate ?? null,
          bitsPerSample: format.bitsPerSample ?? null,
          lossless: Boolean(format.lossless)
        }
        if (!trackRef.duration && format.duration) trackRef.duration = format.duration
      } catch {
        // Si falla el parseo, se mantiene el nombre del archivo.
      }

      trackRef.analyzing = false
      commitQueue()
      if (audioRef.current?.src === trackRef.src) setDuration(trackRef.duration ?? 0)
    },
    [commitQueue]
  )

  const addFiles = useCallback(
    (fileList: FileList | File[]) => {
      const allFiles = Array.from(fileList)
      const files = allFiles.filter(isAudioFile)
      if (!files.length) {
        toast.warning('No se encontraron archivos de audio')
        return
      }
      const covers = buildCoverMap(allFiles)
      const wasEmpty = tracksRef.current.length === 0
      const added: Track[] = []
      for (const file of files) {
        const duplicate = tracksRef.current.some(
          (track) => track.file?.name === file.name && track.file.size === file.size
        )
        if (duplicate) continue
        const { artist, title } = parseFilename(file.name)
        const folderCover = covers.get(directoryOf(file))
        const track: Track = {
          id: uid(),
          title,
          artist,
          album: 'Archivo local',
          genre: '',
          year: null,
          trackNo: null,
          src: URL.createObjectURL(file),
          file,
          duration: null,
          colors: hashColors(`${file.name}::${file.size}`),
          format: null,
          picture: folderCover ? URL.createObjectURL(folderCover) : null,
          analyzing: false
        }
        const index = tracksRef.current.length
        tracksRef.current.push(track)
        if (shuffleRef.current && orderRef.current.length > 0) {
          orderRef.current.splice(posRef.current + 1 + added.length, 0, index)
        } else {
          orderRef.current.push(index)
        }
        added.push(track)
      }
      commitQueue()
      if (!added.length) {
        toast.info('Esas pistas ya están en la lista')
        return
      }
      if (wasEmpty) loadTrack(false)
      toast.success(
        `${added.length} ${added.length === 1 ? 'pista añadida' : 'pistas añadidas'} — analizando metadatos…`
      )
      added.forEach((track, index) =>
        window.setTimeout(() => void enrichTrack(track.id), index * 80)
      )
    },
    [commitQueue, enrichTrack, loadTrack]
  )

  const removeTrack = useCallback(
    (id: string) => {
      const index = tracksRef.current.findIndex((track) => track.id === id)
      if (index === -1) return
      const track = tracksRef.current[index]
      const currentId = tracksRef.current[orderRef.current[posRef.current]]?.id
      const wasCurrent = currentId === id

      if (track.src.startsWith('blob:')) URL.revokeObjectURL(track.src)
      if (track.picture?.startsWith('blob:')) URL.revokeObjectURL(track.picture)

      tracksRef.current.splice(index, 1)
      orderRef.current = orderRef.current
        .filter((item) => item !== index)
        .map((item) => (item > index ? item - 1 : item))

      if (wasCurrent) {
        const audio = audioRef.current
        audio?.pause()
        if (audio) {
          audio.removeAttribute('src')
          audio.load()
        }
        posRef.current = Math.min(posRef.current, Math.max(0, orderRef.current.length - 1))
        setPos(posRef.current)
        if (orderRef.current.length > 0) loadTrack(false)
        else resetNowPlaying()
      } else if (currentId) {
        const newPos = orderRef.current.findIndex(
          (item) => tracksRef.current[item]?.id === currentId
        )
        if (newPos >= 0) {
          posRef.current = newPos
          setPos(newPos)
        }
      }
      if (!orderRef.current.length) {
        posRef.current = 0
        setPos(0)
      }
      commitQueue()
    },
    [commitQueue, loadTrack, resetNowPlaying]
  )

  const applyEqValues = useCallback(() => {
    const ctx = audioCtxRef.current
    if (!ctx) return
    const time = ctx.currentTime
    eqRefs.current.forEach((node, index) =>
      node.gain.setTargetAtTime(eqValues[index] ?? 0, time, 0.02)
    )
    preampRef.current?.gain.setTargetAtTime(dbToLinear(preampDb), time, 0.02)
    gainRef.current?.gain.setTargetAtTime(dbToLinear(gainDb), time, 0.02)
  }, [eqValues, gainDb, preampDb])

  const setEqValue = useCallback((index: number, value: number) => {
    setEqValues((previous) => previous.map((item, i) => (i === index ? value : item)))
  }, [])

  const setPreamp = useCallback((value: number) => setPreampDb(value), [])
  const setGain = useCallback((value: number) => setGainDb(value), [])

  const applyPreset = useCallback((name: string) => {
    const preset = PRESETS[name]
    if (!preset) return
    setEqValues([...preset.eq])
    setPreampDb(preset.preamp)
    toast.success(`Preset: ${name}`)
  }, [])

  const resetEq = useCallback(() => {
    setEqValues([0, 0, 0, 0, 0])
    setPreampDb(0)
    setGainDb(0)
    toast.info('Ecualizador reseteado')
  }, [])

  const savePlaylist = useCallback((name: string) => {
    const trimmed = name.trim()
    if (!trimmed) {
      toast.warning('Ponle un nombre a la playlist')
      return
    }
    if (!orderRef.current.length) {
      toast.warning('La cola está vacía')
      return
    }
    const ids = orderRef.current.map((index) => tracksRef.current[index].id)
    setPlaylists((previous) => [...previous, { name: trimmed, ids, createdAt: Date.now() }])
    toast.success(`Playlist "${trimmed}" guardada`)
  }, [])

  const loadPlaylist = useCallback(
    (index: number) => {
      const playlist = playlists[index]
      if (!playlist) return
      const newOrder = playlist.ids
        .map((id) => tracksRef.current.findIndex((track) => track.id === id))
        .filter((item) => item >= 0)
      if (!newOrder.length) {
        toast.warning('No hay pistas coincidentes (archivos locales)')
        return
      }
      audioRef.current?.pause()
      orderRef.current = newOrder
      posRef.current = 0
      setPos(0)
      setOrder([...newOrder])
      loadTrack(true)
      toast.success(`Playlist "${playlist.name}" cargada`)
    },
    [loadTrack, playlists]
  )

  const deletePlaylist = useCallback(
    (index: number) => {
      const name = playlists[index]?.name
      setPlaylists((previous) => previous.filter((_, i) => i !== index))
      if (name) toast.info(`Playlist "${name}" eliminada`)
    },
    [playlists]
  )

  const refreshOutputs = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setOutputs([])
      setOutputLabel('No soportado')
      return
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      setOutputs(devices.filter((device) => device.kind === 'audiooutput'))
    } catch {
      setOutputs([])
    }
  }, [])

  const setOutput = useCallback(async (deviceId: string) => {
    const audio = audioRef.current as
      (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null
    const ctx = audioCtxRef.current as
      (AudioContext & { setSinkId?: (id: string) => Promise<void> }) | null
    try {
      if (ctx?.setSinkId) await ctx.setSinkId(deviceId)
      else if (audio?.setSinkId) await audio.setSinkId(deviceId)
      else throw new Error('setSinkId no soportado')
      setOutputLabel(deviceId ? 'Seleccionada' : 'Salida')
      toast.success('Salida cambiada')
    } catch {
      toast.warning('El sistema no permite cambiar la salida')
    }
  }, [])

  // Eventos del elemento de audio
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onPlay = (): void => setIsPlaying(true)
    const onPause = (): void => setIsPlaying(false)
    const onTime = (): void => setCurrentTime(audio.currentTime || 0)
    const onMeta = (): void => setDuration(audio.duration || 0)
    const onEnded = (): void => {
      if (repeatRef.current === 'one') {
        audio.currentTime = 0
        safePlay()
        return
      }
      if (posRef.current < orderRef.current.length - 1) {
        posRef.current += 1
        setPos(posRef.current)
        loadTrack(true)
      } else if (repeatRef.current === 'all') {
        posRef.current = 0
        setPos(0)
        loadTrack(true)
      } else {
        audio.currentTime = 0
        posRef.current = 0
        setPos(0)
        loadTrack(false)
      }
    }
    const onError = (): void => {
      if (tracksRef.current.length) toast.error('Error al reproducir el archivo')
    }
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('durationchange', onMeta)
    audio.addEventListener('ended', onEnded)
    audio.addEventListener('error', onError)
    return () => {
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('durationchange', onMeta)
      audio.removeEventListener('ended', onEnded)
      audio.removeEventListener('error', onError)
    }
  }, [loadTrack, safePlay])

  // Persistencia y sincronización del grafo de audio
  useEffect(() => {
    const audio = audioRef.current
    if (audio) {
      audio.volume = volume
      audio.muted = muted
    }
    try {
      localStorage.setItem(
        'aurora_dsp',
        JSON.stringify({ eqValues, preampDb, gainDb, volume, muted })
      )
    } catch {
      // almacenamiento no disponible
    }
    const ctx = audioCtxRef.current
    if (ctx) {
      eqRefs.current.forEach((node, index) =>
        node.gain.setTargetAtTime(eqValues[index] ?? 0, ctx.currentTime, 0.02)
      )
      preampRef.current?.gain.setTargetAtTime(dbToLinear(preampDb), ctx.currentTime, 0.02)
      gainRef.current?.gain.setTargetAtTime(dbToLinear(gainDb), ctx.currentTime, 0.02)
    }
  }, [eqValues, gainDb, muted, preampDb, volume])

  useEffect(() => {
    try {
      localStorage.setItem('aurora_playlists', JSON.stringify(playlists))
    } catch {
      // almacenamiento no disponible
    }
  }, [playlists])

  // Save tracks to localStorage whenever tracksRef changes
  useEffect(() => {
    saveTracksToStorage(tracksRef.current)
  }, [tracksRef.current])

  useEffect(() {
    if (!currentTrack) {
      document.title = 'Aurora · Reproductor Hi-Res'
      return
    }
    document.title = `${currentTrack.title} · ${currentTrack.artist} — Aurora`
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: currentTrack.album || '',
          artwork: currentTrack.picture
            ? [{ src: currentTrack.picture, sizes: '512x512', type: 'image/jpeg' }]
            : []
        })
      } catch {
        // MediaSession opcional
      }
    }
  }, [currentTrack])

  // Atajos de teclado
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      if (typing) {
        if (event.key === 'Escape') target?.blur()
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      switch (event.key) {
        case ' ':
          event.preventDefault()
          togglePlay()
          break
        case 'ArrowRight':
          event.preventDefault()
          seekBy(event.shiftKey ? 15 : 5)
          break
        case 'ArrowLeft':
          event.preventDefault()
          seekBy(event.shiftKey ? -15 : -5)
          break
        case 'ArrowUp':
          event.preventDefault()
          setVolume(volume + 0.05)
          break
        case 'ArrowDown':
          event.preventDefault()
          setVolume(volume - 0.05)
          break
        case 'm':
        case 'M':
          toggleMute()
          break
        case 'n':
        case 'N':
          next(false)
          break
        case 'b':
        case 'B':
          prev()
          break
        case 's':
        case 'S':
          toggleShuffle()
          break
        case 'r':
        case 'R':
          cycleRepeat()
          break
        case '/':
          event.preventDefault()
          document.getElementById('aurora-search')?.focus()
          break
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [cycleRepeat, next, prev, seekBy, setVolume, toggleMute, togglePlay, toggleShuffle, volume])

  return {
    // estado
    tracks,
    order,
    pos,
    currentTrack,
    shuffle,
    repeat,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    eqValues,
    preampDb,
    gainDb,
    libraryView,
    search,
    playlists,
    outputs,
    outputLabel,
    // acciones
    setLibraryView,
    setSearch,
    addFiles,
    removeTrack,
    togglePlay,
    next,
    prev,
    playById,
    playAlbum,
    seekRatio,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setEqValue,
    setPreamp,
    setGain,
    applyEqValues,
    applyPreset,
    resetEq,
    savePlaylist,
    loadPlaylist,
    deletePlaylist,
    refreshOutputs,
    setOutput
  }
}

export type PlayerApi = ReturnType<typeof usePlayer>
