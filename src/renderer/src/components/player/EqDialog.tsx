import type { ReactElement } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { EQ_LABELS, PRESETS } from '@/lib/player'
import type { PlayerApi } from '@/hooks/usePlayer'

interface EqDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  player: PlayerApi
}

export function EqDialog({ open, onOpenChange, player }: EqDialogProps): ReactElement {
  const formatDb = (value: number): string => `${value > 0 ? '+' : ''}${value.toFixed(1)}dB`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-border bg-popover text-popover-foreground shadow-2xl shadow-black/30">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold tracking-tight">
            Ecualizador paramétrico
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 p-1">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Preset</p>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {Object.keys(PRESETS).map((name) => (
                <Button
                  key={name}
                  variant="outline"
                  size="sm"
                  onClick={() => player.applyPreset(name)}
                  className="border-border bg-muted px-2 py-1.5 text-[11px] text-foreground hover:bg-accent"
                >
                  {name === 'vshape' ? 'V-Shape' : name[0].toUpperCase() + name.slice(1)}
                </Button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {EQ_LABELS.map((label, index) => (
              <div key={label} className="flex items-center gap-3">
                <span className="w-10 shrink-0 text-[10px] text-muted-foreground">{label}</span>
                <Slider
                  aria-label={`Banda ${label}`}
                  value={[player.eqValues[index] ?? 0]}
                  min={-12}
                  max={12}
                  step={0.5}
                  onValueChange={([value]) => player.setEqValue(index, value)}
                  className="flex-1 [&_[data-slot=slider-range]]:bg-gradient-to-r [&_[data-slot=slider-range]]:from-indigo-500 [&_[data-slot=slider-range]]:to-fuchsia-500"
                />
                <span className="w-10 shrink-0 text-right text-[10px] tabular-nums text-foreground">
                  {formatDb(player.eqValues[index] ?? 0)}
                </span>
              </div>
            ))}
          </div>

          <Separator />

          <div className="flex items-center gap-3">
            <span className="w-14 shrink-0 text-[10px] uppercase tracking-wider text-muted-foreground">
              Preamp
            </span>
            <Slider
              aria-label="Preamp"
              value={[player.preampDb]}
              min={-12}
              max={12}
              step={0.5}
              onValueChange={([value]) => player.setPreamp(value)}
              className="flex-1 [&_[data-slot=slider-range]]:bg-gradient-to-r [&_[data-slot=slider-range]]:from-indigo-500 [&_[data-slot=slider-range]]:to-fuchsia-500"
            />
            <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
              {formatDb(player.preampDb)}
            </span>
          </div>

          <Separator />

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-muted-foreground">Aplica en tiempo real</span>
            <Button
              variant="outline"
              size="sm"
              onClick={player.resetEq}
              className="border-border bg-muted text-[11px] text-foreground hover:bg-accent"
            >
              Resetear
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
