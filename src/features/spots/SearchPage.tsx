import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PermissionCallout } from '@/components/PermissionCallout'
import { EmptyState, ErrorPanel, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import {
  badgeClass,
  buttonClass,
  cardClass,
  dangerButtonClass,
  fieldClass,
  Screen,
  secondaryButtonClass,
} from '@/components/Screen'
import { ASYNC, formatTokenBalance, PERMISSIONS, TRIP } from '@/lib/i18n/tr'
import { useOnline } from '@/hooks/useOnline'
import { useTokenBalance } from '@/hooks/useTokenBalance'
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

function profileInitials(name: string | null | undefined, email: string): string {
  const base = name?.trim() || email.split('@')[0] || '?'
  const parts = base.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return base.slice(0, 2).toUpperCase()
}

export function SearchPage() {
  const { session, profile } = useAuth()
  const { balance, loading: balanceLoading } = useTokenBalance(session?.user.id)
  const [searchQuery, setSearchQuery] = useState('')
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

  const filteredSpots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return spots
    return spots.filter((spot) => {
      const hay = `${VEHICLE_CLASS_LABELS[spot.vehicleClass]} ${LENGTH_BAND_LABELS[spot.lengthBand]}`.toLowerCase()
      return hay.includes(q)
    })
  }, [searchQuery, spots])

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
  const displayNowMs = serverNowMs > 0 ? serverNowMs : 0

  const showBottomSheet =
    !mapBroken &&
    !trip &&
    ((filteredSpots.length === 0 && status.kind !== 'loading') || Boolean(selected))

  return (
    <Screen flush>
      <div className="relative flex min-h-[calc(100dvh-3.75rem-env(safe-area-inset-bottom))] flex-col">
        <div className="z-[500] shrink-0 space-y-2 border-b border-slate-200/80 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
          {!online ? <OfflineBar /> : null}
          <div className="flex items-center gap-2">
            <span className="shrink-0 bg-gradient-to-r from-accent to-accent-dark bg-clip-text text-lg font-bold text-transparent">
              UygunPark
            </span>
            <div className="ml-auto flex items-center gap-2">
              <span className="rounded-full bg-gradient-to-r from-accent to-accent-dark px-2.5 py-1 text-xs font-semibold text-white shadow-md">
                {balanceLoading ? '…' : formatTokenBalance(balance)}
              </span>
              <Link
                to="/profil"
                className="flex size-9 items-center justify-center rounded-full bg-mint text-xs font-bold text-accent-dark ring-2 ring-accent/25 active:scale-95"
                aria-label="Profil"
              >
                {profileInitials(profile?.displayName, session.user.email)}
              </Link>
            </div>
          </div>
          <div className="flex shadow-md">
            <input
              className="min-h-11 flex-1 rounded-l-2xl border border-slate-200 border-r-0 bg-surface px-3 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              type="search"
              placeholder="Park yeri ara…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Park yeri ara"
            />
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-r-2xl border border-slate-200 bg-mint px-3 text-xs font-semibold text-accent-dark active:scale-95"
              onClick={() => void applyMyLocation()}
            >
              Konumum
            </button>
          </div>
          <select
            className="min-h-9 w-full rounded-full border border-slate-200 bg-surface px-3 text-xs font-medium text-ink"
            value={vehicleClass}
            aria-label="Araç sınıfı filtresi"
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
          {locNote ? (
            <p className="text-[11px] text-muted" role="status">
              {locNote}
            </p>
          ) : null}
          {locDenied ? (
            <PermissionCallout
              title="Konum izni"
              body={PERMISSIONS.locationWhy}
              denied={PERMISSIONS.locationDenied}
            />
          ) : null}
        </div>

        {status.kind === 'loading' && spots.length === 0 ? (
          <div className="px-4 py-3">
            <SkeletonBlock lines={4} />
          </div>
        ) : null}
        {status.kind === 'error' ? (
          <div className="px-4 py-3">
            <ErrorPanel message={status.message} />
          </div>
        ) : null}

        <div className="relative min-h-0 flex-1">
        {trip ? (
        <article className={`${cardClass} absolute inset-x-4 top-2 z-[510] flex max-h-[55dvh] flex-col gap-2 overflow-y-auto border-accent/30`}>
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
              Varışı hızlı onayla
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
            className={`min-h-0 flex-1 ${
              selected && !trip
                ? '[&_.leaflet-bottom.leaflet-right]:bottom-[min(46dvh,20rem)]'
                : showBottomSheet
                  ? '[&_.leaflet-bottom.leaflet-right]:bottom-24'
                  : ''
            }`}
            centerLat={center.lat}
            centerLng={center.lng}
            spots={filteredSpots}
            selectedId={selectedId}
            serverNowMs={displayNowMs}
            onBoundsChange={(next) => {
              setBounds(next)
              scheduleSearch(0)
            }}
            onSelect={setSelectedId}
            onMapError={() => setMapBroken(true)}
          />
        ) : (
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 pb-24 pt-3" role="list">
            <p className="text-sm text-muted">Harita yüklenemedi; liste görünümü.</p>
            {spots.length === 0 && status.kind !== 'loading' ? <EmptyState title={ASYNC.emptySpots} /> : null}
            {filteredSpots.map((spot) => (
              <button
                key={spot.id}
                className={`min-h-11 rounded-2xl border px-3 py-2 text-left shadow-sm ${
                  spot.id === selectedId ? 'border-accent bg-surface' : 'border-slate-200 bg-surface'
                }`}
                type="button"
                role="listitem"
                onClick={() => setSelectedId(spot.id)}
              >
                <span className="font-medium">{VEHICLE_CLASS_LABELS[spot.vehicleClass]}</span>
                <span className="text-muted">
                  {' '}
                  · {formatDistance(spot.distanceM)} · {FILL_ETA_LABELS[spot.fillEtaMinutes]}
                </span>
              </button>
            ))}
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
          </div>
        )}

        {showBottomSheet ? (
          <div className="absolute inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-[520] max-h-[46dvh] overflow-y-auto rounded-t-2xl bg-white px-4 pb-3 pt-3 shadow-lg">
            {filteredSpots.length === 0 && status.kind !== 'loading' ? (
              <p className="py-2 text-center text-sm text-muted">{ASYNC.emptySpots}</p>
            ) : null}
            {selected ? (
              <article className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-ink">
                      {LENGTH_BAND_LABELS[selected.lengthBand]} · {formatDistance(selected.distanceM)}
                    </h2>
                    <p className="text-sm text-muted">
                      Ayrılan: {VEHICLE_CLASS_LABELS[selected.vehicleClass]}
                    </p>
                  </div>
                  <span className={badgeClass}>
                    {displayNowMs > 0
                      ? `${formatAgeMinutes(selected.createdAt, displayNowMs)} paylaşıldı`
                      : 'Yeni paylaşım'}
                  </span>
                </div>
                {selected.photoUrl ? (
                  <img
                    className="max-h-28 w-full rounded-xl object-cover"
                    src={selected.photoUrl}
                    alt="Park yeri fotoğrafı"
                    loading="lazy"
                    decoding="async"
                  />
                ) : null}
                <p className="text-xs text-muted">
                  Kalan süre: {Math.ceil(selected.remainingMinutes)} dk · Dolma:{' '}
                  {FILL_ETA_LABELS[selected.fillEtaMinutes]}
                </p>
                <div className="flex gap-2">
                  {session.user.id === selected.ownerId ? (
                    <button
                      className={`${dangerButtonClass} flex-1`}
                      type="button"
                      onClick={() => void onCancel(selected)}
                    >
                      İlanı iptal et
                    </button>
                  ) : (
                    <>
                      <button
                        className={`${buttonClass} flex-1`}
                        type="button"
                        onClick={() => void onStartTrip(selected)}
                      >
                        Yola çık
                      </button>
                      <button
                        className={`${secondaryButtonClass} shrink-0 px-4`}
                        type="button"
                        aria-label="Yanlış veya dolu bildir"
                        onClick={() => void onReport(selected)}
                      >
                        Bildir
                      </button>
                    </>
                  )}
                  <button
                    className={`${secondaryButtonClass} shrink-0 px-3`}
                    type="button"
                    aria-label="Kartı kapat"
                    onClick={() => setSelectedId(null)}
                  >
                    ✕
                  </button>
                </div>
              </article>
            ) : null}
          </div>
        ) : null}
        </div>
      </div>
    </Screen>
  )
}