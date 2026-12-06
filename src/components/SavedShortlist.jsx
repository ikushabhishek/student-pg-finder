import { Bookmark, MapPin, BadgeCheck, Trash2, Building2 } from 'lucide-react'

export default function SavedShortlist({
    savedListings,
    onToggleSave,
    onSelectListing,
    onGoToHome,
}) {
    return (
        <div className="pb-24">
            {/* Header */}
            <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
                <div className="max-w-md mx-auto">
                    <h1 className="text-base font-bold text-[#330285]">Saved Shortlist</h1>
                    <p className="text-[11px] text-slate-500">
                        Your bookmarked PGs and flatmates
                    </p>
                </div>
            </header>

            <div className="max-w-md mx-auto px-4 pt-4">
                {savedListings.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center mt-4">
                        <Bookmark className="w-10 h-10 text-[#330285]/40 mx-auto mb-3" />
                        <h3 className="text-sm font-bold text-slate-800">No saved stays yet</h3>
                        <p className="text-xs text-slate-500 mt-1 mb-4">
                            Tap the bookmark icon on any PG or flatmate card to save it here for offline viewing.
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
                    <div className="space-y-3">
                        {savedListings.map((item) => (
                            <div
                                key={item.id}
                                onClick={() => onSelectListing(item)}
                                className="bg-white rounded-2xl border border-slate-200 p-3 flex gap-3 shadow-sm hover:shadow-md transition cursor-pointer"
                            >
                                {/* Thumbnail */}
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

                                {/* Info */}
                                <div className="flex-1 min-w-0 flex flex-col justify-between">
                                    <div>
                                        <div className="flex items-start justify-between gap-2">
                                            <h2 className="text-sm font-bold text-slate-900 truncate">
                                                {item.title}
                                            </h2>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation()
                                                    onToggleSave(item)
                                                }}
                                                className="p-1 text-slate-400 hover:text-red-600 transition cursor-pointer shrink-0"
                                                aria-label="Remove from saved"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <p className="text-sm font-bold text-[#330285] mt-0.5">
                                            ₹{item.rent.toLocaleString('en-IN')}
                                            <span className="text-[11px] font-normal text-slate-500">/mo</span>
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 mt-2">
                                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                                            <MapPin className="w-3 h-3 text-[#330285]" />
                                            {item.distance_km} km • {item.gender}
                                        </span>
                                        {item.profiles?.is_verified && (
                                            <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}