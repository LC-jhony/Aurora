import { useState, type ReactElement } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { PlayerApi } from '@/hooks/usePlayer'

interface PlaylistsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  player: PlayerApi
}

export function PlaylistsDialog({
  open,
  onOpenChange,
  player
}: PlaylistsDialogProps): ReactElement {
  const [name, setName] = useState('')

  const create = (): void => {
    player.savePlaylist(name)
    setName('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-border bg-popover text-popover-foreground shadow-2xl shadow-black/30">
        <DialogHeader>
          <DialogTitle className="text-sm font-semibold tracking-tight">
            Playlists guardadas
          </DialogTitle>
        </DialogHeader>

        <div className="p-1">
          <div className="mb-4 flex gap-2">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') create()
              }}
              placeholder="Nombre de la playlist"
              maxLength={40}
              className="h-9 flex-1 border-input bg-background/60 text-sm placeholder:text-muted-foreground/70 focus-visible:border-primary/50"
            />
            <Button
              onClick={create}
              className="bg-primary px-4 text-sm text-primary-foreground hover:bg-primary/90"
            >
              Guardar
            </Button>
          </div>
          <p className="mb-3 text-[10px] text-muted-foreground/70">
            Guarda la cola actual. Las pistas locales necesitan volver a importarse en otra sesión.
          </p>

          <ScrollArea className="max-h-[280px]">
            <div className="space-y-1.5 pr-2">
              {player.playlists.length === 0 ? (
                <p className="py-6 text-center text-[12px] text-muted-foreground/70">
                  Aún no hay playlists guardadas
                </p>
              ) : (
                player.playlists.map((playlist, index) => (
                  <div
                    key={`${playlist.name}-${playlist.createdAt}`}
                    className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-medium text-foreground">
                        {playlist.name}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {playlist.ids.length} pistas ·{' '}
                        {new Date(playlist.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        player.loadPlaylist(index)
                        onOpenChange(false)
                      }}
                      className="border border-primary/30 bg-primary/15 px-2 text-[10px] text-primary hover:bg-primary/25"
                    >
                      Cargar
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Eliminar playlist"
                      onClick={() => player.deletePlaylist(index)}
                      className="size-6 text-muted-foreground hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  )
}
