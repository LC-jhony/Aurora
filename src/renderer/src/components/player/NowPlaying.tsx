import type { ReactElement } from 'react'
import {
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { badgeClass, fmt, formatBadges, qualityLabel } from '@/lib/player'
import type { PlayerApi } from '@/hooks/usePlayer'

interface NowPlayingProps {
  player: PlayerApi
}

export function NowPlaying({ player }: NowPlayingProps): ReactElement {
  const track = player.currentTrack
  const progress = player.duration > 0 ? (player.currentTime / player.duration) * 100 : 0
  const volumePct = player.muted ? 0 : Math.round(player.volume * 100)
  const VolumeIcon = volumePct === 0 ? VolumeX : volumePct < 50 ? Volume1 : Volume2
  const badges = track ? formatBadges(track) : []
  const quality = track ? qualityLabel(track) : ''

  return (
    <section className="flex min-h-0 flex-col items-center justify-center gap-5 py-2 sm:gap-6">
      <div className="relative shrink-0 group">
        <div
          className="absolute inset-0 scale-95 rounded-[28px] opacity-40 blur-3xl transition-all duration-700"
          style={
            track?.picture
              ? {
                  backgroundImage: `url(${track.picture})`,
                  backgroundSize: 'cover',
                  backgroundPosition: 'center'
                }
              : {
                  background: `linear-gradient(135deg, ${track?.colors[0] ?? '#4f46e5'}, ${track?.colors[1] ?? '#a855f7'})`
                }
          }
        />
        <div
          className={`relative size-48 overflow-hidden rounded-[28px] bg-gradient-to-br from-muted to-card shadow-2xl shadow-black/70 ring-1 ring-border sm:size-64 md:size-72 ${
            player.isPlaying ? 'cover-playing' : ''
          }`}
          style={
            track?.picture
              ? undefined
              : {
                  background: `linear-gradient(135deg, ${track?.colors[0] ?? '#4f46e5'}, ${track?.colors[1] ?? '#a855f7'})`
                }
          }
        >
          {track?.picture ? (
            <img
              src={track.picture}
              alt={track.title}
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 28% 24%, rgba(255,255,255,.38), transparent 55%), radial-gradient(circle at 74% 78%, rgba(0,0,0,.42), transparent 60%), linear-gradient(180deg, transparent 55%, rgba(0,0,0,.28) 100%)'
              }}
            />
          )}
        </div>
      </div>

      <div className="w-full max-w-md min-w-0 px-4 text-center">
        <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">
          {track?.title ?? 'Sin reproducción'}
        </h1>
        <p className="mt-1 truncate text-sm text-muted-foreground">
          {track?.artist ?? 'Añade música para empezar'}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground/70">{track?.album ?? ''}</p>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
          {quality && (
            <Badge
              variant="outline"
              className="border-indigo-400/30 bg-indigo-500/15 text-[10px] text-primary"
            >
              {quality}
            </Badge>
          )}
          {badges.map((badge) => (
            <Badge
              key={badge.text}
              variant="outline"
              className={`text-[10px] ${badgeClass(badge.color)}`}
            >
              {badge.text}
            </Badge>
          ))}
        </div>
      </div>

      <div className="w-full max-w-md px-4">
        <Slider
          aria-label="Progreso"
          value={[progress]}
          max={100}
          step={0.1}
          onValueChange={([value]) => player.seekRatio(value / 100)}
          className="[&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-track]]:h-1.5"
        />
        <div className="mt-2 flex justify-between text-[11px] tabular-nums text-muted-foreground">
          <span>{fmt(player.currentTime)}</span>
          <span>{fmt(player.duration)}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Aleatorio"
              aria-pressed={player.shuffle}
              onClick={player.toggleShuffle}
              className={`size-10 rounded-full ${player.shuffle ? 'bg-indigo-500/10 text-primary' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <Shuffle className="size-[18px]" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Aleatorio (S)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Anterior"
              onClick={player.prev}
              className="size-11 rounded-full text-foreground hover:text-foreground"
            >
              <SkipBack className="size-5 fill-current" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Anterior (B)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label={player.isPlaying ? 'Pausar' : 'Reproducir'}
              onClick={player.togglePlay}
              className="size-16 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/20 transition-transform duration-150 hover:scale-105 hover:bg-primary/90 active:scale-95"
            >
              {player.isPlaying ? (
                <Pause className="size-6 fill-current" />
              ) : (
                <Play className="size-6 translate-x-[1px] fill-current" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>Reproducir / Pausar (Espacio)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Siguiente"
              onClick={() => player.next(false)}
              className="size-11 rounded-full text-foreground hover:text-foreground"
            >
              <SkipForward className="size-5 fill-current" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Siguiente (N)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Repetir"
              onClick={player.cycleRepeat}
              className={`relative size-10 rounded-full ${
                player.repeat !== 'off'
                  ? 'bg-indigo-500/10 text-primary'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {player.repeat === 'one' ? (
                <Repeat1 className="size-[18px]" />
              ) : (
                <Repeat className="size-[18px]" />
              )}
              {player.repeat === 'one' && (
                <span className="absolute -right-0.5 -bottom-0.5 grid size-3.5 place-items-center rounded-full bg-indigo-500 text-[9px] font-bold leading-none text-white">
                  1
                </span>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>Repetir: {player.repeat} (R)</TooltipContent>
        </Tooltip>
      </div>

      <div className="w-full max-w-[320px] space-y-2 px-4">
        <div className="flex items-center gap-2.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={volumePct === 0 ? 'Activar sonido' : 'Silenciar'}
                onClick={player.toggleMute}
                className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
              >
                <VolumeIcon className="size-[18px]" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Silenciar (M)</TooltipContent>
          </Tooltip>
          <Slider
            aria-label="Volumen"
            value={[volumePct]}
            max={100}
            onValueChange={([value]) => player.setVolume(value / 100)}
            className="flex-1 [&_[data-slot=slider-track]]:h-1 [&_[data-slot=slider-range]]:bg-primary/80"
          />
          <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
            {volumePct}%
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="w-8 shrink-0 text-center text-[10px] uppercase tracking-wider text-muted-foreground">
            Gain
          </span>
          <Slider
            aria-label="Ganancia"
            value={[player.gainDb]}
            min={-12}
            max={12}
            step={0.5}
            onValueChange={([value]) => player.setGain(value)}
            className="flex-1 [&_[data-slot=slider-range]]:bg-gradient-to-r [&_[data-slot=slider-range]]:from-indigo-500 [&_[data-slot=slider-range]]:to-fuchsia-500"
          />
          <span className="w-8 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
            {player.gainDb > 0 ? '+' : ''}
            {player.gainDb.toFixed(1)}dB
          </span>
        </div>
      </div>
    </section>
  )
}
