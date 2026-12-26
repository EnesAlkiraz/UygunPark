import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'

const OVERLAY_ROOT_ID = 'uygunpark-overlay-root'

function overlayRoot(): HTMLElement {
  const existing = document.getElementById(OVERLAY_ROOT_ID)
  if (existing) return existing
  const root = document.createElement('div')
  root.id = OVERLAY_ROOT_ID
  document.body.appendChild(root)
  return root
}

/** Modal/dialog içeriğini harita stacking context'inden çıkarır. */
export function OverlayPortal({ children }: { children: ReactNode }) {
  return createPortal(children, overlayRoot())
}
