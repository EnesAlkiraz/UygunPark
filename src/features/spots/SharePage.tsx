import { useEffect, useRef, useState, type FormEvent } from 'react'
import { PermissionCallout } from '@/components/PermissionCallout'
import { EmptyState, OfflineBar, SuccessPanel } from '@/components/ui/AsyncPanels'
import { FieldError, FormNotice } from '@/components/FormNotice'
import {
  badgeClass,
  buttonClass,
  cardClass,
  dangerButtonClass,
  fieldClass,
  Screen,
  secondaryButtonClass,
} from '@/components/Screen'
import { NAV, PERMISSIONS, ASYNC } from '@/lib/i18n/tr'
import { useOnline } from '@/hooks/useOnline'
import {
  DB_VEHICLE_CLASSES,
  DEFAULT_PIN,
  FILL_ETA_LABELS,
  FILL_ETAS,
  LENGTH_BAND_LABELS,
  LENGTH_BANDS,
  VEHICLE_CLASS_LABELS,
  type FillEta,
} from '@/features/spots/constants'
import { requestShareFix, resolveAccuracy } from '@/features/spots/location'
import { recodePhoto, type EncodedPhoto } from '@/features/spots/photo'
import { PinMap } from '@/features/spots/PinMap'
import { photoStepUnlocked, shareMessage } from '@/features/spots/rules'
import { cancelSpot, reportSpot, shareSpot, type SharedSpot } from '@/features/spots/spotService'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import type { DbLengthBand, DbVehicleClass } from '@/types'

export function SharePage() {
  const { session, demo } = useAuth()
  const [vehicleClass, setVehicleClass] = useState<DbVehicleClass | ''>('')
  const [lengthBand, setLengthBand] = useState<DbLengthBand | ''>('')
  const [fillEta, setFillEta] = useState<FillEta | null>(null)
  const [photo, setPhoto] = useState<EncodedPhoto | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const previewRef = useRef<string | null>(null)
  const [lat, setLat] = useState(DEFAULT_PIN.lat)
  const [lng, setLng] = useState(DEFAULT_PIN.lng)
  const [source, setSource] = useState<'gps' | 'pin'>(demo ? 'pin' : 'gps')
  const [accuracy, setAccuracy] = useState(demo ? 50 : 0)
  const [pinReady, setPinReady] = useState(demo)
  const [locNote, setLocNote] = useState(demo ? 'Haritada pini sürükleyerek konumu ayarlayın.' : '')
  const online = useOnline()
  const [locDenied, setLocDenied] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  const [spot, setSpot] = useState<SharedSpot | null>(null)
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [failed, setFailed] = useState(false)
  const [mapRecenterKey, setMapRecenterKey] = useState(demo ? 1 : 0)
  const [locatingPin, setLocatingPin] = useState(false)

  const unlocked = photoStepUnlocked({
    vehicleClass,
    lengthBand,
    fillEtaMinutes: fillEta,
  })
  const busy = status.kind === 'loading'

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    }
  }, [])

  if (!session) return null

  function movePin(nextLat: number, nextLng: number): void {
    setLat(nextLat)
    setLng(nextLng)
    setSource('pin')
    setAccuracy(50)
  }

  async function applyGpsToPin(openMap: boolean): Promise<boolean> {
    if (demo) {
      if (openMap) setPinReady(true)
      setLocNote('Haritada pini sürükleyerek konumu ayarlayın.')
      setMapRecenterKey((key) => key + 1)
      return true
    }
    setLocDenied(false)
    setLocatingPin(true)
    setLocNote('Konum alınıyor…')
    try {
      const fix = await requestShareFix()
      setLat(fix.lat)
      setLng(fix.lng)
      if (fix.accuracyM > 50) {
        setSource('pin')
        setAccuracy(50)
        setLocNote('Konum doğruluğu 50 m’den kötü. Pini düzeltin.')
      } else {
        setSource('gps')
        setAccuracy(fix.accuracyM)
        setLocNote(
          openMap
            ? 'Haritada konumunuz gösterildi. Pini sürükleyerek ince ayar yapın.'
            : 'Pin konumunuza taşındı. Gerekirse pini sürükleyin.',
        )
      }
      if (openMap) setPinReady(true)
      setMapRecenterKey((key) => key + 1)
      return true
    } catch (error) {
      setSource('pin')
      setAccuracy(50)
      setLocDenied(true)
      if (openMap) setPinReady(true)
      setLocNote(shareMessage(error))
      return false
    } finally {
      setLocatingPin(false)
    }
  }

  async function acquireLocationForMap(): Promise<boolean> {
    return applyGpsToPin(true)
  }

  async function snapPinToMyLocation(): Promise<void> {
    await applyGpsToPin(false)
  }

  async function onFile(file: File | undefined): Promise<void> {
    if (!file || !unlocked) return
    setStatus(loadingStatus)
    try {
      const encoded = await recodePhoto(file)
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
      const url = URL.createObjectURL(encoded.blob)
      previewRef.current = url
      setPhoto(encoded)
      setPreview(url)
      setStatus(idleStatus)
    } catch (error) {
      setPhoto(null)
      setStatus(errorStatus(shareMessage(error)))
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!session || busy) return
    if (!unlocked || !photo || !fillEta || !vehicleClass || !lengthBand) {
      setStatus(errorStatus('Önce araç, uzunluk, süre ve fotoğraf gerekli.'))
      return
    }
    if (!demo && !online) {
      setStatus(errorStatus(ASYNC.offlineShare))
      return
    }
    if (!demo && !pinReady) {
      setStatus(loadingStatus)
      await acquireLocationForMap()
      setStatus(idleStatus)
      return
    }

    setStatus(loadingStatus)
    setFailed(false)
    try {
      const created = await shareSpot({
        userId: session.user.id,
        idempotencyKey,
        vehicleClass,
        lengthBand,
        fillEtaMinutes: fillEta,
        lat,
        lng,
        accuracyM: resolveAccuracy(source, accuracy),
        width: photo.width,
        height: photo.height,
        blob: photo.blob,
      })
      setSpot(created)
      setStatus(
        successStatus(created.tokensAwarded === 0 ? 'İlan açık. Paylaşımda jeton verilmedi.' : 'İlan açıldı.'),
      )
    } catch (error) {
      setFailed(true)
      setStatus(errorStatus(shareMessage(error)))
    }
  }

  async function onCancel(): Promise<void> {
    if (!session || !spot || spot.status !== 'open' || busy) return
    setStatus(loadingStatus)
    try {
      await cancelSpot(session.user.id, spot.id, spot.photoPath)
      setSpot({ ...spot, status: 'closed' })
      setStatus(successStatus('İlan iptal edildi.'))
    } catch (error) {
      setStatus(errorStatus(shareMessage(error)))
    }
  }

  async function onReport(): Promise<void> {
    if (!session || !spot || busy) return
    setStatus(loadingStatus)
    try {
      await reportSpot(session.user.id, spot.id)
      setStatus(successStatus('Bildirim alındı.'))
    } catch (error) {
      setStatus(errorStatus(shareMessage(error)))
    }
  }

  function resetForm(): void {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current = null
    setPhoto(null)
    setPreview(null)
    setSpot(null)
    setFailed(false)
    setIdempotencyKey(crypto.randomUUID())
    setStatus(idleStatus)
    if (!demo) {
      setPinReady(false)
      setSource('gps')
      setLocNote('')
    }
  }

  const submitLabel = failed
    ? 'Tekrar dene'
    : !demo && !pinReady
      ? 'Konumu doğrula'
      : 'Park yerini paylaş'

  const stepDone = {
    vehicle: Boolean(vehicleClass),
    length: Boolean(lengthBand),
    fill: fillEta !== null,
    photo: Boolean(photo),
  }

  return (
    <Screen title={NAV.paylas}>
      {!online ? <OfflineBar message={ASYNC.offlineShare} /> : null}
      <div className="flex items-center gap-2">
        {([1, 2, 3] as const).map((step) => (
          <span
            key={step}
            className={`flex size-8 items-center justify-center rounded-full text-sm font-bold ${
              (step === 1 && stepDone.vehicle) ||
              (step === 2 && stepDone.length) ||
              (step === 3 && stepDone.fill)
                ? 'bg-gradient-to-br from-accent to-accent-dark text-white shadow-md'
                : 'border border-slate-200 bg-surface text-muted'
            }`}
          >
            {step}
          </span>
        ))}
        <span className="text-sm text-muted">Araç · Uzunluk · Süre</span>
      </div>
      <form className="flex flex-col gap-4" onSubmit={(event) => void onSubmit(event)} noValidate>
        <fieldset className={`${cardClass} flex flex-col gap-2`} disabled={busy}>
          <legend className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span className="flex size-6 items-center justify-center rounded-full bg-mint text-xs font-bold text-accent-dark">
              1
            </span>
            Araç sınıfı
          </legend>
          {DB_VEHICLE_CLASSES.map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="radio"
                name="vehicleClass"
                value={value}
                checked={vehicleClass === value}
                onChange={() => setVehicleClass(value)}
              />
              {VEHICLE_CLASS_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <fieldset className={`${cardClass} flex flex-col gap-2`} disabled={busy}>
          <legend className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span className="flex size-6 items-center justify-center rounded-full bg-mint text-xs font-bold text-accent-dark">
              2
            </span>
            Uzunluk bandı
          </legend>
          {LENGTH_BANDS.map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="radio"
                name="lengthBand"
                value={value}
                checked={lengthBand === value}
                onChange={() => setLengthBand(value)}
              />
              {LENGTH_BAND_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <fieldset className={`${cardClass} flex flex-col gap-2`} disabled={busy}>
          <legend className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span className="flex size-6 items-center justify-center rounded-full bg-mint text-xs font-bold text-accent-dark">
              3
            </span>
            Tahmini dolma süresi
          </legend>
          {FILL_ETAS.map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="radio"
                name="fillEta"
                value={value}
                checked={fillEta === value}
                onChange={() => setFillEta(value)}
              />
              {FILL_ETA_LABELS[value]}
            </label>
          ))}
        </fieldset>
        <fieldset
          className={`${cardClass} flex flex-col gap-2 ${unlocked ? '' : 'opacity-70'}`}
          disabled={!unlocked || busy}
        >
          <legend className="text-sm font-semibold text-ink">Fotoğraf {!unlocked ? '(önce 1–3)' : ''}</legend>
          <PermissionCallout title="Kamera / galeri" body={PERMISSIONS.cameraWhy} />
          <p id="photo-rule" className="rounded-xl bg-mint px-3 py-2 text-sm text-accent-dark">
            Kişi ve plaka görünmesin; yüz ve plakayı kapatın veya kadraj dışı bırakın.
          </p>
          {unlocked ? null : <FieldError message="Önce araç sınıfı, uzunluk ve süreyi seçin." />}
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className={`${secondaryButtonClass} relative flex cursor-pointer items-center justify-center gap-2 text-center`}>
              <span aria-hidden>📷</span> Fotoğraf çek
              <input
                className="absolute inset-0 cursor-pointer opacity-0"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                capture="environment"
                aria-describedby="photo-rule"
                disabled={!unlocked || busy}
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
            </label>
            <label className={`${secondaryButtonClass} relative flex cursor-pointer items-center justify-center text-center`}>
              Galeriden ekle
              <input
                className="absolute inset-0 cursor-pointer opacity-0"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                aria-describedby="photo-rule"
                disabled={!unlocked || busy}
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
            </label>
          </div>
          {preview ? (
            <img
              className="h-40 w-full rounded-2xl object-cover"
              src={preview}
              alt="Paylaşılacak park yeri"
              loading="lazy"
              decoding="async"
            />
          ) : null}
          <button className={secondaryButtonClass} type="button" disabled={!spot || busy} onClick={() => void onReport()}>
            Bildir
          </button>
        </fieldset>
        <PermissionCallout
          title="Konum izni"
          body={PERMISSIONS.locationWhy}
          denied={locDenied ? PERMISSIONS.locationDenied : undefined}
        />
        {pinReady ? (
          <div className={`${cardClass} flex flex-col gap-2 border-accent/20`}>
            <p className="text-sm font-semibold text-ink">Aktüel konum</p>
            <p className="text-sm text-muted">
              Konum doğrulandı (±{Math.round(resolveAccuracy(source, accuracy))} m). Pini sürükleyerek ince ayar yapın.
            </p>
            <PinMap
              lat={lat}
              lng={lng}
              onMove={movePin}
              recenterKey={mapRecenterKey}
              onLocate={() => void snapPinToMyLocation()}
              locating={locatingPin}
            />
            <button
              className={secondaryButtonClass}
              type="button"
              disabled={busy || locatingPin}
              onClick={() => void snapPinToMyLocation()}
            >
              {locatingPin ? 'Konum alınıyor…' : 'Pini konumuma taşı'}
            </button>
            {locNote ? (
              <p role="status" className="text-sm text-muted">
                {locNote}
              </p>
            ) : null}
            <label className="flex flex-col gap-1 text-sm">
              Enlem
              <input
                className={fieldClass}
                type="number"
                step="0.0001"
                value={lat}
                onChange={(event) => movePin(Number(event.target.value), lng)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Boylam
              <input
                className={fieldClass}
                type="number"
                step="0.0001"
                value={lng}
                onChange={(event) => movePin(lat, Number(event.target.value))}
              />
            </label>
          </div>
        ) : (
          <div className={`${cardClass} flex flex-col gap-2 border-accent/20`}>
            <p className="text-sm font-semibold text-ink">Aktüel konum</p>
            <p className="text-sm text-muted">
              Konum yalnızca bu paylaşım için istenir. Haritada görmek için düğmeye basın; izin vermezseniz pini elle ayarlayın.
            </p>
            <button
              className={secondaryButtonClass}
              type="button"
              disabled={busy}
              onClick={() => void acquireLocationForMap()}
            >
              Haritada konumumu göster
            </button>
            {locNote ? (
              <p role="status" className="text-sm text-muted">
                {locNote}
              </p>
            ) : null}
          </div>
        )}
        <FormNotice status={status} />
        {unlocked && photo ? (
          <p className={`${badgeClass} w-fit px-3 py-1.5 text-sm`}>+10 Jeton kazanacaksın</p>
        ) : null}
        <button className={`${buttonClass} text-base`} type="submit" disabled={busy || !unlocked || !photo}>
          {submitLabel}
        </button>
      </form>
      {spot ? (
        <section className={`${cardClass} flex flex-col gap-2`} aria-live="polite">
          <h2 className="text-lg font-medium">{spot.status === 'open' ? 'Açık ilan' : 'İptal edilen ilan'}</h2>
          {spot.status === 'open' ? (
            <SuccessPanel message={`İlan açık. Jeton: ${spot.tokensAwarded}. Fotoğraf ilanla eşlendi.`} />
          ) : (
            <p className="text-sm text-muted">İlan kapatıldı.</p>
          )}
          <button
            className={dangerButtonClass}
            type="button"
            disabled={spot.status !== 'open' || busy}
            onClick={() => void onCancel()}
          >
            İlanı iptal et
          </button>
          <button className={secondaryButtonClass} type="button" disabled={busy} onClick={resetForm}>
            Yeni paylaşım
          </button>
        </section>
      ) : (
        <EmptyState title={ASYNC.emptyShare} />
      )}
    </Screen>
  )
}
