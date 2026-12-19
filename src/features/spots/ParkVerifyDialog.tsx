import { useEffect, useId, useRef, useState } from 'react'
import { PermissionCallout } from '@/components/PermissionCallout'
import { buttonClass, fieldClass, secondaryButtonClass } from '@/components/Screen'
import { PERMISSIONS } from '@/lib/i18n/tr'
import { isDemoMode } from '@/features/auth/authService'
import {
  arrivalAccuracyIssue,
  arrivalAccuracyLimitM,
  arrivalDistanceIssue,
  haversineDistanceM,
} from '@/features/spots/arrivalRules'
import { locationUserMessage, requestShareFix } from '@/features/spots/location'
import { recodePhoto, type EncodedPhoto } from '@/features/spots/photo'
import { confirmPark } from '@/features/spots/reservationService'

type ParkTarget = {
  id: string
  lat: number
  lng: number
  ownerId: string
}

type ParkVerifyDialogProps = {
  userId: string
  spot: ParkTarget
  onClose: () => void
  onSuccess: (tokensAwarded: number) => void
}

export function ParkVerifyDialog({ userId, spot, onClose, onSuccess }: ParkVerifyDialogProps) {
  const titleId = useId()
  const previewRef = useRef<string | null>(null)
  const inflight = useRef(false)
  const [locBusy, setLocBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [submitBusy, setSubmitBusy] = useState(false)
  const [fix, setFix] = useState<{ lat: number; lng: number; accuracyM: number } | null>(null)
  const [distanceM, setDistanceM] = useState<number | null>(null)
  const [locationOk, setLocationOk] = useState(false)
  const [locationNote, setLocationNote] = useState('')
  const [photo, setPhoto] = useState<EncodedPhoto | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  async function verifyLocation(): Promise<void> {
    if (locBusy || submitBusy) return
    setLocBusy(true)
    setError('')
    setLocationOk(false)
    try {
      const next = await requestShareFix()
      const accuracyIssue = arrivalAccuracyIssue(next.accuracyM, arrivalAccuracyLimitM(isDemoMode()))
      const meters = haversineDistanceM(next.lat, next.lng, spot.lat, spot.lng)
      setFix(next)
      setDistanceM(meters)
      if (accuracyIssue) {
        setLocationNote(accuracyIssue)
        return
      }
      const distanceIssue = arrivalDistanceIssue(next.lat, next.lng, spot.lat, spot.lng, false)
      if (distanceIssue) {
        setLocationNote(distanceIssue)
        return
      }
      setLocationOk(true)
      setLocationNote(`Konum doğrulandı (${Math.round(meters)} m).`)
    } catch (caught) {
      setFix(null)
      setDistanceM(null)
      setLocationNote(locationUserMessage(caught))
    } finally {
      setLocBusy(false)
    }
  }

  async function onFile(file: File | undefined): Promise<void> {
    if (!file || photoBusy || submitBusy) return
    setPhotoBusy(true)
    setError('')
    try {
      const encoded = await recodePhoto(file)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      const url = URL.createObjectURL(encoded.blob)
      previewRef.current = url
      setPhoto(encoded)
      setPreview(url)
    } catch (caught) {
      setPhoto(null)
      setPreview(null)
      setError(caught instanceof Error ? caught.message : 'Fotoğraf işlenemedi.')
    } finally {
      setPhotoBusy(false)
    }
  }

  async function onConfirm(): Promise<void> {
    if (inflight.current || submitBusy || !locationOk || !fix || !photo) return
    inflight.current = true
    setSubmitBusy(true)
    setError('')
    try {
      const result = await confirmPark(userId, spot, {
        lat: fix.lat,
        lng: fix.lng,
        accuracyM: fix.accuracyM,
        photo: photo.blob,
      })
      onSuccess(result.tokensAwarded)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Varış kaydedilemedi.')
    } finally {
      inflight.current = false
      setSubmitBusy(false)
    }
  }

  const busy = locBusy || photoBusy || submitBusy

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center" role="presentation">
      <button className="absolute inset-0 cursor-default" type="button" aria-label="Doğrulamayı kapat" onClick={onClose} />
      <div
        className="relative z-10 flex max-h-[min(90dvh,36rem)] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-2xl bg-surface p-4 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <h2 id={titleId} className="text-lg font-semibold text-ink">
          Park ettim
        </h2>
        <p className="text-sm text-muted">Konum ve fotoğraf doğrulanınca ilan kapanır ve jeton yazılır.</p>

        <section className="flex flex-col gap-2 rounded-2xl border border-slate-100 p-3">
          <p className="text-sm font-semibold text-ink">1. Konum doğrulaması</p>
          <PermissionCallout title="Konum" body={PERMISSIONS.locationWhy} />
          <button className={secondaryButtonClass} type="button" disabled={busy} onClick={() => void verifyLocation()}>
            {locBusy ? 'Konum alınıyor…' : 'Konumu doğrula'}
          </button>
          {locationNote ? (
            <p
              className={`rounded-xl px-3 py-2 text-sm ${locationOk ? 'bg-mint text-accent-dark' : 'bg-canvas text-ink'}`}
              role="status"
            >
              {locationOk ? '✓ ' : ''}
              {locationNote}
              {!locationOk && distanceM !== null ? ` Mesafe: ${Math.round(distanceM)} m.` : ''}
            </p>
          ) : null}
        </section>

        <section className="flex flex-col gap-2 rounded-2xl border border-slate-100 p-3">
          <p className="text-sm font-semibold text-ink">2. Fotoğraf doğrulaması</p>
          <PermissionCallout title="Kamera / galeri" body={PERMISSIONS.cameraWhy} />
          <p id="park-photo-rule" className="rounded-xl bg-mint px-3 py-2 text-sm text-accent-dark">
            Plaka ve yüz görünmesin; kadrajda kişi veya plaka olmasın.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className={`${secondaryButtonClass} relative flex cursor-pointer items-center justify-center text-center`}>
              Fotoğraf çek
              <input
                className="absolute inset-0 cursor-pointer opacity-0"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                capture="environment"
                aria-describedby="park-photo-rule"
                disabled={busy}
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
            </label>
            <label className={`${secondaryButtonClass} relative flex cursor-pointer items-center justify-center text-center`}>
              Galeriden ekle
              <input
                className="absolute inset-0 cursor-pointer opacity-0"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                aria-describedby="park-photo-rule"
                disabled={busy}
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
            </label>
          </div>
          {preview ? (
            <img
              className={`${fieldClass} h-40 object-cover p-0`}
              src={preview}
              alt="Varış fotoğrafı önizlemesi"
            />
          ) : null}
        </section>

        {error ? (
          <p className="text-sm text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <button
          className={buttonClass}
          type="button"
          disabled={busy || !locationOk || !photo}
          onClick={() => void onConfirm()}
        >
          {submitBusy ? 'Kaydediliyor…' : 'Onayla ve park et'}
        </button>
        <button className={secondaryButtonClass} type="button" disabled={submitBusy} onClick={onClose}>
          Vazgeç
        </button>
      </div>
    </div>
  )
}
