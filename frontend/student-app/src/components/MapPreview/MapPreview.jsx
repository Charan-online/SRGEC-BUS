import { lazy, Suspense } from 'react'
import { useBus } from '../../hooks/useBus'
const LiveMap = lazy(() => import('../LiveMap/LiveMap'))
export default function MapPreview() {
  const { bus } = useBus()
  if (!bus?.location) return null
  return (
    <Suspense fallback={<p>Loading map…</p>}>
      <LiveMap key={bus.id} />
    </Suspense>
  )
}
