import { useRef, useState, type ReactElement } from 'react'
import { AudioLines } from 'lucide-react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { TopBar } from '@/components/player/TopBar'
import { NowPlaying } from '@/components/player/NowPlaying'
import { LibraryPanel } from '@/components/player/LibraryPanel'
import { EqDialog } from '@/components/player/EqDialog'
import { PlaylistsDialog } from '@/components/player/PlaylistsDialog'
import { usePlayer } from '@/hooks/usePlayer'
import { useSystemTheme } from '@/hooks/useSystemTheme'
import { filesFromDataTransfer } from '@/lib/files'

function App(): ReactElement {
  const player = usePlayer()
  const [eqOpen, setEqOpen] = useState(false)
  const [playlistsOpen, setPlaylistsOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)
  const track = player.currentTrack
  const theme = useSystemTheme()
  const ambientOpacity = theme === 'dark' ? 0.35 : 0.12
  const gradientOpacity = theme === 'dark' ? 0.7 : 0.28
  const folderInputProps = {
    webkitdirectory: ''
  } as unknown as React.InputHTMLAttributes<HTMLInputElement>

  const hasFiles = (event: React.DragEvent): boolean =>
    Array.from(event.dataTransfer.types).includes('Files')

  const onDragEnter = (event: React.DragEvent): void => {
    if (!hasFiles(event)) return
    event.preventDefault()
    dragDepth.current += 1
    setDragging(true)
  }
  const onDragOver = (event: React.DragEvent): void => {
    if (!hasFiles(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }
  const onDragLeave = (event: React.DragEvent): void => {
    if (!hasFiles(event)) return
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragging(false)
  }
  const onDrop = async (event: React.DragEvent): Promise<void> => {
    if (!hasFiles(event)) return
    event.preventDefault()
    const dataTransfer = event.dataTransfer
    dragDepth.current = 0
    setDragging(false)
    const files = await filesFromDataTransfer(dataTransfer)
    player.addFiles(files)
  }

  const ambientStyle: React.CSSProperties = track?.picture
    ? {
        backgroundImage: `url(${track.picture})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        filter: 'blur(100px) saturate(1.4)',
        opacity: ambientOpacity
      }
    : {
        background: `radial-gradient(58% 52% at 16% 10%, ${track?.colors[0] ?? '#4f46e5'}55, transparent 72%), radial-gradient(52% 52% at 86% 92%, ${track?.colors[1] ?? '#a855f7'}55, transparent 72%)`,
        opacity: gradientOpacity
      }

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className="relative flex h-screen flex-col overflow-hidden bg-background text-foreground antialiased"
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        <div
          className="pointer-events-none fixed inset-0 -z-10 transition-all duration-700"
          style={ambientStyle}
        />

        <TopBar
          player={player}
          onOpenEq={() => setEqOpen(true)}
          onOpenPlaylists={() => setPlaylistsOpen(true)}
        />

        <main className="app-content grid min-h-0 flex-1 gap-5 px-4 pb-6 sm:px-8 sm:pb-8 md:grid-cols-[minmax(0,1fr)_380px] md:overflow-hidden">
          <NowPlaying player={player} />
          <LibraryPanel player={player} onOpenPlaylists={() => setPlaylistsOpen(true)} />
        </main>

        <input
          id="aurora-file-input"
          type="file"
          multiple
          accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac,.opus,.webm"
          className="hidden"
          onChange={(event) => {
            if (event.target.files) player.addFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <input
          id="aurora-folder-input"
          type="file"
          multiple
          {...folderInputProps}
          className="hidden"
          onChange={(event) => {
            if (event.target.files) player.addFiles(event.target.files)
            event.target.value = ''
          }}
        />

        {dragging && (
          <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-background/85 backdrop-blur-md">
            <div className="px-6 text-center">
              <div className="drop-icon mx-auto mb-5 grid size-24 place-items-center rounded-3xl border-2 border-dashed border-indigo-400/50 bg-indigo-500/15">
                <AudioLines className="size-10 text-indigo-300" />
              </div>
              <p className="text-xl font-semibold tracking-tight">Suelta tu música aquí</p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                MP3 · FLAC · WAV · OGG · M4A · AAC · OPUS
              </p>
              <p className="mt-3 text-xs text-indigo-300/70">
                Se leerán carátulas y metadatos automáticamente
              </p>
            </div>
          </div>
        )}

        <EqDialog open={eqOpen} onOpenChange={setEqOpen} player={player} />
        <PlaylistsDialog open={playlistsOpen} onOpenChange={setPlaylistsOpen} player={player} />
        <Toaster theme={theme} position="bottom-center" richColors closeButton />
      </div>
    </TooltipProvider>
  )
}

export default App
