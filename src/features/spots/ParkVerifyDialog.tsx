import { useEffect, useId, useRef, useState } from 'react'
import { OverlayPortal } from '@/components/OverlayPortal'
import { PermissionCallout } from '@/components/PermissionCallout'
import {
  buttonClass,
  fieldClass,
  overlayClass,
  secondaryButtonClass,
} from '@/components/Screen'
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock'
import { PERMISSIONS } from '@/lib/i18n/tr'
import { PHOTO_ACCEPT, PHOTO_HEIC_HINT } from '@/features/spots/constants'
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

export function ParkVerifyDialog({
  userId,
  spot,
  onClose,
  onSuccess,
}: ParkVerifyDialogProps) {
  const titleId = useId()
  const previewRef = useRef<string | null>(null)
  const inflight = useRef(false)
  const [locBusy, setLocBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [submitBusy, setSubmitBusy] = useState(false)
  const [fix, setFix] = useState<{
    lat: number
    lng: number
    accuracyM: number
  } | null>(null)
  const [distanceM, setDistanceM] = useState<number | null>(null)
  const [locationOk, setLocationOk] = useState(false)
  const [locationNote, setLocationNote] = useState('')
  const [photo, setPhoto] = useState<EncodedPhoto | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState('')
  useBodyScrollLock()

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
      const accuracyIssue = arrivalAccuracyIssue(
        next.accuracyM,
        arrivalAccuracyLimitM(isDemoMode()),
      )
      const meters = haversineDistanceM(next.lat, next.lng, spot.lat, spot.lng)
      setFix(next)
      setDistanceM(meters)
      if (accuracyIssue) {
        setLocationNote(accuracyIssue)
        return
      }
      const distanceIssue = arrivalDistanceIssue(
        next.lat,
        next.lng,
        spot.lat,
        spot.lng,
        false,
      )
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
      setError(
        caught instanceof Error ? caught.message : 'Fotoğraf işlenemedi.',
      )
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
      setError(
        caught instanceof Error ? caught.message : 'Varış kaydedilemedi.',
      )
    } finally {
      inflight.current = false
      setSubmitBusy(false)
    }
  }

  const busy = locBusy || photoBusy || submitBusy

  return (
    <OverlayPortal>
      <div
        className={`${overlayClass} sm:items-center sm:p-4`}
        role="presentation"
      >
        <button
          className="absolute inset-0 cursor-default"
          type="button"
          aria-label="Doğrulamayı kapat"
          onClick={onClose}
        />
        <div
          className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-surface shadow-xl sm:rounded-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div className="sticky top-0 z-10 shrink-0 border-b border-slate-200/80 bg-surface px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h2
                  id={titleId}
                  className="break-words text-lg font-semibold leading-snug text-ink"
                >
                  Park ettim
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Konum ve fotoğraf doğrulanınca ilan kapanır ve jeton yazılır.
                </p>
              </div>
              <button
                className="flex size-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-canvas"
                type="button"
                aria-label="Doğrulamayı kapat"
                onClick={onClose}
              >
                <svg
                  className="size-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden
                >
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <section className="flex flex-col gap-2 rounded-2xl border border-slate-100 p-3">
              <p className="text-sm font-semibold text-ink">
                1. Konum doğrulaması
              </p>
              <PermissionCallout title="Konum" body={PERMISSIONS.locationWhy} />
              <button
                className={secondaryButtonClass}
                type="button"
                disabled={busy}
                onClick={() => void verifyLocation()}
              >
                {locBusy ? 'Konum alınıyor…' : 'Konumu doğrula'}
              </button>
              {locationNote ? (
                <p
                  className={`rounded-xl px-3 py-2 text-sm ${locationOk ? 'bg-mint text-accent-dark' : 'bg-canvas text-ink'}`}
                  role="status"
                >
                  {locationOk ? '✓ ' : ''}
                  {locationNote}
                  {!locationOk && distanceM !== null
                    ? ` Mesafe: ${Math.round(distanceM)} m.`
                    : ''}
                </p>
              ) : null}
            </section>

            <section className="flex flex-col gap-2 rounded-2xl border border-slate-100 p-3">
              <p className="text-sm font-semibold text-ink">
                2. Fotoğraf doğrulaması
              </p>
              <PermissionCallout
                title="Kamera / galeri"
                body={PERMISSIONS.cameraWhy}
              />
              <p id="park-photo-rule" className="text-sm text-accent-dark">
                Kişi ve plaka görünmesin.
              </p>
              <p className="text-sm text-muted">{PHOTO_HEIC_HINT}</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <label
                  className={`${secondaryButtonClass} relative flex cursor-pointer items-center justify-center text-center`}
                >
                  Fotoğraf çek
                  <input
                    className="absolute inset-0 cursor-pointer opacity-0"
                    type="file"
                    accept={PHOTO_ACCEPT}
                    capture="environment"
                    aria-describedby="park-photo-rule"
                    disabled={busy}
                    onChange={(event) => void onFile(event.target.files?.[0])}
                  />
                </label>
                <label
                  className={`${secondaryButtonClass} relative flex cursor-pointer items-center justify-center text-center`}
                >
                  Galeriden ekle
                  <input
                    className="absolute inset-0 cursor-pointer opacity-0"
                    type="file"
                    accept={PHOTO_ACCEPT}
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
            <button
              className={secondaryButtonClass}
              type="button"
              disabled={submitBusy}
              onClick={onClose}
            >
              Vazgeç
            </button>
          </div>
        </div>
      </div>
    </OverlayPortal>
  )
}
