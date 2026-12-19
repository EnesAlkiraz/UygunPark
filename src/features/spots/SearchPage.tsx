import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DurationLabel } from '@/components/DurationLabel'
import { FormNotice } from '@/components/FormNotice'
import { PermissionCallout } from '@/components/PermissionCallout'
import { ParkVerifyDialog } from '@/features/spots/ParkVerifyDialog'
import { ReportDialog } from '@/components/ReportDialog'
import { EmptyState, ErrorPanel, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import {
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
import { formatCoord, locationUserMessage, requestUiFix } from '@/features/spots/location'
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
  type ParkSpotTarget,
} from '@/features/spots/reservationService'
import { cancelSpot, reportInvalidSpot } from '@/features/spots/spotService'
import { prepareDemoSearchAround, searchSpots } from '@/features/spots/searchService'
import { toDbVehicle } from '@/features/profile/vehicle'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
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
  const [locating, setLocating] = useState(false)
  const [userFix, setUserFix] = useState<{ lat: number; lng: number } | null>(null)
  const [locateNonce, setLocateNonce] = useState(0)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportBusy, setReportBusy] = useState(false)
  const [trip, setTrip] = useState<ActiveReservation | null>(null)
  const [mapApp, setMapApp] = useState<MapApp>(() => readMapApp())
  const [tripSecondsLeft, setTripSecondsLeft] = useState<number | null>(null)
  const [parkSpot, setParkSpot] = useState<ParkSpotTarget | null>(null)
  const [parkNotice, setParkNotice] = useState('')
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
    setLocating(true)
    setLocNote('Konum alınıyor…')
    try {
      const fix = await requestUiFix()
      setUserFix({ lat: fix.lat, lng: fix.lng })
      setCenter({ lat: fix.lat, lng: fix.lng })
      setBounds({
        south: fix.lat - 0.02,
        west: fix.lng - 0.02,
        north: fix.lat + 0.02,
        east: fix.lng + 0.02,
      })
      setLocateNonce((value) => value + 1)
      prepareDemoSearchAround(fix.lat, fix.lng)
      setLocNote(
        fix.source === 'lastKnown'
          ? `Canlı konum alınamadı; son bilinen konum kullanıldı (${formatCoord(fix.lat, fix.lng)}).`
          : `Konum bulundu (${formatCoord(fix.lat, fix.lng)}). Mavi nokta sizin yerinizi gösterir.`,
      )
      scheduleSearch(0)
    } catch (error) {
      setLocDenied(true)
      setLocNote(locationUserMessage(error))
    } finally {
      setLocating(false)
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
    async (spot: RankedSpot, extra?: { reason?: string; note?: string }) => {
      if (!session) return
      setReportBusy(true)
      setStatus(loadingStatus)
      try {
        await reportInvalidSpot(session.user.id, spot.id, extra)
        setReportOpen(false)
        scheduleSearch(0)
        setStatus(successStatus('Bildiriminiz alındı. Teşekkürler.'))
      } catch (error) {
        setStatus(errorStatus(error instanceof Error ? error.message : 'Bildirilemedi.'))
        throw error
      } finally {
        setReportBusy(false)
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
        setStatus(successStatus('+1 jeton kazandınız'))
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
    <Screen flush>
      <div className="flex flex-col gap-3 pb-4">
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
              className="min-h-11 shrink-0 rounded-r-2xl border border-slate-200 bg-mint px-3 text-xs font-semibold text-accent-dark active:scale-95 disabled:opacity-60"
              disabled={locating}
              onClick={() => void applyMyLocation()}
            >
              {locating ? 'Alınıyor…' : 'Konumum'}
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
        {parkNotice ? (
          <div className="px-4">
            <FormNotice status={successStatus(parkNotice)} />
          </div>
        ) : null}
        {status.kind === 'success' ? (
          <div className="px-4">
            <FormNotice status={status} />
          </div>
        ) : null}

        {trip ? (
        <article className={`${cardClass} mx-4 flex flex-col gap-2 border-accent/35`}>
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
            onClick={() =>
              setParkSpot({
                id: trip.spotId,
                lat: trip.lat,
                lng: trip.lng,
                ownerId: '',
              })
            }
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
            centerLat={center.lat}
            centerLng={center.lng}
            spots={filteredSpots}
            selectedId={selectedId}
            userLat={userFix?.lat ?? null}
            userLng={userFix?.lng ?? null}
            locateNonce={locateNonce}
            onBoundsChange={(next) => {
              setBounds(next)
              scheduleSearch(0)
            }}
            onSelect={setSelectedId}
            onMapError={() => setMapBroken(true)}
          />
        ) : (
          <p className="px-4 text-sm text-muted">Harita yüklenemedi; liste görünümü.</p>
        )}

        <div className="flex flex-col gap-2 px-4" role="list">
          {filteredSpots.length === 0 && status.kind !== 'loading' ? (
            <EmptyState title={ASYNC.emptySpots} />
          ) : null}
          {filteredSpots.map((spot) => (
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
            className={`${secondaryButtonClass} mx-4`}
            type="button"
            disabled={status.kind === 'loading'}
            onClick={() => void runSearch(spots.length)}
          >
            Daha fazla ({spots.length}/{total})
          </button>
        ) : null}

        {selected ? (
          <article
            className={`${cardClass} fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-h-[min(58dvh,28rem)] max-w-lg flex-col gap-3 overflow-y-auto shadow-lg`}
          >
            {selected.photoUrl ? (
              <img
                className="max-h-24 w-full rounded-2xl object-cover"
                src={selected.photoUrl}
                alt="Park yeri fotoğrafı"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="flex h-20 items-center justify-center rounded-2xl bg-canvas text-sm text-muted">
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
            <p className="pt-2 text-xs text-muted">
              İlan yaşı: {formatAgeMinutes(selected.createdAt, serverNowMs)} · Son güncelleme:{' '}
              {formatAgeMinutes(selected.updatedAt, serverNowMs)}
            </p>
            <p className="text-xs text-muted">Konum: {formatCoord(selected.lat, selected.lng)}</p>
            <div className="flex flex-col gap-2">
              <a
                className={`${buttonClass} text-center`}
                href={directionsUrl('google', selected.lat, selected.lng)}
                rel="noreferrer"
                target="_blank"
              >
                Konuma git
              </a>
              <Link className={`${secondaryButtonClass} text-center`} to={`/ilan/${selected.id}`}>
                İlan detayı
              </Link>
              {session.user.id === selected.ownerId ? (
                <>
                  <p className="text-xs text-muted">Kendi ilanınıza park edemezsiniz.</p>
                  <button className={dangerButtonClass} type="button" onClick={() => void onCancel(selected)}>
                    İlanı iptal et
                  </button>
                </>
              ) : (
                <>
                  <button className={buttonClass} type="button" onClick={() => setParkSpot(selected)}>
                    Park ettim
                  </button>
                  {trip ? null : (
                    <button className={secondaryButtonClass} type="button" onClick={() => void onStartTrip(selected)}>
                      Yola çık
                    </button>
                  )}
                  <button className={secondaryButtonClass} type="button" onClick={() => setReportOpen(true)}>
                    Bildir
                  </button>
                </>
              )}
              <button className={secondaryButtonClass} type="button" onClick={() => setSelectedId(null)}>
                Kartı kapat
              </button>
            </div>
          </article>
        ) : null}
        {selected && reportOpen ? (
          <ReportDialog
            busy={reportBusy}
            onClose={() => setReportOpen(false)}
            onSubmit={async ({ reason, note }) => {
              await onReport(selected, { reason, note })
            }}
          />
        ) : null}
        {parkSpot ? (
          <ParkVerifyDialog
            userId={session.user.id}
            spot={parkSpot}
            onClose={() => setParkSpot(null)}
            onSuccess={(tokensAwarded) => {
              setParkSpot(null)
              setSelectedId(null)
              setTrip(null)
              setTripSecondsLeft(null)
              scheduleSearch(0)
              setParkNotice(`+${tokensAwarded} jeton kazandınız`)
            }}
          />
        ) : null}
      </div>
    </Screen>
  )
}