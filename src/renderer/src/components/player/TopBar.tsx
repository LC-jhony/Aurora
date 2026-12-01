import type { ReactElement } from 'react'
import { AudioLines, ChevronDown, ListMusic, SlidersHorizontal } from 'lucide-react'
import auroraLogo from '@/assets/aurora-logo.svg'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { PlayerApi } from '@/hooks/usePlayer'

interface TopBarProps {
  player: PlayerApi
  onOpenEq: () => void
  onOpenPlaylists: () => void
}

export function TopBar({ player, onOpenEq, onOpenPlaylists }: TopBarProps): ReactElement {
  return (
    <header className="app-header flex shrink-0 flex-wrap items-center justify-between gap-3 px-5 py-2.5 sm:px-8">
      <div className="flex items-center gap-3">
        <img
          src={auroraLogo}
          alt=""
          className="size-9 rounded-xl shadow-lg shadow-indigo-500/25"
          data-no-drag
        />
        <div className="leading-tight">
          <p className="text-sm font-semibold tracking-tight">Aurora</p>
          <p className="text-[11px] text-muted-foreground">Reproductor Hi-Res</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="hidden items-center gap-2 rounded-full border border-border bg-muted/40 px-2.5 py-1.5 sm:flex">
          <span className="live-dot size-1.5 rounded-full bg-emerald-400" />
          <span className="text-[11px] font-medium text-foreground">DAC Ready</span>
          <span className="text-[10px] text-muted-foreground">·</span>
          <Badge
            variant="secondary"
            className="border-0 bg-transparent px-0 text-[11px] text-primary"
          >
            32-bit
          </Badge>
        </div>

        <Popover onOpenChange={(open) => void (open ? player.refreshOutputs() : undefined)}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 rounded-full border-border bg-muted/40 text-[11px] text-foreground hover:bg-accent"
            >
              <AudioLines className="size-3.5" />
              <span className="max-w-[110px] truncate">{player.outputLabel}</span>
              <ChevronDown className="size-3 opacity-60" />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-60 border-border bg-popover p-1.5 text-popover-foreground shadow-2xl shadow-black/30"
          >
            <p className="px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              Salida de audio
            </p>
            <button
              type="button"
              onClick={() => void player.setOutput('')}
              className="w-full rounded-md px-3 py-1.5 text-left text-[11px] text-foreground hover:bg-accent"
            >
              Predeterminado
            </button>
            {player.outputs.map((device, index) => (
              <button
                key={device.deviceId || `output-${index}`}
                type="button"
                onClick={() => void player.setOutput(device.deviceId)}
                className="w-full truncate rounded-md px-3 py-1.5 text-left text-[11px] text-foreground hover:bg-accent"
              >
                {device.label || `Salida ${index + 1}`}
              </button>
            ))}
            <p className="mt-1 border-t border-border px-2 py-1.5 text-[10px] leading-relaxed text-muted-foreground/70">
              USB DAC / Bluetooth aparecen aquí si el sistema los detecta.
            </p>
          </PopoverContent>
        </Popover>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenEq}
              className="gap-1.5 rounded-full border-border bg-muted/40 text-[11px] text-foreground hover:bg-accent"
            >
              <SlidersHorizontal className="size-3.5" />
              EQ
            </Button>
          </TooltipTrigger>
          <TooltipContent>Ecualizador (E)</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenPlaylists}
              className="gap-1.5 rounded-full border-border bg-muted/40 text-[11px] text-foreground hover:bg-accent"
            >
              <ListMusic className="size-3.5" />
              Playlists
            </Button>
          </TooltipTrigger>
          <TooltipContent>Playlists guardadas (P)</TooltipContent>
        </Tooltip>
      </div>
    </header>
  )
}
