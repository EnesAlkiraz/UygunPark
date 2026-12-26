import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DurationLabel } from '@/components/DurationLabel'
import { FormNotice } from '@/components/FormNotice'
import { PermissionCallout } from '@/components/PermissionCallout'
import { ParkVerifyDialog } from '@/features/spots/ParkVerifyDialog'
import { ReportDialog } from '@/components/ReportDialog'
import { ErrorPanel, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import {
  buttonClass,
  cardClass,
  dangerButtonClass,
  fieldClass,
  Screen,
  secondaryButtonClass,
} from '@/components/Screen'
import { formatTokenBalance, PERMISSIONS, TRIP } from '@/lib/i18n/tr'
import { useOnline } from '@/hooks/useOnline'
import { useTokenBalance } from '@/hooks/useTokenBalance'
import {
  DB_VEHICLE_CLASSES,
  DEFAULT_PIN,
  FILL_ETA_LABELS,
  LENGTH_BAND_LABELS,
  VEHICLE_CLASS_LABELS,
} from '@/features/spots/constants'
import { locationUserMessage, readLastKnownFix, requestUiFix } from '@/features/spots/location'
import { SpotMap } from '@/features/spots/SpotMap'
import {
  boundsAround,
  DEFAULT_RADIUS_M,
  formatAgeMinutes,
  formatDistance,
  formatLockRemaining,
  POLL_MS,
  SEARCH_LIMIT,
  type RankedSpot,
} from '@/features/spots/searchLogic'
import { demoArrivalBypassAllowed } from '@/features/spots/arrivalRules'
import { directionsUrl, MAP_APP_LABELS, MAP_APP_OPTIONS, readMapApp, saveMapApp, type MapApp } from '@/features/spots/mapNavigation'
import {
  cancelReservation,
  confirmArrival,
  DAILY_CAP_NOTICE,
  fetchActiveReservation,
  lockRemainingMs,
  markSpotGone,
  startDeparture,
  type ActiveReservation,
  type ParkSpotTarget,
} from '@/features/spots/reservationService'
import { cancelSpot, reportInvalidSpot } from '@/features/spots/spotService'
import {
  readLastSharedVehicleClass,
  prepareDemoSearchAround,
  searchSpots,
  SPOTS_CHANGED_EVENT,
} from '@/features/spots/searchService'
import { subscribeParkingSpotChanges } from '@/features/spots/spotRealtime'
import { toDbVehicle } from '@/features/profile/vehicle'
import { useAuth } from '@/hooks/useAuth'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { toUserMessage } from '@/lib/userMessage'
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
  const profileVehicle: DbVehicleClass = profile?.vehicleClass
    ? toDbVehicle(profile.vehicleClass).vehicle_class
    : 'car'
  const [vehicleOverride, setVehicleOverride] = useState<DbVehicleClass | null>(
    () => readLastSharedVehicleClass(),
  )
  const vehicleClass = vehicleOverride ?? profileVehicle
  const initialFix = readLastKnownFix()
  const initialCenter = initialFix ? { lat: initialFix.lat, lng: initialFix.lng } : DEFAULT_PIN
  const [center, setCenter] = useState(initialCenter)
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
  const [userFix, setUserFix] = useState<{ lat: number; lng: number } | null>(
    initialFix ? { lat: initialFix.lat, lng: initialFix.lng } : null,
  )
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
  const autoLocated = useRef(false)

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
            bounds: boundsAround(center.lat, center.lng, DEFAULT_RADIUS_M),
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
        setStatus(errorStatus(toUserMessage(error)))
      }
    },
    [center.lat, center.lng, vehicleClass],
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
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      void runSearch(0)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(SPOTS_CHANGED_EVENT, refresh)
    const unsubscribe = subscribeParkingSpotChanges(refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(SPOTS_CHANGED_EVENT, refresh)
      unsubscribe()
    }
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
      setLocateNonce((value) => value + 1)
      prepareDemoSearchAround(fix.lat, fix.lng)
      setLocNote(
        fix.source === 'lastKnown'
          ? 'Canlı konum alınamadı; son bilinen konum kullanıldı.'
          : 'Konumun güncellendi. Mavi nokta senin yerini gösterir.',
      )
      scheduleSearch(0)
    } catch (error) {
      const last = readLastKnownFix()
      if (last) {
        setUserFix({ lat: last.lat, lng: last.lng })
        setCenter({ lat: last.lat, lng: last.lng })
        setLocateNonce((value) => value + 1)
        prepareDemoSearchAround(last.lat, last.lng)
        setLocNote('Canlı konum alınamadı; son bilinen konum kullanıldı.')
        scheduleSearch(0)
      } else {
        setLocDenied(true)
        setLocNote(locationUserMessage(error))
      }
    } finally {
      setLocating(false)
    }
  }, [scheduleSearch])

  useEffect(() => {
    if (autoLocated.current) return
    autoLocated.current = true
    void applyMyLocation()
  }, [applyMyLocation])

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
        setStatus(errorStatus(toUserMessage(error)))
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
        setStatus(successStatus('Bildirimin alındı. Teşekkürler.'))
      } catch (error) {
        setStatus(errorStatus(toUserMessage(error)))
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
        setStatus(errorStatus(toUserMessage(error)))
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
      setStatus(errorStatus(toUserMessage(error)))
    }
  }, [scheduleSearch, session, trip])

  const onConfirmArrival = useCallback(
    async (bypass = false) => {
      if (!session || !trip) return
      setStatus(loadingStatus)
      try {
        const result = await confirmArrival(session.user.id, trip, bypass ? { bypass: true } : undefined)
        setTrip(null)
        setTripSecondsLeft(null)
        scheduleSearch(0)
        setStatus(
          successStatus(result.tokensAwarded > 0 ? '+1 jeton kazandın' : DAILY_CAP_NOTICE),
        )
      } catch (error) {
        setStatus(errorStatus(toUserMessage(error)))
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
      setStatus(errorStatus(toUserMessage(error)))
    }
  }, [scheduleSearch, session, trip])

  if (!session) return null

  const tripExpired = Boolean(trip && tripSecondsLeft !== null && tripSecondsLeft <= 0)

  return (
    <Screen flush>
      <div className="flex flex-col gap-3 overflow-x-hidden overflow-y-auto pb-24">
        <div className="z-[500] shrink-0 space-y-2 bg-canvas px-4 pt-2 pb-1">
          {!online ? <OfflineBar /> : null}
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-lg font-bold text-accent-dark">UygunPark</span>
            <div className="ml-auto flex items-center gap-2">
              <span className="rounded-full bg-cta px-2.5 py-1 text-xs font-semibold text-white">
                {balanceLoading ? '…' : formatTokenBalance(balance)}
              </span>
              <Link
                to="/profil"
                className="flex size-11 items-center justify-center rounded-full bg-mint text-xs font-bold text-accent-dark ring-2 ring-accent/25 active:scale-95"
                aria-label="Profil"
              >
                {profileInitials(profile?.displayName, session.user.email)}
              </Link>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/95 p-1 shadow-sm backdrop-blur">
            <select
              className="min-h-11 min-w-0 flex-1 appearance-none rounded-full bg-transparent px-3 text-sm font-semibold text-ink"
              value={vehicleClass}
              aria-label="Araç sınıfı filtresi"
              onChange={(event) => {
                setVehicleOverride(event.target.value as DbVehicleClass)
                sessionStorage.removeItem('uygunpark.lastSharedVehicleClass')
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
            <button
              type="button"
              className="min-h-11 shrink-0 rounded-full bg-mint px-3.5 text-sm font-semibold text-accent-dark active:scale-95 disabled:opacity-60"
              disabled={locating}
              onClick={() => void applyMyLocation()}
            >
              {locating ? 'Alınıyor' : 'Konumum'}
            </button>
          </div>
          {locNote ? (
            <p className="truncate px-1 text-[12px] leading-relaxed text-muted" role="status">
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
                : formatLockRemaining(tripSecondsLeft * 1000)}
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
            spots={spots}
            selectedId={selectedId}
            userLat={userFix?.lat ?? null}
            userLng={userFix?.lng ?? null}
            locateNonce={locateNonce}
            onBoundsChange={() => undefined}
            onSelect={setSelectedId}
            onMapError={() => setMapBroken(true)}
            emptyOverlay={
              spots.length === 0 && status.kind !== 'loading' ? (
                <div className="pointer-events-auto rounded-2xl border border-slate-200/80 bg-white/95 px-3 py-2.5 text-center shadow-md backdrop-blur">
                  <p className="text-[13px] leading-snug font-medium text-ink">
                    Bu konumda, seçili araç sınıfına uygun açık ilan yok.
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted">
                    Filtreyi değiştir veya Konumum ile 10 km içini yenile.
                  </p>
                </div>
              ) : null
            }
          />
        ) : (
          <p className="px-4 text-sm text-muted">Harita yüklenemedi; liste görünümü.</p>
        )}
        {mapBroken && spots.length === 0 && status.kind !== 'loading' ? (
          <p className="mx-4 rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 text-center text-[13px] text-muted">
            Bu konumda, seçili araç sınıfına uygun açık ilan yok. Filtreyi değiştir veya Konumum ile 10 km içini yenile.
          </p>
        ) : null}

        {selected ? (
          <article className={`${cardClass} mx-4 flex flex-col space-y-3`}>
            <div className="relative flex min-h-11 items-center justify-end">
              <button
                className="flex size-11 items-center justify-center rounded-full text-ink active:bg-canvas"
                type="button"
                aria-label="Kartı kapat"
                onClick={() => setSelectedId(null)}
              >
                <svg className="size-5" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            {selected.photoUrl ? (
              <img
                className="h-[8.25rem] w-full rounded-2xl object-cover"
                src={selected.photoUrl}
                alt="Park yeri fotoğrafı"
                loading="lazy"
                decoding="async"
              />
            ) : (
              <div className="flex h-[8.25rem] items-center justify-center rounded-2xl bg-canvas text-sm text-muted">
                Fotoğraf yok
              </div>
            )}
            <div className="flex flex-col space-y-3">
              <p className="text-base font-semibold leading-snug text-ink">
                {VEHICLE_CLASS_LABELS[selected.vehicleClass]}
              </p>
              <DurationLabel
                remainingMinutes={selected.remainingMinutes}
                fillEtaMinutes={selected.fillEtaMinutes}
                fillEtaLabel={FILL_ETA_LABELS[selected.fillEtaMinutes]}
                distanceLabel={formatDistance(selected.distanceM)}
              />
              <p className="text-sm leading-relaxed text-muted">
                Uzunluk: {LENGTH_BAND_LABELS[selected.lengthBand]}
              </p>
            </div>
            <div className="flex flex-col space-y-3">
              {session.user.id === selected.ownerId ? (
                <>
                  <p className="text-sm leading-relaxed text-muted">Kendi ilanına park edemezsin.</p>
                  <button className={dangerButtonClass} type="button" onClick={() => void onCancel(selected)}>
                    İlanı iptal et
                  </button>
                </>
              ) : trip ? (
                <button className={buttonClass} type="button" onClick={() => setParkSpot(selected)}>
                  Park ettim
                </button>
              ) : (
                <button className={buttonClass} type="button" onClick={() => void onStartTrip(selected)}>
                  Yola çık
                </button>
              )}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <a
                  className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-accent-dark underline"
                  href={directionsUrl('google', selected.lat, selected.lng)}
                  rel="noreferrer"
                  target="_blank"
                >
                  Konuma git
                </a>
                <Link
                  className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-accent-dark underline"
                  to={`/ilan/${selected.id}`}
                >
                  İlan detayı
                </Link>
                {session.user.id === selected.ownerId || trip ? null : (
                  <button
                    className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-ink underline"
                    type="button"
                    onClick={() => setParkSpot(selected)}
                  >
                    Park ettim
                  </button>
                )}
                {session.user.id === selected.ownerId ? null : (
                  <button
                    className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-ink underline"
                    type="button"
                    onClick={() => setReportOpen(true)}
                  >
                    Bildir
                  </button>
                )}
              </div>
              <p className="text-xs leading-relaxed text-muted">
                İlan yaşı: {formatAgeMinutes(selected.createdAt, serverNowMs)} · Son güncelleme:{' '}
                {formatAgeMinutes(selected.updatedAt, serverNowMs)}
              </p>
            </div>
          </article>
        ) : null}

        <div className="flex flex-col gap-2 px-4" role="list">
          {spots.map((spot) => (
            <button
              key={spot.id}
              className={`min-h-11 rounded-2xl border px-3 py-2 text-left shadow-sm ${
                spot.id === selectedId ? 'border-accent-dark bg-mint' : 'border-slate-200/80 bg-surface'
              }`}
              type="button"
              role="listitem"
              onClick={() => setSelectedId(spot.id)}
            >
              <span className="font-medium text-ink">{VEHICLE_CLASS_LABELS[spot.vehicleClass]}</span>
              <span className="mt-1 block">
                <DurationLabel
                  remainingMinutes={spot.remainingMinutes}
                  fillEtaMinutes={spot.fillEtaMinutes}
                  fillEtaLabel={FILL_ETA_LABELS[spot.fillEtaMinutes]}
                  distanceLabel={formatDistance(spot.distanceM)}
                />
              </span>
              <span className="mt-1 block text-sm text-muted">{LENGTH_BAND_LABELS[spot.lengthBand]}</span>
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
              setParkNotice(
                tokensAwarded > 0 ? `+${tokensAwarded} jeton kazandın` : DAILY_CAP_NOTICE,
              )
            }}
          />
        ) : null}
      </div>
    </Screen>
  )
}