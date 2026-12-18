import type { DivIcon } from 'leaflet'

/** Vite paketinde varsayılan marker PNG yolu kırıldığı için harici görsel kullanmaz. */
export function dragPinDivIcon(leaflet: typeof import('leaflet')): DivIcon {
  return leaflet.divIcon({
    className: '',
    html: `<span style="display:flex;width:34px;height:34px;align-items:center;justify-content:center;border-radius:9999px;border:3px solid #fff;background:linear-gradient(135deg,#10b981,#047857);box-shadow:0 2px 10px rgba(0,0,0,.4);font-size:13px;font-weight:800;color:#fff;cursor:grab">P</span>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  })
}