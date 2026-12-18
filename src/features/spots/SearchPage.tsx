import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DurationLabel } from '@/components/DurationLabel'
import { PermissionCallout } from '@/components/PermissionCallout'
import { EmptyState, ErrorPanel, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import { buttonClass, cardClass, dangerButtonClass, fieldClass, Screen, secondaryButtonClass } from '@/components/Screen'
import { ASYNC, NAV, PERMISSIONS, TRIP } from '@/lib/i18n/tr'
import { useOnline } from '@/hooks/useOnline'
import {
  DB_VEHICLE_CLASSES,
  DEFAULT_PIN,
  FILL_ETA_LABELS,
  LENGTH_BAND_LABELS,
  VEHICLE_CLASS_LABELS,
} from '@/features/spots/constants'
import { requestShareFix } from '@/features/spots/location'
import { SpotMap } from '@/features/spots/SpotMap'
import {
  DEFAULT_RADIUS_M,
  formatAgeMinutes,
  formatDistance,
  POLL_MS,
  SEARCH_LIMIT,
  type MapBounds,
  type RankedSpot,
} from '@/features/spots/searchLogic'
import { demoArrivalBypassAllowed } from '@/features/spots/arrivalRules'
import { directionsUrl, MAP_APP_LABELS, MAP_APP_OPTIONS, readMapApp, saveMapApp, type MapApp } from '@/features/spots/mapNavigation'
import {
  cancelReservation,
  confirmArrival,
  fetchActiveReservation,
  lockRemainingMs,
  markSpotGone,
  startDeparture,
  type ActiveReservation,
} from '@/features/spots/reservationService'
import { cancelSpot, reportInvalidSpot } from '@/features/spots/spotService'
import { searchSpots } from '@/features/spots/searchService'
import { toDbVehicle } from '@/features/profile/vehicle'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, type FormStatus } from '@/lib/formStatus'
import type { DbVehicleClass } from '@/types'

export function SearchPage() {
  const { session, profile } = useAuth()
  const profileVehicle: DbVehicleClass = profile?.vehicleClass
    ? toDbVehicle(profile.vehicleClass).vehicle_class
    : 'car'
  const [vehicleOverride, setVehicleOverride] = useState<DbVehicleClass | null>(null)
  const vehicleClass = vehicleOverride ?? profileVehicle
  const [center, setCenter] = useState(DEFAULT_PIN)
  const [bounds, setBounds] = useState<MapBounds>({
    south: DEFAULT_PIN.lat - 0.02,
    west: DEFAULT_PIN.lng - 0.02,
    north: DEFAULT_PIN.lat + 0.02,
    east: DEFAULT_PIN.lng + 0.02,
  })
  const [spots, setSpots] = useState<RankedSpot[]>([])
  const [total, setTotal] = useState(0)
  const [serverNowMs, setServerNowMs] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [mapBroken, setMapBroken] = useState(false)
  const online = useOnline()
  const [locNote, setLocNote] = useState('')
  const [locDenied, setLocDenied] = useState(false)
  const [trip, setTrip] = useState<ActiveReservation | null>(null)
  const [mapApp, setMapApp] = useState<MapApp>(() => readMapApp())
  const [tripSecondsLeft, setTripSecondsLeft] = useState<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const debounceRef = useRef<number | null>(null)

  const selected = useMemo(
    () => spots.find((spot) => spot.id === selectedId) ?? null,
    [spots, selectedId],
  )

  const runSearch = useCallback(
    async (nextOffset: number) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setStatus(loadingStatus)
      try {
        const result = await searchSpots(
          {
            vehicleClass,
            bounds,
            centerLat: center.lat,
            centerLng: center.lng,
            radiusM: DEFAULT_RADIUS_M,
            limit: SEARCH_LIMIT,
            offset: nextOffset,
          },
          controller.signal,
        )
        setSpots((prev) => (nextOffset === 0 ? result.items : [...prev, ...result.items]))
        setTotal(result.total)
        setServerNowMs(result.serverNowMs)
        setStatus(idleStatus)
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setStatus(errorStatus(error instanceof Error ? error.message : 'Arama başarısız.'))
      }
    },
    [bounds, center.lat, center.lng, vehicleClass],
  )

  const scheduleSearch = useCallback(
    (nextOffset = 0) => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
      debounceRef.current = window.setTimeout(() => {
        void runSearch(nextOffset)
      }, 400)
    },
    [runSearch],
  )

  useEffect(() => {
    scheduleSearch(0)
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current)
      abortRef.current?.abort()
    }
  }, [scheduleSearch])

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      void runSearch(0)
    }, POLL_MS)
    return () => window.clearInterval(id)
  }, [runSearch])

  useEffect(() => {
    if (!session) return
    void fetchActiveReservation(session.user.id).then((next) => {
      setTrip(next)
      setTripSecondsLeft(next ? Math.ceil(lockRemainingMs(next.expiresAt) / 1000) : null)
    })
  }, [session])

  useEffect(() => {
    if (!trip) return
    const id = window.setInterval(() => {
      setTripSecondsLeft(Math.ceil(lockRemainingMs(trip.expiresAt) / 1000))
    }, 1000)
    return () => window.clearInterval(id)
  }, [trip])

  const applyMyLocation = useCallback(async () => {
    setLocDenied(false)
    setLocNote('Konum alınıyor…')
    try {
      const fix = await requestShareFix()
      setCenter({ lat: fix.lat, lng: fix.lng })
      setLocNote('Konum yalnızca bu arama için kullanıldı.')
      scheduleSearch(0)
    } catch {
      setLocDenied(true)
      setLocNote('Haritayı kaydırarak aramaya devam edebilirsiniz.')
    }
  }, [scheduleSearch])

  const onCancel = useCallback(
    async (spot: RankedSpot) => {
      if (!session || spot.ownerId !== session.user.id) return
      setStatus(loadingStatus)
      try {
        await cancelSpot(session.user.id, spot.id, spot.photoPath)
        scheduleSearch(0)
        setSelectedId(null)
        setStatus(idleStatus)
      } catch (error) {
        setStatus(errorStatus(error instanceof Error ? error.message : 'İptal edilemedi.'))
      }
    },
    [scheduleSearch, session],
  )

  const onReport = useCallback(
    async (spot: RankedSpot) => {
      if (!session) return
      setStatus(loadingStatus)
      try {
        await reportInvalidSpot(session.user.id, spot.id)
        scheduleSearch(0)
        setStatus(idleStatus)
      } catch (error) {
        setStatus(errorStatus(error instanceof Error ? error.message : 'Bildirilemedi.'))
      }
    },
    [scheduleSearch, session],
  )

  const onStartTrip = useCallback(
    async (spot: RankedSpot) => {
      if (!session || spot.ownerId === session.user.id) return
      setStatus(loadingStatus)
      try {
        const active = await startDeparture(session.user.id, {
          id: spot.id,
          lat: spot.lat,
          lng: spot.lng,
        })
        setTrip(active)
        setTripSecondsLeft(Math.ceil(lockRemainingMs(active.expiresAt) / 1000))
        setSelectedId(null)
        scheduleSearch(0)
        setStatus(idleStatus)
      } catch (error) {
        setStatus(errorStatus(error instanceof Error ? error.message : 'Yola çıkılamadı.'))
      }
    },
    [scheduleSearch, session],
  )

  const onCancelTrip = useCallback(async () => {
    if (!session || !trip) return
    setStatus(loadingStatus)
    try {
      await cancelReservation(session.user.id, trip.id)
      setTrip(null)
      setTripSecondsLeft(null)
      scheduleSearch(0)
      setStatus(idleStatus)
    } catch (error) {
      setStatus(errorStatus(error instanceof Error ? error.message : 'İptal edilemedi.'))
    }
  }, [scheduleSearch, session, trip])

  const onConfirmArrival = useCallback(
    async (bypass = false) => {
      if (!session || !trip) return
      setStatus(loadingStatus)
      try {
        await confirmArrival(session.user.id, trip, bypass ? { bypass: true } : undefined)
        setTrip(null)
        setTripSecondsLeft(null)
        scheduleSearch(0)
        setStatus(idleStatus)
      } catch (error) {
        setStatus(errorStatus(error instanceof Error ? error.message : 'Varış kaydedilemedi.'))
      }
    },
    [scheduleSearch, session, trip],
  )

  const onMarkGone = useCallback(async () => {
    if (!session || !trip) return
    setStatus(loadingStatus)
    try {
      await markSpotGone(session.user.id, trip.id)
      setTrip(null)
      setTripSecondsLeft(null)
      scheduleSearch(0)
      setStatus(idleStatus)
    } catch (error) {
      setStatus(errorStatus(error instanceof Error ? error.message : 'İşlem başarısız.'))
    }
  }, [scheduleSearch, session, trip])

  if (!session) return null

  const tripExpired = Boolean(trip && tripSecondsLeft !== null && tripSecondsLeft <= 0)

  return (
    <Screen title={NAV.harita}>
      {!online ? <OfflineBar /> : null}
      <PermissionCallout
        title="Konum izni"
        body={PERMISSIONS.locationWhy}
        denied={locDenied ? PERMISSIONS.locationDenied : undefined}
      />
      {locNote ? (
        <p className="text-sm text-muted" role="status">
          {locNote}
        </p>
      ) : null}
      <label className="flex flex-col gap-1 text-sm">
        Arama için araç sınıfı
        <select
          className={fieldClass}
          value={vehicleClass}
          onChange={(event) => {
            setVehicleOverride(event.target.value as DbVehicleClass)
            setSelectedId(null)
            scheduleSearch(0)
          }}
        >
          {DB_VEHICLE_CLASSES.map((value) => (
            <option key={value} value={value}>
              {VEHICLE_CLASS_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      <button className={secondaryButtonClass} type="button" onClick={() => void applyMyLocation()}>
        Konumumu kullan
      </button>
      <p className="text-xs text-muted">Adres arama: N/A - yerel/demo. Canlı güncelleme: aralıklı yenileme (Realtime yok).</p>

      {status.kind === 'loading' && spots.length === 0 ? <SkeletonBlock lines={4} /> : null}
      {status.kind === 'error' ? <ErrorPanel message={status.message} /> : null}

      {trip ? (
        <article className={`${cardClass} flex flex-col gap-2 border-accent/35`}>
          <p className="text-base font-semibold">{TRIP.heading}</p>
          <p className="text-sm text-muted">{TRIP.noGuarantee}</p>
          <p className="text-xs text-muted">
            Kilit süresi:{' '}
            {tripExpired
              ? 'süresi doldu'
              : tripSecondsLeft === null
                ? 'hesaplanıyor…'
                : `${tripSecondsLeft} sn kaldı`}
            .
          </p>
          <label className="flex flex-col gap-1 text-sm">
            Yol tarifi uygulaması
            <select
              className={fieldClass}
              value={mapApp}
              onChange={(event) => {
                const next = event.target.value as MapApp
                setMapApp(next)
                saveMapApp(next)
              }}
            >
              {MAP_APP_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {MAP_APP_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <a
            className={`${secondaryButtonClass} text-center`}
            href={directionsUrl(mapApp, trip.lat, trip.lng)}
            rel="noreferrer"
            target="_blank"
          >
            Yol tarifi aç
          </a>
          <button
            className={buttonClass}
            type="button"
            disabled={status.kind === 'loading' || tripExpired}
            onClick={() => void onConfirmArrival(false)}
          >
            Park ettim
          </button>
          {demoArrivalBypassAllowed() ? (
            <button
              className={secondaryButtonClass}
              type="button"
              disabled={status.kind === 'loading' || tripExpired}
              onClick={() => void onConfirmArrival(true)}
            >
              Demo: varışı atla (yalnızca geliştirme)
            </button>
          ) : null}
          <button
            className={secondaryButtonClass}
            type="button"
            disabled={status.kind === 'loading' || tripExpired}
            onClick={() => void onMarkGone()}
          >
            Yer dolmuş
          </button>
          <button
            className={dangerButtonClass}
            type="button"
            disabled={status.kind === 'loading' || tripExpired}
            onClick={() => void onCancelTrip()}
          >
            Yolculuğu iptal et
          </button>
          {tripExpired ? (
            <button
              className={secondaryButtonClass}
              type="button"
              onClick={() => {
                void fetchActiveReservation(session.user.id).then((next) => {
                  setTrip(next)
                  setTripSecondsLeft(
                    next ? Math.ceil(lockRemainingMs(next.expiresAt) / 1000) : null,
                  )
                })
              }}
            >
              Durumu yenile
            </button>
          ) : null}
        </article>
      ) : null}

      {!mapBroken ? (
        <SpotMap
          centerLat={center.lat}
          centerLng={center.lng}
          spots={spots}
          selectedId={selectedId}
          onBoundsChange={(next) => {
            setBounds(next)
            scheduleSearch(0)
          }}
          onSelect={setSelectedId}
          onMapError={() => setMapBroken(true)}
        />
      ) : (
        <p className="text-sm text-muted">Harita yüklenemedi; liste görünümü.</p>
      )}

      <div className="flex flex-col gap-2" role="list">
        {spots.length === 0 && status.kind !== 'loading' ? <EmptyState title={ASYNC.emptySpots} /> : null}
        {spots.map((spot) => (
          <button
            key={spot.id}
            className={`min-h-11 rounded-2xl border px-3 py-2 text-left ${
              spot.id === selectedId ? 'border-accent bg-surface shadow-sm' : 'border-muted/25 bg-surface'
            }`}
            type="button"
            role="listitem"
            onClick={() => setSelectedId(spot.id)}
          >
            <span className="font-medium">{VEHICLE_CLASS_LABELS[spot.vehicleClass]}</span>
            <span className="text-muted">
              {' '}
              · Kalan {Math.ceil(spot.remainingMinutes)} dk · Dolma {FILL_ETA_LABELS[spot.fillEtaMinutes]}
            </span>
            <span className="block text-sm text-muted">
              {LENGTH_BAND_LABELS[spot.lengthBand]} · {formatDistance(spot.distanceM)}
            </span>
          </button>
        ))}
      </div>

      {total > spots.length ? (
        <button
          className={secondaryButtonClass}
          type="button"
          disabled={status.kind === 'loading'}
          onClick={() => void runSearch(spots.length)}
        >
          Daha fazla ({spots.length}/{total})
        </button>
      ) : null}

      {selected ? (
        <article
          className={`${cardClass} fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-h-[50dvh] max-w-lg flex-col gap-3 overflow-y-auto shadow-lg`}
        >
          {selected.photoUrl ? (
            <img
              className="max-h-36 w-full rounded-2xl object-cover"
              src={selected.photoUrl}
              alt="Park yeri fotoğrafı"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="flex h-28 items-center justify-center rounded-2xl bg-canvas text-sm text-muted">
              Fotoğraf yok
            </div>
          )}
          <DurationLabel
            remainingMinutes={selected.remainingMinutes}
            fillEtaMinutes={selected.fillEtaMinutes}
            fillEtaLabel={FILL_ETA_LABELS[selected.fillEtaMinutes]}
          />
          <p className="text-sm text-muted">
            Uzunluk: {LENGTH_BAND_LABELS[selected.lengthBand]} · Mesafe: {formatDistance(selected.distanceM)}
          </p>
          <p className="text-xs text-muted">
            İlan yaşı: {formatAgeMinutes(selected.createdAt, serverNowMs)} · Son güncelleme:{' '}
            {formatAgeMinutes(selected.updatedAt, serverNowMs)}
          </p>
          <div className="flex flex-col gap-2">
            {session.user.id === selected.ownerId ? (
              <button className={dangerButtonClass} type="button" onClick={() => void onCancel(selected)}>
                İlanı iptal et
              </button>
            ) : trip ? null : (
              <>
                <button className={buttonClass} type="button" onClick={() => void onStartTrip(selected)}>
                  Yola çık
                </button>
                <button className={secondaryButtonClass} type="button" onClick={() => void onReport(selected)}>
                  Yanlış / boş değil
                </button>
              </>
            )}
            <button className={secondaryButtonClass} type="button" onClick={() => setSelectedId(null)}>
              Kartı kapat
            </button>
          </div>
        </article>
      ) : null}
    </Screen>
  )
}