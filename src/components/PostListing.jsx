import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { Upload, X, CheckCircle2, Lock, Clock, ShieldAlert } from 'lucide-react'

const AVAILABLE_TAGS = [
  'Wi-Fi',
  'AC',
  'Veg Food',
  'Attached Bath',
  'Laundry',
  'Non-Smoker',
  'Early Bird',
  '24/7 Water',
]

const ADMIN_EMAIL = 'cozygrad.stay@gmail.com'

export default function PostListing({ session, onPostSuccess, onGoToProfile }) {
  const [profile, setProfile] = useState(null)
  const [checkingAccess, setCheckingAccess] = useState(true)

  const [category, setCategory] = useState('PG')
  const [title, setTitle] = useState('')
  const [rent, setRent] = useState('')
  const [distanceKm, setDistanceKm] = useState('')
  const [gender, setGender] = useState('Boys')
  const [selectedTags, setSelectedTags] = useState(['Wi-Fi'])
  const [whatsapp, setWhatsapp] = useState('')
  const [description, setDescription] = useState('')
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const isAdmin =
    session.user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  const currentCalendarYear = new Date().getFullYear()

  useEffect(() => {
    const fetchProfile = async () => {
      setCheckingAccess(true)
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single()
      if (data) setProfile(data)
      setCheckingAccess(false)
    }
    fetchProfile()
  }, [session.user.id])

  const isAlumni =
    profile?.grad_year && Number(profile.grad_year) < currentCalendarYear
  const canPost =
    isAdmin || (profile?.is_verified === true && !isAlumni)

  const toggleTag = (tag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
  }

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageFile(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')

    const cleanDigits = whatsapp.replace(/\D/g, '')
    if (cleanDigits.length < 10) {
      setErrorMsg('Please enter a valid 10-digit WhatsApp number.')
      return
    }

    setLoading(true)

    try {
      let publicImageUrl = null

      if (imageFile) {
        const cleanFileName = imageFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const filePath = `${session.user.id}/${Date.now()}-${cleanFileName}`

        const { error: uploadError } = await supabase.storage
          .from('listing-images')
          .upload(filePath, imageFile)

        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage
          .from('listing-images')
          .getPublicUrl(filePath)

        publicImageUrl = urlData.publicUrl
      }

      const formattedWhatsapp =
        cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits

      const { error: insertError } = await supabase.from('listings').insert({
        user_id: session.user.id,
        title: title.trim(),
        category,
        rent: Number(rent),
        distance_km: Number(distanceKm),
        gender,
        tags: selectedTags,
        whatsapp_number: formattedWhatsapp,
        description: description.trim(),
        image_url: publicImageUrl,
      })

      if (insertError) throw insertError

      onPostSuccess()
    } catch (err) {
      setErrorMsg(err.message || 'Could not publish listing. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (checkingAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Checking verification status...
      </div>
    )
  }

  if (!canPost) {
    const isPending = profile?.verification_status === 'pending'

    return (
      <div className="pb-24">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
          <div className="max-w-md mx-auto">
            <h1 className="text-base font-bold text-[#330285]">Post a Stay or Flatmate</h1>
            <p className="text-[11px] text-slate-500">
              Verified active students only
            </p>
          </div>
        </header>

        <div className="max-w-md mx-auto px-4 pt-12">
          <div className="bg-white rounded-2xl border border-slate-200 p-7 text-center shadow-sm">
            {isAlumni ? (
              <>
                <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Alumni Account — Posting Locked
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Your graduation year ({profile.grad_year}) has passed. Only currently enrolled students can post PGs or flatmate requests on CozyGrad.
                </p>
              </>
            ) : isPending ? (
              <>
                <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Verification Pending Review
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  We've received your College ID. Posting will unlock automatically as soon as an admin approves your student status.
                </p>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center mx-auto mb-3">
                  <Lock className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Student Verification Required
                </h2>
                <p className="text-xs text-slate-600 mt-1.5 mb-5 leading-relaxed">
                  To keep CozyGrad free from brokers and spam, please verify your College ID and graduation year in your Profile before posting.
                </p>
                <button
                  type="button"
                  onClick={onGoToProfile}
                  className="px-5 py-2.5 bg-[#330285] hover:bg-[#260166] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Go to Profile to Verify
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="pb-24">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-md mx-auto">
          <h1 className="text-base font-bold text-[#330285]">Post a Stay or Flatmate</h1>
          <p className="text-[11px] text-slate-500">
            Share your room details with verified students
          </p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="max-w-md mx-auto px-4 pt-5 space-y-5">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Listing Type */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-2">
            What are you posting?
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: 'PG', label: 'PG / Room Available' },
              { value: 'Flatmate', label: 'Need a Flatmate' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setCategory(option.value)}
                className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  category === option.value
                    ? 'bg-[#330285] text-white border-[#330285] shadow-sm'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Title */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">
            Listing Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Bright Single Room near Main Gate"
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
          />
        </div>

        {/* Rent & Distance */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Monthly Rent (₹)
            </label>
            <input
              type="number"
              required
              min="500"
              value={rent}
              onChange={(e) => setRent(e.target.value)}
              placeholder="e.g., 7500"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Distance (km)
            </label>
            <input
              type="number"
              required
              step="0.1"
              min="0"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              placeholder="e.g., 1.2"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
            />
          </div>
        </div>

        {/* Gender Preference */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-2">
            Preferred For
          </label>
          <div className="grid grid-cols-3 gap-2">
            {['Boys', 'Girls', 'Any'].map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={`py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  gender === g
                    ? 'bg-[#330285] text-white border-[#330285]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Amenity & Lifestyle Tags */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-2">
            Amenities & Lifestyle Tags
          </label>
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_TAGS.map((tag) => {
              const active = selectedTags.includes(tag)
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                    active
                      ? 'bg-[#330285] text-white border-[#330285]'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-[#330285]/40'
                  }`}
                >
                  {tag}
                </button>
              )
            })}
          </div>
        </div>

        {/* WhatsApp Number */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">
            WhatsApp Number (for student inquiries)
          </label>
          <div className="flex items-center bg-white border border-slate-300 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-[#330285]">
            <span className="px-3 py-2.5 text-sm font-medium text-slate-500 bg-slate-50 border-r border-slate-200">
              +91
            </span>
            <input
              type="tel"
              required
              maxLength={10}
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="9876543210"
              className="w-full px-3.5 py-2.5 text-sm focus:outline-none"
            />
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">
            Room & Rent Details
          </label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mention security deposit, electricity rules, food timings, or roommate preferences..."
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
          />
        </div>

        {/* Cover Photo Upload */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">
            Room Photo (Optional)
          </label>

          {imagePreview ? (
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 h-44 bg-slate-100">
              <img
                src={imagePreview}
                alt="Preview"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setImageFile(null)
                  setImagePreview(null)
                }}
                className="absolute top-2.5 right-2.5 p-1.5 bg-black/60 text-white rounded-full hover:bg-black/80 cursor-pointer"
                aria-label="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center h-32 bg-white border-2 border-dashed border-[#330285]/30 rounded-2xl cursor-pointer hover:bg-[#f3effa]/50 transition">
              <Upload className="w-6 h-6 text-[#330285] mb-1.5" />
              <span className="text-xs font-semibold text-[#330285]">
                Tap to upload a room photo
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5">
                JPG or PNG works best
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white font-semibold text-sm rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          {loading ? 'Publishing Listing...' : 'Publish Listing'}
        </button>
      </form>
    </div>
  )
}