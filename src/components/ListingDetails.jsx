import { useEffect, useState } from 'react'
import ConfirmModal from './ConfirmModal'
import { formatPostedTime } from '../utils/timeAgo'
import { getListingDistance } from '../utils/distance'
import {
  ArrowLeft,
  Bookmark,
  Share2,
  MapPin,
  Navigation,
  BadgeCheck,
  MessageCircle,
  Building2,
  User,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Clock,
  Pencil,
} from 'lucide-react'

const renderRichNode = (node, key) => {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null

  const tag = node.tagName.toUpperCase()
  const children = Array.from(node.childNodes).map((child, idx) =>
    renderRichNode(child, `${key}-${idx}`)
  )

  switch (tag) {
    case 'H3':
      return (
        <h3 key={key} className="text-sm font-bold text-[#330285] pt-2 first:pt-0">
          {children}
        </h3>
      )
    case 'P':
    case 'DIV':
      return (
        <p key={key} className="text-sm text-slate-600 leading-relaxed">
          {children}
        </p>
      )
    case 'STRONG':
    case 'B':
      return (
        <strong key={key} className="font-semibold text-slate-900">
          {children}
        </strong>
      )
    case 'EM':
    case 'I':
      return (
        <em key={key} className="italic">
          {children}
        </em>
      )
    case 'UL':
      return (
        <ul key={key} className="list-disc pl-5 space-y-1 text-sm text-slate-600">
          {children}
        </ul>
      )
    case 'OL':
      return (
        <ol key={key} className="list-decimal pl-5 space-y-1 text-sm text-slate-600">
          {children}
        </ol>
      )
    case 'LI':
      return <li key={key}>{children}</li>
    case 'BR':
      return <br key={key} />
    default:
      return <span key={key}>{children}</span>
  }
}

const renderInlineBold = (text) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

const renderFormattedRules = (text) => {
  if (!text || !text.trim()) {
    return (
      <p className="text-sm text-slate-500">
        No additional rules or important information provided.
      </p>
    )
  }

  // 1. Render rich HTML from the visual WYSIWYG editor safely
  if (/<(h3|p|div|ul|ol|li|strong|b|em|i|br)\b/i.test(text)) {
    const parser = new DOMParser()
    const doc = parser.parseFromString(text, 'text/html')
    return (
      <div className="space-y-1.5">
        {Array.from(doc.body.childNodes).map((node, idx) =>
          renderRichNode(node, `rich-${idx}`)
        )}
      </div>
    )
  }

  // 2. Backward-compatible Markdown & plain-text fallback
  const lines = text.split('\n')
  const blocks = []
  let bulletBuffer = []
  let numberedBuffer = []

  const flushBullets = (keyPrefix) => {
    if (bulletBuffer.length > 0) {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="list-disc pl-5 space-y-1 text-sm text-slate-600">
          {bulletBuffer.map((item, i) => (
            <li key={i}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      )
      bulletBuffer = []
    }
  }

  const flushNumbered = (keyPrefix) => {
    if (numberedBuffer.length > 0) {
      blocks.push(
        <ol key={`ol-${keyPrefix}`} className="list-decimal pl-5 space-y-1 text-sm text-slate-600">
          {numberedBuffer.map((item, i) => (
            <li key={i}>{renderInlineBold(item)}</li>
          ))}
        </ol>
      )
      numberedBuffer = []
    }
  }

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim()
    if (!line) {
      flushBullets(idx)
      flushNumbered(idx)
      return
    }

    if (line.startsWith('### ')) {
      flushBullets(idx)
      flushNumbered(idx)
      blocks.push(
        <h3 key={`h-${idx}`} className="text-sm font-bold text-[#330285] pt-2 first:pt-0">
          {renderInlineBold(line.slice(4))}
        </h3>
      )
    } else if (/^[-•*]\s+/.test(line)) {
      flushNumbered(idx)
      bulletBuffer.push(line.replace(/^[-•*]\s+/, ''))
    } else if (/^\d+\.\s+/.test(line)) {
      flushBullets(idx)
      numberedBuffer.push(line.replace(/^\d+\.\s+/, ''))
    } else {
      flushBullets(idx)
      flushNumbered(idx)
      blocks.push(
        <p key={`p-${idx}`} className="text-sm text-slate-600 leading-relaxed">
          {renderInlineBold(line)}
        </p>
      )
    }
  })

  flushBullets('end')
  flushNumbered('end')

  return <div className="space-y-2">{blocks}</div>
}

export default function ListingDetails({
  listing,
  currentUserId,
  isSaved,
  onToggleSave,
  onStartChat,
  onEditListing,
  onBack,
}) {
  const [copied, setCopied] = useState(false)
  const [photoIndex, setPhotoIndex] = useState(0)
  const [showUnsaveConfirm, setShowUnsaveConfirm] = useState(false)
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

  const isGuest = !currentUserId
  const isOwner = listing.user_id === currentUserId
  const distInfo = getListingDistance(listing, userLocation)

  const mapsHref =
    listing.maps_url ||
    (listing.latitude != null && listing.longitude != null
      ? `https://www.google.com/maps?q=${listing.latitude},${listing.longitude}`
      : null)

  const photos =
    listing.images && listing.images.length > 0
      ? listing.images
      : listing.image_url
      ? [listing.image_url]
      : []

  const handleBookmarkClick = () => {
    if (isSaved) {
      setShowUnsaveConfirm(true)
    } else {
      onToggleSave(listing)
    }
  }

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?listing=${listing.id}`
    const shareData = {
      title: `${listing.title} - CozyGrad`,
      text: `Check out this ${listing.category === 'PG' ? 'PG Room' : 'Flatmate'} on CozyGrad: ${listing.title} (₹${listing.rent}/mo, ${listing.distance_km} km from ${listing.location_name || 'campus'})`,
      url: shareUrl,
    }

    if (navigator.share) {
      try {
        await navigator.share(shareData)
      } catch {
        // User cancelled share sheet
      }
    } else {
      await navigator.clipboard.writeText(`${shareData.text} - ${shareUrl}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f5fc] pb-24 md:pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 md:px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#330285] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {isGuest ? 'Join CozyGrad' : 'Back'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="p-2 rounded-full bg-slate-100 text-slate-700 hover:bg-[#f3effa] hover:text-[#330285] transition cursor-pointer"
              aria-label="Share listing"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleBookmarkClick}
              className={`p-2 rounded-full transition cursor-pointer ${
                isSaved
                  ? 'bg-[#330285] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-[#f3effa] hover:text-[#330285]'
              }`}
              aria-label="Save listing"
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto md:px-6 md:pt-6">
        <div className="md:grid md:grid-cols-12 md:gap-6 items-start">
          {/* LEFT COLUMN: Photos + Rules & Amenities */}
          <div className="md:col-span-7 space-y-4">
            {/* Photo Carousel */}
            <div className="h-64 md:h-96 bg-[#f3effa] relative md:rounded-2xl md:overflow-hidden md:border md:border-slate-200">
              {photos.length > 0 ? (
                <>
                  <img
                    src={photos[photoIndex]}
                    alt={`${listing.title} photo ${photoIndex + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoIndex((i) => (i === 0 ? photos.length - 1 : i - 1))
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
                        aria-label="Previous photo"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoIndex((i) => (i === photos.length - 1 ? 0 : i + 1))
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
                        aria-label="Next photo"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <span className="absolute bottom-3 right-4 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-xs font-semibold">
                        {photoIndex + 1} / {photos.length}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#330285]/30">
                  <Building2 className="w-16 h-16" />
                </div>
              )}
              <span className="absolute bottom-3 left-4 px-3 py-1 rounded-full text-xs font-semibold bg-[#330285] text-white shadow">
                {listing.category === 'PG' ? 'PG Room' : 'Need Flatmate'}
              </span>
            </div>

            {/* Thumbnail Strip */}
            {photos.length > 1 && (
              <div className="flex gap-2 px-4 md:px-0 overflow-x-auto">
                {photos.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoIndex(idx)}
                    className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 cursor-pointer ${
                      photoIndex === idx ? 'border-[#330285]' : 'border-transparent opacity-70'
                    }`}
                  >
                    <img src={url} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            {/* Rules & Amenities (shown below photos on desktop, below title on mobile) */}
            <div className="hidden md:block space-y-4">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900 mb-3">
                  Rules, Regulations &amp; Important Info
                </h2>
                {renderFormattedRules(listing.description)}
              </div>

              {listing.tags && listing.tags.length > 0 && (
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-900 mb-3">
                    Amenities &amp; Lifestyle
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {listing.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-full text-xs font-medium bg-[#f3effa] text-[#330285]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Summary, Maps, Poster & Desktop Actions */}
          <div className="md:col-span-5 px-4 md:px-0 pt-4 md:pt-0 space-y-4 md:sticky md:top-20">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-lg md:text-xl font-bold text-slate-900 leading-snug">
                  {listing.title}
                </h1>
                <div className="text-right shrink-0">
                  <p className="text-xl font-bold text-[#330285]">
                    ₹{listing.rent.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[11px] text-slate-500">per month</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    distInfo.isLive ? 'text-[#330285]' : ''
                  }`}
                >
                  {distInfo.isLive ? (
                    <Navigation className="w-4 h-4 text-[#330285] shrink-0" />
                  ) : (
                    <MapPin className="w-4 h-4 text-[#330285] shrink-0" />
                  )}
                  {distInfo.label}
                </span>
                {distInfo.isLive && listing.location_name && (
                  <>
                    <span>•</span>
                    <span>Near {listing.location_name}</span>
                  </>
                )}
                <span>•</span>
                <span className="font-medium">Preferred: {listing.gender}</span>
              </div>

              {listing.created_at && (
                <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-400">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{formatPostedTime(listing.created_at)}</span>
                </div>
              )}

              {mapsHref && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 w-full py-2.5 px-3 rounded-xl bg-[#f3effa] hover:bg-[#e7def7] text-[#330285] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  View Location on Google Maps
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}

              {/* Desktop Action Buttons */}
              <div className="hidden md:flex gap-3 mt-4 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleBookmarkClick}
                  className={`px-4 py-3 rounded-xl text-sm font-semibold border transition inline-flex items-center justify-center gap-2 cursor-pointer ${
                    isSaved
                      ? 'bg-[#f3effa] text-[#330285] border-[#330285]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                  {isSaved ? 'Saved' : 'Save'}
                </button>

                {isOwner ? (
                  onEditListing ? (
                    <button
                      type="button"
                      onClick={() => onEditListing(listing)}
                      className="flex-1 py-3 px-4 bg-[#330285] hover:bg-[#260166] text-white text-sm font-semibold rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                      Edit Listing
                    </button>
                  ) : (
                    <div className="flex-1 py-3 px-4 bg-slate-100 text-slate-500 text-sm font-semibold rounded-xl text-center">
                      Your Listing
                    </div>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartChat(listing)}
                    className="flex-1 py-3 px-4 bg-[#330285] hover:bg-[#260166] text-white text-sm font-semibold rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {isGuest ? 'Sign In to Message Student' : 'Message Student'}
                  </button>
                )}
              </div>
            </div>

            {/* Posted By */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center overflow-hidden">
                  {listing.profiles?.avatar_url ? (
                    <img
                      src={listing.profiles.avatar_url}
                      alt={listing.profiles.full_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <p className="text-xs text-slate-500">Posted by</p>
                  <p className="text-sm font-bold text-slate-900">
                    {listing.profiles?.full_name || 'CozyGrad Student'}
                  </p>
                </div>
              </div>

              {listing.profiles?.is_verified ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <BadgeCheck className="w-4 h-4" />
                  Verified Student
                </span>
              ) : (
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                  Student Member
                </span>
              )}
            </div>

            {/* Mobile-only Rules & Amenities */}
            <div className="md:hidden space-y-4">
              <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900 mb-2.5">
                  Rules, Regulations &amp; Important Info
                </h2>
                {renderFormattedRules(listing.description)}
              </div>

              {listing.tags && listing.tags.length > 0 && (
                <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                  <h2 className="text-sm font-bold text-slate-900 mb-2.5">
                    Amenities &amp; Lifestyle
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {listing.tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 rounded-full text-xs font-medium bg-[#f3effa] text-[#330285]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Fixed Bottom Action Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-3 z-30">
        <div className="max-w-md mx-auto flex gap-3">
          <button
            type="button"
            onClick={handleBookmarkClick}
            className={`px-4 py-3 rounded-xl text-sm font-semibold border transition inline-flex items-center justify-center gap-2 cursor-pointer ${
              isSaved
                ? 'bg-[#f3effa] text-[#330285] border-[#330285]'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            {isSaved ? 'Saved' : 'Save'}
          </button>

          {isOwner ? (
            onEditListing ? (
              <button
                type="button"
                onClick={() => onEditListing(listing)}
                className="flex-1 py-3 px-4 bg-[#330285] hover:bg-[#260166] text-white text-sm font-semibold rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                Edit Listing
              </button>
            ) : (
              <div className="flex-1 py-3 px-4 bg-slate-100 text-slate-500 text-sm font-semibold rounded-xl text-center">
                Your Listing
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={() => onStartChat(listing)}
              className="flex-1 py-3 px-4 bg-[#330285] hover:bg-[#260166] text-white text-sm font-semibold rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              {isGuest ? 'Sign In to Message Student' : 'Message Student'}
            </button>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={showUnsaveConfirm}
        title="Remove from Saved?"
        message={`Are you sure you want to remove "${listing.title}" from your saved shortlist?`}
        confirmText="Remove"
        variant="danger"
        onConfirm={() => {
          onToggleSave(listing)
          setShowUnsaveConfirm(false)
        }}
        onCancel={() => setShowUnsaveConfirm(false)}
      />
    </div>
  )
}