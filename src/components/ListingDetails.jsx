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
  ScrollText,
  Zap,
  Utensils,
  CalendarClock,
  ShieldCheck,
  FileText,
} from 'lucide-react'

const getSectionTheme = (title = '') => {
  const t = title.toLowerCase()
  if (/(electric|water|bill|wifi|wi-fi|utility|power)/.test(t)) {
    return {
      Icon: Zap,
      badgeBg: 'bg-amber-50 text-amber-700 border-amber-200/80',
      accent: 'border-l-amber-400',
    }
  }
  if (/(food|mess|meal|tiffin|breakfast|lunch|dinner|kitchen)/.test(t)) {
    return {
      Icon: Utensils,
      badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
      accent: 'border-l-emerald-400',
    }
  }
  if (/(rent|deposit|leaving|notice|payment|due|fee)/.test(t)) {
    return {
      Icon: CalendarClock,
      badgeBg: 'bg-violet-50 text-[#330285] border-violet-200/80',
      accent: 'border-l-[#330285]',
    }
  }
  if (/(gate|curfew|visitor|guest|rule|timing|entry)/.test(t)) {
    return {
      Icon: ShieldCheck,
      badgeBg: 'bg-sky-50 text-sky-700 border-sky-200/80',
      accent: 'border-l-sky-400',
    }
  }
  return {
    Icon: FileText,
    badgeBg: 'bg-slate-100 text-slate-700 border-slate-200',
    accent: 'border-l-slate-400',
  }
}

const renderRichInline = (nodes, keyPrefix = 'n') =>
  Array.from(nodes).map((node, idx) => {
    const key = `${keyPrefix}-${idx}`
    if (node.nodeType === Node.TEXT_NODE) {
      return <span key={key}>{node.textContent}</span>
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null
    const tag = node.tagName.toUpperCase()
    if (tag === 'STRONG' || tag === 'B') {
      return (
        <strong key={key} className="font-semibold text-slate-900">
          {renderRichInline(node.childNodes, key)}
        </strong>
      )
    }
    if (tag === 'EM' || tag === 'I') {
      return (
        <em key={key} className="italic text-slate-700">
          {renderRichInline(node.childNodes, key)}
        </em>
      )
    }
    if (tag === 'BR') return <br key={key} />
    return <span key={key}>{renderRichInline(node.childNodes, key)}</span>
  })

const parseRulesSections = (raw = '') => {
  if (!raw || !raw.trim()) return []

  const escapeHtml = (str) =>
    str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const html = /<(h1|h2|h3|p|div|ul|ol|li|strong|b|em|i|br)\b/i.test(raw)
    ? raw
    : raw
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const bolded = escapeHtml(l).replace(
            /\*\*([^*]+)\*\*/g,
            '<strong>$1</strong>'
          )
          if (bolded.startsWith('### ')) return `<h3>${bolded.slice(4)}</h3>`
          if (/^[-•*]\s+/.test(bolded)) {
            return `<ul><li>${bolded.replace(/^[-•*]\s+/, '')}</li></ul>`
          }
          if (/^\d+\.\s+/.test(bolded)) {
            return `<ol><li>${bolded.replace(/^\d+\.\s+/, '')}</li></ol>`
          }
          return `<p>${bolded}</p>`
        })
        .join('')

  const doc = new DOMParser().parseFromString(html, 'text/html')
  const sections = []
  let current = { title: null, items: [] }

  const pushCurrent = () => {
    if (current.title || current.items.length > 0) {
      sections.push(current)
    }
  }

  Array.from(doc.body.childNodes).forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent.trim()
      if (txt) current.items.push({ type: 'text', text: txt })
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return

    const tag = node.tagName.toUpperCase()
    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      pushCurrent()
      current = { title: node.textContent.trim(), items: [] }
    } else if (tag === 'UL' || tag === 'OL') {
      const lis = Array.from(node.querySelectorAll(':scope > li'))
      lis.forEach((li, index) => {
        const rawText = li.textContent.trim()
        if (!rawText) return
        const colonIdx = rawText.indexOf(':')
        const hasLabel = colonIdx > 0 && colonIdx < 32 && tag === 'UL'
        if (hasLabel) {
          current.items.push({
            type: 'kv',
            label: rawText.slice(0, colonIdx).trim(),
            value: rawText.slice(colonIdx + 1).trim(),
          })
        } else {
          current.items.push({
            type: tag === 'OL' ? 'numbered' : 'bullet',
            order: index + 1,
            nodes: li.childNodes,
          })
        }
      })
    } else {
      const txt = node.textContent.trim()
      if (txt) {
        current.items.push({ type: 'paragraph', nodes: node.childNodes })
      }
    }
  })

  pushCurrent()
  return sections
}

function RulesAndRegulationsCard({ content }) {
  const sections = parseRulesSections(content)

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 bg-gradient-to-r from-[#330285]/[0.05] via-purple-50/40 to-white border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-[#330285]/10 text-[#330285] flex items-center justify-center shrink-0">
          <ScrollText className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-sm md:text-base font-bold text-slate-900">
            Rules, Regulations &amp; Important Info
          </h2>
          <p className="text-xs text-slate-500">
            Utility charges, food timings, rent &amp; leaving guidelines
          </p>
        </div>
      </div>

      {/* Section Cards */}
      <div className="p-4 sm:p-5">
        {sections.length === 0 ? (
          <p className="text-sm text-slate-500 italic">
            No additional rules or important information provided.
          </p>
        ) : (
          <div
            className={`grid gap-3.5 ${
              sections.length > 1 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {sections.map((sec, sIdx) => {
              const { Icon, badgeBg, accent } = getSectionTheme(sec.title || '')
              return (
                <div
                  key={sIdx}
                  className={`rounded-xl border border-slate-200/80 border-l-4 ${accent} bg-slate-50/60 p-4 flex flex-col gap-3`}
                >
                  {sec.title && (
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border ${badgeBg} shrink-0`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {sec.title}
                      </h3>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {sec.items.map((item, iIdx) => {
                      if (item.type === 'kv') {
                        return (
                          <div
                            key={iIdx}
                            className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-0.5 sm:gap-3 py-1.5 border-b border-slate-200/60 last:border-b-0 text-sm"
                          >
                            <span className="font-semibold text-slate-700 shrink-0">
                              {item.label}
                            </span>
                            <span className="text-slate-600 sm:text-right">
                              {item.value || '—'}
                            </span>
                          </div>
                        )
                      }
                      if (item.type === 'bullet') {
                        return (
                          <div
                            key={iIdx}
                            className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-[#330285]/70 mt-2 shrink-0" />
                            <div>
                              {renderRichInline(item.nodes, `${sIdx}-${iIdx}`)}
                            </div>
                          </div>
                        )
                      }
                      if (item.type === 'numbered') {
                        return (
                          <div
                            key={iIdx}
                            className="flex items-start gap-2.5 text-sm text-slate-600 leading-relaxed"
                          >
                            <span className="text-xs font-bold text-[#330285] bg-[#330285]/10 rounded-md w-5 h-5 flex items-center justify-center mt-0.5 shrink-0">
                              {item.order}
                            </span>
                            <div>
                              {renderRichInline(item.nodes, `${sIdx}-${iIdx}`)}
                            </div>
                          </div>
                        )
                      }
                      if (item.type === 'paragraph') {
                        return (
                          <p
                            key={iIdx}
                            className="text-sm text-slate-600 leading-relaxed"
                          >
                            {renderRichInline(item.nodes, `${sIdx}-${iIdx}`)}
                          </p>
                        )
                      }
                      return (
                        <p
                          key={iIdx}
                          className="text-sm text-slate-600 leading-relaxed"
                        >
                          {item.text}
                        </p>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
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
              {copied ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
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
                          setPhotoIndex((i) =>
                            i === 0 ? photos.length - 1 : i - 1
                          )
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white hover:bg-black/75 cursor-pointer"
                        aria-label="Previous photo"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoIndex((i) =>
                            i === photos.length - 1 ? 0 : i + 1
                          )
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
                      photoIndex === idx
                        ? 'border-[#330285]'
                        : 'border-transparent opacity-70'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`Thumb ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Rules & Amenities (Desktop) */}
            <div className="hidden md:block space-y-4">
              <RulesAndRegulationsCard content={listing.description} />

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
                  <Bookmark
                    className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`}
                  />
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
              <RulesAndRegulationsCard content={listing.description} />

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