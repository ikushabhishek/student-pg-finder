import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  MapPin,
  Bookmark,
  BadgeCheck,
  Building2,
  RefreshCw,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

function CardCarousel({ images, fallbackImage, title }) {
  const photos =
    images && images.length > 0
      ? images
      : fallbackImage
      ? [fallbackImage]
      : []

  const [index, setIndex] = useState(0)

  if (photos.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[#330285]/30">
        <Building2 className="w-12 h-12" />
      </div>
    )
  }

  const prev = (e) => {
    e.stopPropagation()
    setIndex((i) => (i === 0 ? photos.length - 1 : i - 1))
  }

  const next = (e) => {
    e.stopPropagation()
    setIndex((i) => (i === photos.length - 1 ? 0 : i + 1))
  }

  return (
    <div className="relative w-full h-full group">
      <img
        src={photos[index]}
        alt={`${title} photo ${index + 1}`}
        className="w-full h-full object-cover"
      />

      {photos.length > 1 && (
        <>
          <button
            type="button"
            onClick={prev}
            className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/75 transition cursor-pointer"
            aria-label="Previous photo"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={next}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/75 transition cursor-pointer"
            aria-label="Next photo"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="absolute bottom-2.5 right-3 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold">
            {index + 1} / {photos.length}
          </span>
        </>
      )}
    </div>
  )
}

export default function BrowseFeed({
  savedListings,
  onToggleSave,
  onSelectListing,
  onGoToPost,
}) {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [genderFilter, setGenderFilter] = useState('All')
  const [maxRent, setMaxRent] = useState('All')
  const [sortBy, setSortBy] = useState('newest')

  const fetchListings = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('listings')
      .select('*, profiles(full_name, is_verified, avatar_url)')
      .order('created_at', { ascending: false })

    if (!error && data) {
      setListings(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchListings()
  }, [])

  const resetFilters = () => {
    setSearchQuery('')
    setCategoryFilter('All')
    setGenderFilter('All')
    setMaxRent('All')
    setSortBy('newest')
  }

  const filteredListings = listings
    .filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false
      if (genderFilter !== 'All' && item.gender !== genderFilter) return false
      if (maxRent !== 'All' && item.rent > Number(maxRent)) return false

      if (searchQuery.trim()) {
        // Multi-word search across title, area/landmark, tags, description, and poster name
        const searchableText = [
          item.title,
          item.location_name,
          item.description,
          item.category,
          item.gender,
          item.profiles?.full_name,
          ...(item.tags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()

        const words = searchQuery.toLowerCase().trim().split(/\s+/)
        const matchesAllWords = words.every((word) => searchableText.includes(word))
        if (!matchesAllWords) return false
      }

      return true
    })
    .sort((a, b) => {
      if (sortBy === 'rent_asc') return a.rent - b.rent
      if (sortBy === 'rent_desc') return b.rent - a.rent
      if (sortBy === 'distance_asc') return a.distance_km - b.distance_km
      return new Date(b.created_at) - new Date(a.created_at)
    })

  const isSaved = (id) => savedListings.some((item) => item.id === id)

  return (
    <div className="pb-24">
      {/* Sticky Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/favicon.svg"
              alt="CozyGrad"
              className="w-9 h-9 rounded-full"
            />
            <div>
              <h1 className="text-base font-bold text-[#330285] leading-tight">CozyGrad</h1>
              <p className="text-[11px] text-slate-500">Find Your Perfect Student Stay</p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchListings}
            className="p-2 rounded-full text-slate-500 hover:bg-[#f3effa] hover:text-[#330285] transition cursor-pointer"
            aria-label="Refresh listings"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 pt-4 space-y-3">
        {/* Smart Multi-Word Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search area, metro, PG name, or amenities (e.g. Rohini AC)..."
            className="w-full pl-10 pr-9 py-2.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {['All', 'PG', 'Flatmate'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#330285] text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-[#330285]/40'
              }`}
            >
              {cat === 'All' ? 'All Stays' : cat === 'PG' ? 'PG Rooms' : 'Need Flatmate'}
            </button>
          ))}
        </div>

        {/* Gender, Max Rent & 4-Option Sort */}
        <div className="grid grid-cols-3 gap-2">
          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="w-full px-2.5 py-2 text-[11px] font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#330285]"
          >
            <option value="All">Gender: Any</option>
            <option value="Boys">Boys Only</option>
            <option value="Girls">Girls Only</option>
            <option value="Any">Co-ed</option>
          </select>

          <select
            value={maxRent}
            onChange={(e) => setMaxRent(e.target.value)}
            className="w-full px-2.5 py-2 text-[11px] font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#330285]"
          >
            <option value="All">Any Rent</option>
            <option value="6000">≤ ₹6,000</option>
            <option value="8000">≤ ₹8,000</option>
            <option value="10000">≤ ₹10,000</option>
            <option value="15000">≤ ₹15,000</option>
            <option value="20000">≤ ₹20,000</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="w-full px-2.5 py-2 text-[11px] font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#330285]"
          >
            <option value="newest">Latest Posted</option>
            <option value="rent_asc">Price: Low to High</option>
            <option value="rent_desc">Price: High to Low</option>
            <option value="distance_asc">Nearest First</option>
          </select>
        </div>

        {/* Listings Feed */}
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Loading verified stays...
          </div>
        ) : filteredListings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <Building2 className="w-10 h-10 text-[#330285]/40 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-800">No stays match right now</h3>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              {listings.length === 0
                ? 'Be the first student to post a PG or flatmate request!'
                : 'Try clearing your search or filters to see more listings.'}
            </p>
            {listings.length === 0 ? (
              <button
                type="button"
                onClick={onGoToPost}
                className="px-4 py-2 bg-[#330285] text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Post a Listing
              </button>
            ) : (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 bg-[#f3effa] text-[#330285] text-xs font-semibold rounded-xl cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredListings.map((item) => {
              const saved = isSaved(item.id)
              return (
                <div
                  key={item.id}
                  onClick={() => onSelectListing(item)}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition cursor-pointer"
                >
                  {/* Carousel Cover Image */}
                  <div className="relative h-48 bg-[#f3effa]">
                    <CardCarousel
                      images={item.images}
                      fallbackImage={item.image_url}
                      title={item.title}
                    />

                    {/* Category Pill */}
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#330285] text-white shadow-sm">
                      {item.category === 'PG' ? 'PG Room' : 'Need Flatmate'}
                    </span>

                    {/* Save Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleSave(item)
                      }}
                      className={`absolute top-3 right-3 p-2 rounded-full shadow-sm transition cursor-pointer ${
                        saved
                          ? 'bg-[#330285] text-white'
                          : 'bg-white/90 text-slate-700 hover:bg-white'
                      }`}
                      aria-label="Save listing"
                    >
                      <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* Card Details */}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-base font-bold text-slate-900 line-clamp-1">
                        {item.title}
                      </h2>
                      <span className="text-base font-bold text-[#330285] shrink-0">
                        ₹{item.rent.toLocaleString('en-IN')}
                        <span className="text-[11px] font-normal text-slate-500">/mo</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#330285] shrink-0" />
                        {item.distance_km} km from {item.location_name || 'campus'}
                      </span>
                      <span>•</span>
                      <span>{item.gender}</span>
                    </div>

                    {/* Verified Badge + ALL Amenity Tags */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-3">
                      {item.profiles?.is_verified && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <BadgeCheck className="w-3.5 h-3.5" />
                          Verified
                        </span>
                      )}
                      {item.tags?.map((tag, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#f3effa] text-[#330285]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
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