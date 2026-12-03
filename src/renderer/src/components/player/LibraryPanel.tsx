import type { ReactElement } from 'react'
import { ChevronRight, FolderOpen, Loader2, Plus, Save, Search, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  badgeClass,
  fmt,
  formatBadges,
  qualityLabel,
  QUALITY_RANK,
  type LibraryView,
  type Track
} from '@/lib/player'
import type { PlayerApi } from '@/hooks/usePlayer'
import { usePlayer } from '@/hooks/usePlayer'

interface LibraryPanelProps {
  player: PlayerApi
  onOpenPlaylists: () => void
}

const VIEWS: { value: LibraryView; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'artist', label: 'Artista' },
  { value: 'album', label: 'Álbum' },
  { value: 'quality', label: 'Calidad' }
]

function CoverPreview({ track }: { track: Track }): ReactElement {
  if (track.picture) {
    return (
      <div className="absolute inset-0">
        <img src={track.picture} alt="" className="size-full object-cover" />
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(180deg, transparent 50%, rgba(0,0,0,.35))' }}
        />
      </div>
    )
  }
  return (
    <div className="absolute inset-0">
      <div
        className="absolute inset-0"
        style={{ background: `linear-gradient(135deg, ${track.colors[0]}, ${track.colors[1]})` }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 30% 24%, rgba(255,255,255,.35), transparent 55%), radial-gradient(circle at 76% 80%, rgba(0,0,0,.42), transparent 60%)'
        }}
      />
    </div>
  )
}

function TrackRow({ track, player }: { track: Track; player: PlayerApi }): ReactElement {
  const active = player.currentTrack?.id === track.id
  const badges = formatBadges(track, true)

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => player.playById(track.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          player.playById(track.id)
        }
      }}
      className={`track-row group relative flex cursor-pointer items-center gap-2.5 rounded-xl border p-2 text-left transition ${
        active ? 'border-primary/30 bg-primary/15' : 'border-transparent hover:bg-accent'
      }`}
    >
      <div className="relative size-10 shrink-0 overflow-hidden rounded-lg ring-1 ring-border">
        <CoverPreview track={track} />
        {active && (
          <div className="absolute inset-0 grid place-items-center bg-black/45">
            <div className={`flex h-3 items-end gap-[2px] ${player.isPlaying ? '' : 'eq-paused'}`}>
              {[0, 150, 300].map((delay) => (
                <span
                  key={delay}
                  className="eq-bar h-full w-[2.5px] rounded-sm bg-primary"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-[12.5px] font-medium ${active ? 'text-primary' : 'text-foreground'}`}
        >
          {track.title}
        </p>
        <p className="truncate text-[10.5px] text-muted-foreground">
          {track.artist}
          {track.album && track.album !== 'Archivo local' ? ` · ${track.album}` : ''}
        </p>
        {badges.length > 0 && (
          <div className="mt-0.5 flex gap-1">
            {badges.map((badge) => (
              <Badge
                key={badge.text}
                variant="outline"
                className={`px-1 py-0 text-[9px] ${badgeClass(badge.color)}`}
              >
                {badge.text}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {track.analyzing ? (
        <span className="analyzing-badge flex items-center text-muted-foreground">
          <Loader2 className="size-3 animate-spin" />
        </span>
      ) : (
        <span className="dur min-w-[30px] shrink-0 text-right text-[10px] tabular-nums text-muted-foreground">
          {track.duration ? fmt(track.duration) : '–:––'}
        </span>
      )}

      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="destructive"
            size="icon"
            aria-label="Eliminar"
            className="remove-btn absolute top-1/2 right-1.5 size-7 -translate-y-1/2 rounded-full"
            onClick={(event) => {
              event.stopPropagation()
              player.removeTrack(track.id)
            }}
          >
            <X className="size-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Eliminar pista</TooltipContent>
      </Tooltip>
    </div>
  )
}

export function LibraryPanel({ player, onOpenPlaylists }: LibraryPanelProps): ReactElement {
  const query = player.search.trim().toLowerCase()
  const filtered = player.order
    .map((index) => player.tracks[index])
    .filter((track): track is Track => Boolean(track))
    .filter(
      (track) =>
        !query ||
        `${track.title} ${track.artist} ${track.album || ''} ${track.genre || ''}`
          .toLowerCase()
          .includes(query)
    )

  const groupKey = (track: Track): string => {
    if (player.libraryView === 'artist') return track.artist || 'Sin artista'
    if (player.libraryView === 'album') return track.album || 'Sin álbum'
    return qualityLabel(track)
  }

  const groups = new Map<string, Track[]>()
  for (const track of filtered) {
    const key = groupKey(track)
    const list = groups.get(key) ?? []
    list.push(track)
    groups.set(key, list)
  }
  const entries = [...groups.entries()]
  if (player.libraryView === 'quality') {
    entries.sort((a, b) => (QUALITY_RANK[a[0]] ?? 6) - (QUALITY_RANK[b[0]] ?? 6))
  } else {
    entries.sort((a, b) => a[0].localeCompare(b[0]))
  }

  const shownCount = filtered.length

  return (
    <aside className="flex h-[520px] min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-muted/30 backdrop-blur-xl md:h-auto">
      <div className="shrink-0 space-y-2.5 border-b border-border p-3.5 pb-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold tracking-tight">Biblioteca</h2>
          <span className="text-[11px] text-muted-foreground">{shownCount} pistas</span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="aurora-search"
            value={player.search}
            onChange={(event) => player.setSearch(event.target.value)}
            placeholder="Buscar por título, artista, álbum, género…"
            autoComplete="off"
            spellCheck={false}
            className="h-8 border-input bg-background/60 pl-9 text-[13px] placeholder:text-muted-foreground/70 focus-visible:border-primary/50 focus-visible:ring-primary/20"
          />
        </div>

        <Tabs
          value={player.libraryView}
          onValueChange={(value) => player.setLibraryView(value as LibraryView)}
        >
          <TabsList className="grid h-auto w-full grid-cols-4 gap-1 bg-muted p-1">
            {VIEWS.map((view) => (
              <TabsTrigger
                key={view.value}
                value={view.value}
                className="rounded-md py-1.5 text-[11px] font-medium text-muted-foreground data-[state=active]:text-foreground"
              >
                {view.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="flex gap-1.5">
          <Button
            variant="outline"
            onClick={() => document.getElementById('aurora-file-input')?.click()}
            className="flex-1 gap-1.5 rounded-lg border-dashed border-border bg-muted/40 text-[12px] text-foreground hover:border-primary/40 hover:bg-accent"
          >
            <Plus className="size-3.5" />
            Añadir
          </Button>
          <Button
            variant="outline"
            onClick={() => document.getElementById('aurora-folder-input')?.click()}
            className="flex-1 gap-1.5 rounded-lg border-dashed border-border bg-muted/40 text-[12px] text-foreground hover:border-primary/40 hover:bg-accent"
          >
            <FolderOpen className="size-3.5" />
            Carpeta
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="Guardar cola como playlist"
                onClick={onOpenPlaylists}
                className="rounded-lg border-border bg-muted/40 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Save className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Guardar cola como playlist</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-0.5 p-2">
          {!player.tracks.length ? (
            <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
              <div className="mb-4 grid size-16 place-items-center rounded-2xl border border-border bg-muted">
                <Search className="size-7 text-muted-foreground" />
              </div>
              <p className="mb-1 text-sm font-medium">Tu biblioteca está vacía</p>
              <p className="mb-4 max-w-[220px] text-xs text-muted-foreground">
                Añade archivos de audio o arrástralos aquí — se leerán carátulas y metadatos
              </p>
              <Button
                variant="secondary"
                onClick={() => document.getElementById('aurora-file-input')?.click()}
                className="gap-2 bg-primary/15 text-primary hover:bg-primary/25"
              >
                <Plus className="size-4" />
                Añadir música
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted-foreground/70">Sin resultados</div>
          ) : player.libraryView === 'all' ? (
            filtered.map((track) => <TrackRow key={track.id} track={track} player={player} />)
          ) : (
            entries.map(([label, tracks]) => (
              <details key={label} open className="mb-1">
                <summary
                  onClick={() => player.playAlbum(label)}
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase select-none hover:bg-accent cursor-pointer"
                >
                  <ChevronRight className="chev inline-flex size-3 text-muted-foreground" />
                  <span className="flex-1">{label}</span>
                  <span className="font-normal normal-case text-muted-foreground/70">
                    {tracks.length}
                  </span>
                </summary>
                {tracks.map((track) => (
                  <TrackRow key={track.id} track={track} player={player} />
                ))}
              </details>
            ))
          )}
        </div>
      </ScrollArea>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-3.5 py-2.5 text-[11px] text-muted-foreground">
        <span className="truncate">
          {player.currentTrack ? `▶ ${player.currentTrack.title}` : 'Sin reproducir'}
        </span>
        <span className="shrink-0 tabular-nums">
          {fmt(player.tracks.reduce((sum, track) => sum + (track.duration ?? 0), 0))}
        </span>
      </div>
    </aside>
  )
}
