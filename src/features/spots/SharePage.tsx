import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FieldError, FormNotice } from '@/components/FormNotice'
import { buttonClass, dangerButtonClass, fieldClass, Screen, secondaryButtonClass } from '@/components/Screen'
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
  const [locNote, setLocNote] = useState(demo ? 'Demo: konum izni istenmez. Pini sürükleyin.' : '')
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' && navigator.onLine === false)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  const [spot, setSpot] = useState<SharedSpot | null>(null)
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [failed, setFailed] = useState(false)

  const unlocked = photoStepUnlocked({
    vehicleClass,
    lengthBand,
    fillEtaMinutes: fillEta,
  })
  const busy = status.kind === 'loading'

  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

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
    if (!demo && offline) {
      setStatus(errorStatus('Çevrimdışı. Bağlantı gelince tekrar deneyin.'))
      return
    }
    if (!demo && !pinReady) {
      setStatus(loadingStatus)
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
          setLocNote('Pini sürükleyerek düzeltebilirsiniz.')
        }
      } catch (error) {
        setSource('pin')
        setAccuracy(50)
        setLocNote(shareMessage(error))
      }
      setPinReady(true)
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

  const submitLabel = failed ? 'Tekrar dene' : !demo && !pinReady ? 'Konumu al' : 'Paylaş'

  return (
    <Screen title="Park yeri paylaş">
      {offline ? (
        <p role="status" className="text-sm text-muted">
          {demo ? 'Çevrimdışı demo: ilan bu cihazda kalır.' : 'Çevrimdışı. Paylaşım beklemede.'}
        </p>
      ) : null}
      <form className="flex flex-col gap-4" onSubmit={(event) => void onSubmit(event)} noValidate>
        <fieldset className="flex flex-col gap-2" disabled={busy}>
          <legend className="text-sm font-medium">Araç sınıfı</legend>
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
        <fieldset className="flex flex-col gap-2" disabled={busy}>
          <legend className="text-sm font-medium">Uzunluk bandı</legend>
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
        <fieldset className="flex flex-col gap-2" disabled={busy}>
          <legend className="text-sm font-medium">Tahmini dolma süresi</legend>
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
        <fieldset className="flex flex-col gap-2" disabled={!unlocked || busy}>
          <legend className="text-sm font-medium">Fotoğraf</legend>
          <p id="photo-rule" className="text-sm text-muted">
            Fotoğrafta kişi ve plaka olmasın.
          </p>
          {unlocked ? null : <FieldError message="Önce araç sınıfı, uzunluk ve süreyi seçin." />}
          <label className="flex min-h-11 items-center text-sm">
            Kamera
            <input
              className="ml-3 min-h-11"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              capture="environment"
              aria-describedby="photo-rule"
              disabled={!unlocked || busy}
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>
          <label className="flex min-h-11 items-center text-sm">
            Galeri
            <input
              className="ml-3 min-h-11"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              aria-describedby="photo-rule"
              disabled={!unlocked || busy}
              onChange={(event) => void onFile(event.target.files?.[0])}
            />
          </label>
          {preview ? <img className="h-40 w-full rounded-md object-cover" src={preview} alt="Paylaşılacak park yeri" /> : null}
          <button className={secondaryButtonClass} type="button" disabled={!spot || busy} onClick={() => void onReport()}>
            Bildir
          </button>
        </fieldset>
        {pinReady ? (
          <div className="flex flex-col gap-2">
            <PinMap lat={lat} lng={lng} onMove={movePin} />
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
          <p className="text-sm text-muted">Konum, paylaşım düğmesine basınca istenir.</p>
        )}
        <FormNotice status={status} />
        <button className={buttonClass} type="submit" disabled={busy || !unlocked || !photo}>
          {submitLabel}
        </button>
      </form>
      {spot ? (
        <section className="flex flex-col gap-2" aria-live="polite">
          <h2 className="text-lg font-medium">{spot.status === 'open' ? 'Açık ilan' : 'İptal edilen ilan'}</h2>
          <p className="text-sm text-muted">Jeton: {spot.tokensAwarded}. Fotoğraf ilanla eşlendi.</p>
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
        <p className="text-sm text-muted">Henüz paylaşılmış ilan yok.</p>
      )}
    </Screen>
  )
}
