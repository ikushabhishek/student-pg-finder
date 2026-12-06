import { useState } from 'react'
import {
    ArrowLeft,
    Bookmark,
    Share2,
    MapPin,
    BadgeCheck,
    MessageCircle,
    Building2,
    User,
    Check,
} from 'lucide-react'

export default function ListingDetails({
    listing,
    currentUserId,
    isSaved,
    onToggleSave,
    onStartChat,
    onBack,
}) {
    const [copied, setCopied] = useState(false)

    const handleShare = async () => {
        const shareData = {
            title: `${listing.title} - CozyGrad`,
            text: `Check out this ${listing.category === 'PG' ? 'PG Room' : 'Flatmate'} on CozyGrad: ${listing.title} (₹${listing.rent}/mo, ${listing.distance_km} km from campus)`,
            url: window.location.href,
        }

        if (navigator.share) {
            try {
                await navigator.share(shareData)
            } catch {
                // User cancelled share sheet
            }
        } else {
            await navigator.clipboard.writeText(`${shareData.text} - ${shareData.url}`)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        }
    }

    return (
        <div className="min-h-screen bg-[#f7f5fc] pb-24">
            {/* Top Bar */}
            <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
                <div className="max-w-md mx-auto flex items-center justify-between">
                    <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#330285] cursor-pointer"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back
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
                            onClick={() => onToggleSave(listing)}
                            className={`p-2 rounded-full transition cursor-pointer ${isSaved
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

            <div className="max-w-md mx-auto">
                {/* Cover Image */}
                <div className="h-60 bg-[#f3effa] relative">
                    {listing.image_url ? (
                        <img
                            src={listing.image_url}
                            alt={listing.title}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#330285]/30">
                            <Building2 className="w-16 h-16" />
                        </div>
                    )}
                    <span className="absolute bottom-3 left-4 px-3 py-1 rounded-full text-xs font-semibold bg-[#330285] text-white shadow">
                        {listing.category === 'PG' ? 'PG Room' : 'Need Flatmate'}
                    </span>
                </div>

                {/* Main Content */}
                <div className="px-4 pt-5 space-y-4">
                    {/* Title & Price */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                        <div className="flex items-start justify-between gap-3">
                            <h1 className="text-lg font-bold text-slate-900 leading-snug">
                                {listing.title}
                            </h1>
                            <div className="text-right shrink-0">
                                <p className="text-xl font-bold text-[#330285]">
                                    ₹{listing.rent.toLocaleString('en-IN')}
                                </p>
                                <p className="text-[11px] text-slate-500">per month</p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600">
                            <span className="inline-flex items-center gap-1 font-medium">
                                <MapPin className="w-4 h-4 text-[#330285]" />
                                {listing.distance_km} km from campus
                            </span>
                            <span>•</span>
                            <span className="font-medium">Preferred: {listing.gender}</span>
                        </div>
                    </div>

                    {/* Posted By / Verification */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center">
                                <User className="w-5 h-5" />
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

                    {/* Description */}
                    <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                        <h2 className="text-sm font-bold text-slate-900 mb-1.5">
                            Room & Rent Details
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                            {listing.description || 'No additional description provided.'}
                        </p>
                    </div>

                    {/* Amenities & Tags */}
                    {listing.tags && listing.tags.length > 0 && (
                        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                            <h2 className="text-sm font-bold text-slate-900 mb-2.5">
                                Amenities & Lifestyle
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

            {/* Fixed Bottom Action Bar */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-3 z-30">
                <div className="max-w-md mx-auto flex gap-3">
                    <button
                        type="button"
                        onClick={() => onToggleSave(listing)}
                        className={`px-4 py-3 rounded-xl text-sm font-semibold border transition inline-flex items-center justify-center gap-2 cursor-pointer ${isSaved
                                ? 'bg-[#f3effa] text-[#330285] border-[#330285]'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                    >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                        {isSaved ? 'Saved' : 'Save'}
                    </button>

                    {listing.user_id === currentUserId ? (
                        <div className="flex-1 py-3 px-4 bg-slate-100 text-slate-500 text-sm font-semibold rounded-xl text-center">
                            Your Listing
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => onStartChat(listing)}
                            className="flex-1 py-3 px-4 bg-[#330285] hover:bg-[#260166] text-white text-sm font-semibold rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
                        >
                            <MessageCircle className="w-4 h-4" />
                            Message Student
                        </button>
                    )}
                </div>
            </div>
        </div>
    )
}