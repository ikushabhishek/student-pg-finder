import { useEffect, useState } from 'react'
import { Bookmark, MapPin, Navigation, Trash2, Building2, Clock } from 'lucide-react'
import ConfirmModal from './ConfirmModal'
import { formatPostedTime } from '../utils/timeAgo'
import { getListingDistance } from '../utils/distance'

export default function SavedShortlist({
  savedListings,
  onToggleSave,
  onSelectListing,
  onGoToHome,
}) {
  const [itemToRemove, setItemToRemove] = useState(null)
  const [userLocation, setUserLocation] = useState(null)

  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        })
      },
      () => {
        setUserLocation(null)
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    )
  }, [])

  return (
    <div className="pb-24 md:pb-12">
      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-md mx-auto">
          <h1 className="text-base font-bold text-[#330285]">Saved Shortlist</h1>
          <p className="text-[11px] text-slate-500">
            Your bookmarked PGs and flatmates
          </p>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-4 md:pt-7">
        <div className="hidden md:block mb-5">
          <h1 className="text-2xl font-bold text-slate-900">Saved Shortlist</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Your bookmarked PGs and flatmates
          </p>
        </div>

        {savedListings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center mt-4 max-w-md mx-auto">
            <Bookmark className="w-10 h-10 text-[#330285]/40 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-800">No saved stays yet</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Tap the bookmark icon on any PG or flatmate card to save it here.
            </p>
            <button
              type="button"
              onClick={onGoToHome}
              className="px-4 py-2 bg-[#330285] text-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              Browse Stays
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedListings.map((item) => {
              const distInfo = getListingDistance(item, userLocation)
              const compactDistance = distInfo.isLive
                ? `${distInfo.km.toFixed(1)} km`
                : `${item.distance_km} km`

              return (
                <div
                  key={item.id}
                  onClick={() => onSelectListing(item)}
                  className="bg-white rounded-2xl border border-slate-200 p-3 flex gap-3 shadow-sm hover:shadow-md transition cursor-pointer"
                >
                  <div className="w-24 h-24 rounded-xl bg-[#f3effa] overflow-hidden shrink-0">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#330285]/30">
                        <Building2 className="w-8 h-8" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-[#330285] bg-[#f3effa] px-2 py-0.5 rounded">
                          {item.category === 'PG' ? 'PG Room' : 'Flatmate'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setItemToRemove(item)
                          }}
                          className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                          aria-label="Remove from saved"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 truncate mt-1">
                        {item.title}
                      </h3>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mt-1.5">
                        <span className="font-bold text-[#330285]">
                          ₹{item.rent.toLocaleString('en-IN')}/mo
                        </span>
                        <span
                          title={distInfo.label}
                          className={`inline-flex items-center gap-1 ${
                            distInfo.isLive ? 'text-[#330285] font-medium' : 'text-slate-500'
                          }`}
                        >
                          {distInfo.isLive ? (
                            <Navigation className="w-3 h-3 shrink-0" />
                          ) : (
                            <MapPin className="w-3 h-3 shrink-0" />
                          )}
                          {compactDistance}
                        </span>
                      </div>

                      {item.created_at && (
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-1 truncate">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span className="truncate">{formatPostedTime(item.created_at)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={Boolean(itemToRemove)}
        title="Remove from Saved?"
        message={
          itemToRemove
            ? `Are you sure you want to remove "${itemToRemove.title}" from your saved shortlist?`
            : ''
        }
        confirmText="Remove"
        variant="danger"
        onConfirm={() => {
          if (itemToRemove) {
            onToggleSave(itemToRemove)
            setItemToRemove(null)
          }
        }}
        onCancel={() => setItemToRemove(null)}
      />
    </div>
  )
}