export const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'

export function readTileUrlTemplate(): string {
  const fromEnv = import.meta.env.VITE_TILE_URL?.trim() ?? ''
  return fromEnv.length > 0 ? fromEnv : DEFAULT_TILE_URL
}