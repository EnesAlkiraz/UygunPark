import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { DurationLabel } from '@/components/DurationLabel'
import { ReportDialog } from '@/components/ReportDialog'
import { EmptyState, ErrorPanel, OfflineBar, SkeletonBlock } from '@/components/ui/AsyncPanels'
import {
  buttonClass,
  cardClass,
  dangerButtonClass,
  Screen,
  secondaryButtonClass,
} from '@/components/Screen'
import { useAuth } from '@/hooks/useAuth'
import { useOnline } from '@/hooks/useOnline'
import {
  FILL_ETA_LABELS,
  LENGTH_BAND_LABELS,
  VEHICLE_CLASS_LABELS,
} from '@/features/spots/constants'
import { formatCoord } from '@/features/spots/location'
import { directionsUrl, readMapApp } from '@/features/spots/mapNavigation'
import { remainingFillMinutes, type RawSpotRow } from '@/features/spots/searchLogic'
import { fetchSpotDetail } from '@/features/spots/searchService'
import { cancelSpot, reportInvalidSpot } from '@/features/spots/spotService'
import { startDeparture } from '@/features/spots/reservationService'
import { errorStatus, idleStatus, loadingStatus, successStatus, type FormStatus } from '@/lib/formStatus'
import { FormNotice } from '@/components/FormNotice'

export function SpotDetailPage() {
  const { spotId = '' } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const online = useOnline()
  const [spot, setSpot] = useState<RawSpotRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [nowMs, setNowMs] = useState(0)
  const [status, setStatus] = useState<FormStatus>(idleStatus)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportBusy, setReportBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    void fetchSpotDetail(spotId)
      .then((row) => {
        if (!cancelled) {
          setSpot(row)
          setNowMs(Date.now())
        }
      })
      .catch(() => {
        if (!cancelled) setStatus(errorStatus('İlan yüklenemedi.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [spotId])

  if (!session) return null

  const remaining = spot
    ? remainingFillMinutes(spot.fillEtaMinutes, spot.createdAt, nowMs || 0)
    : 0
  const mapsHref = spot ? directionsUrl(readMapApp(), spot.lat, spot.lng) : '#'
  const googleHref = spot ? directionsUrl('google', spot.lat, spot.lng) : '#'

  async function onStart(): Promise<void> {
    if (!session || !spot) return
    setStatus(loadingStatus)
    try {
      await startDeparture(session.user.id, { id: spot.id, lat: spot.lat, lng: spot.lng })
      setStatus(successStatus('Yola çıkıldı. Haritadan varışı onaylayın.'))
      navigate('/harita')
    } catch (error) {
      setStatus(errorStatus(error instanceof Error ? error.message : 'Yola çıkılamadı.'))
    }
  }

  async function onCancel(): Promise<void> {
    if (!session || !spot) return
    setStatus(loadingStatus)
    try {
      await cancelSpot(session.user.id, spot.id, spot.photoPath)
      setStatus(successStatus('İlan iptal edildi.'))
      navigate('/harita')
    } catch (error) {
      setStatus(errorStatus(error instanceof Error ? error.message : 'İptal edilemedi.'))
    }
  }

  return (
    <Screen title="İlan detayı">
      {!online ? <OfflineBar /> : null}
      <Link className="text-sm font-medium text-accent-dark underline" to="/harita">
        Haritaya dön
      </Link>
      {loading ? <SkeletonBlock lines={5} /> : null}
      {!loading && !spot ? <EmptyState title="İlan bulunamadı veya kapanmış." /> : null}
      {status.kind === 'error' && !spot ? <ErrorPanel message={status.message} /> : null}
      {spot ? (
        <article className={`${cardClass} flex flex-col gap-3`}>
          {spot.photoUrl && !spot.photoUrl.startsWith('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD') ? (
            <img
              className="max-h-52 w-full rounded-2xl object-cover"
              src={spot.photoUrl}
              alt="Park yeri fotoğrafı"
            />
          ) : (
            <div className="flex h-32 items-center justify-center rounded-2xl bg-canvas text-sm text-muted">
              Demo ilan fotoğrafı
            </div>
          )}
          <p className="text-lg font-semibold text-ink">{VEHICLE_CLASS_LABELS[spot.vehicleClass]}</p>
          <DurationLabel
            remainingMinutes={remaining}
            fillEtaMinutes={spot.fillEtaMinutes}
            fillEtaLabel={FILL_ETA_LABELS[spot.fillEtaMinutes]}
          />
          <p className="text-sm text-muted">Uzunluk: {LENGTH_BAND_LABELS[spot.lengthBand]}</p>
          <p className="text-sm text-muted">Konum: {formatCoord(spot.lat, spot.lng)}</p>
          <FormNotice status={status} />
          <a
            className={`${buttonClass} text-center`}
            href={googleHref}
            rel="noreferrer"
            target="_blank"
          >
            Konuma git
          </a>
          <a
            className={`${secondaryButtonClass} text-center`}
            href={mapsHref}
            rel="noreferrer"
            target="_blank"
          >
            Seçili harita uygulamasında aç
          </a>
          {session.user.id === spot.ownerId ? (
            <button className={dangerButtonClass} type="button" onClick={() => void onCancel()}>
              İlanı iptal et
            </button>
          ) : (
            <>
              <button className={buttonClass} type="button" onClick={() => void onStart()}>
                Yola çık
              </button>
              <button className={secondaryButtonClass} type="button" onClick={() => setReportOpen(true)}>
                Bildir
              </button>
            </>
          )}
        </article>
      ) : null}
      {reportOpen ? (
        <ReportDialog
          busy={reportBusy}
          onClose={() => setReportOpen(false)}
          onSubmit={async ({ reason, note }) => {
            if (!session || !spot) return
            setReportBusy(true)
            try {
              await reportInvalidSpot(session.user.id, spot.id, { reason, note })
              setReportOpen(false)
              setStatus(successStatus('Bildiriminiz alındı. Teşekkürler.'))
            } finally {
              setReportBusy(false)
            }
          }}
        />
      ) : null}
    </Screen>
  )
}
