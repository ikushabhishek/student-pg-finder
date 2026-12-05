import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  User,
  BadgeCheck,
  LogOut,
  Trash2,
  Building2,
  PlusCircle,
  Mail,
  GraduationCap,
  Upload,
  Clock,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'

const ADMIN_EMAIL = 'cozygrad.stay@gmail.com'

export default function ProfileScreen({ session, onSelectListing, onGoToPost }) {
  const [profile, setProfile] = useState(null)
  const [myListings, setMyListings] = useState([])
  const [pendingProfiles, setPendingProfiles] = useState([])
  const [loading, setLoading] = useState(true)

  // Academic form states
  const [collegeName, setCollegeName] = useState('')
  const [course, setCourse] = useState('')
  const [currentYear, setCurrentYear] = useState('1st Year')
  const [gradYear, setGradYear] = useState('')
  const [idFile, setIdFile] = useState(null)
  const [idPreview, setIdPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const [showForm, setShowForm] = useState(false)

  const isAdmin =
    session.user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  const currentCalendarYear = new Date().getFullYear()

  const fetchData = async () => {
    setLoading(true)

    const [{ data: profileData }, { data: listingsData }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', session.user.id).single(),
      supabase
        .from('listings')
        .select('*, profiles(full_name, is_verified)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }),
    ])

    if (profileData) {
      setProfile(profileData)
      setCollegeName(profileData.college_name || '')
      setCourse(profileData.course || '')
      setCurrentYear(profileData.current_year || '1st Year')
      setGradYear(profileData.grad_year ? String(profileData.grad_year) : '')
      setIdPreview(profileData.student_id_url || null)

      // Expand form only if unverified or rejected
      const needsAction =
        !profileData.verification_status ||
        profileData.verification_status === 'unverified' ||
        profileData.verification_status === 'rejected'
      setShowForm(needsAction)
    }

    if (listingsData) setMyListings(listingsData)

    if (isAdmin) {
      const { data: pendingData } = await supabase
        .from('profiles')
        .select('*')
        .eq('verification_status', 'pending')
        .order('created_at', { ascending: false })
      if (pendingData) setPendingProfiles(pendingData)
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [session.user.id])

  const handleIdFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIdFile(file)
    setIdPreview(URL.createObjectURL(file))
  }

  const handleSaveVerification = async (e) => {
    e.preventDefault()
    setSaveMsg('')
    setSaving(true)

    try {
      let idUrl = profile?.student_id_url || null

      if (idFile) {
        const cleanName = idFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const filePath = `${session.user.id}/${Date.now()}-${cleanName}`

        const { error: uploadError } = await supabase.storage
          .from('student-ids')
          .upload(filePath, idFile)
        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage
          .from('student-ids')
          .getPublicUrl(filePath)
        idUrl = urlData.publicUrl
      }

      if (!idUrl) {
        throw new Error('Please upload a photo of your College ID card.')
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          college_name: collegeName.trim(),
          course: course.trim(),
          current_year: currentYear,
          grad_year: Number(gradYear),
          student_id_url: idUrl,
          verification_status: 'pending',
          is_verified: false,
        })
        .eq('id', session.user.id)

      if (error) throw error

      setSaveMsg('Submitted! Your College ID is now pending review.')
      setIdFile(null)
      setShowForm(false)
      fetchData()
    } catch (err) {
      setSaveMsg(err.message || 'Could not save details.')
    } finally {
      setSaving(false)
    }
  }

  const handleAdminDecision = async (targetUserId, approve) => {
    const { error } = await supabase
      .from('profiles')
      .update({
        is_verified: approve,
        verification_status: approve ? 'verified' : 'rejected',
      })
      .eq('id', targetUserId)

    if (!error) {
      setPendingProfiles((prev) => prev.filter((p) => p.id !== targetUserId))
      if (targetUserId === session.user.id) fetchData()
    }
  }

  const handleDeleteListing = async (e, id) => {
    e.stopPropagation()
    const { error } = await supabase.from('listings').delete().eq('id', id)
    if (!error) {
      setMyListings((prev) => prev.filter((item) => item.id !== id))
    }
  }

  const isAlumni =
    profile?.grad_year && Number(profile.grad_year) < currentCalendarYear

  return (
    <div className="pb-24">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <h1 className="text-base font-bold text-[#330285]">My Profile</h1>
          <button
            type="button"
            onClick={() => supabase.auth.signOut()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 pt-5 space-y-5">
        {/* Student Identity Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-[#330285] text-white flex items-center justify-center shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {profile?.full_name || 'CozyGrad Student'}
              </h2>
              <p className="text-xs text-slate-500 flex items-center gap-1 truncate mt-0.5">
                <Mail className="w-3 h-3 shrink-0" />
                {session.user.email}
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-100">
            {isAdmin ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#330285] text-white">
                <BadgeCheck className="w-4 h-4" />
                CozyGrad Admin Account
              </div>
            ) : isAlumni ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                <ShieldAlert className="w-4 h-4" />
                Alumni Account (Posting Locked)
              </div>
            ) : profile?.is_verified ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <BadgeCheck className="w-4 h-4" />
                Verified Active Student (Class of {profile.grad_year})
              </div>
            ) : profile?.verification_status === 'pending' ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                <Clock className="w-4 h-4" />
                Verification Pending Review
              </div>
            ) : profile?.verification_status === 'rejected' ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                <XCircle className="w-4 h-4" />
                ID Rejected — Please Re-upload Below
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#f3effa] text-[#330285]">
                <GraduationCap className="w-4 h-4" />
                Unverified — Complete Academic Profile to Post
              </div>
            )}
          </div>
        </div>

        {/* Admin Verification Panel (Admin Only) */}
        {isAdmin && (
          <div className="bg-white rounded-2xl border-2 border-[#330285]/20 p-5 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-[#330285]">
              Admin: Pending ID Verifications ({pendingProfiles.length})
            </h3>
            {pendingProfiles.length === 0 ? (
              <p className="text-xs text-slate-500">No pending student IDs right now.</p>
            ) : (
              <div className="space-y-3">
                {pendingProfiles.map((p) => (
                  <div key={p.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.full_name}</p>
                      <p className="text-xs text-slate-600">{p.email}</p>
                      <p className="text-xs text-[#330285] font-medium mt-1">
                        {p.college_name} • {p.course} ({p.current_year}, Grad {p.grad_year})
                      </p>
                    </div>
                    {p.student_id_url && (
                      <a href={p.student_id_url} target="_blank" rel="noopener noreferrer">
                        <img
                          src={p.student_id_url}
                          alt="Student ID"
                          className="w-full h-32 object-cover rounded-lg border border-slate-200"
                        />
                      </a>
                    )}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAdminDecision(p.id, true)}
                        className="py-2 bg-emerald-600 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdminDecision(p.id, false)}
                        className="py-2 bg-red-600 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Academic Details & College ID Verification (Hidden for Admin, Collapsible when Pending/Verified) */}
        {!isAdmin && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Student Academic Details
                </h3>
                {!showForm && profile?.college_name && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    {profile.college_name} • {profile.course} ({profile.current_year}, Grad {profile.grad_year})
                  </p>
                )}
              </div>

              {(profile?.verification_status === 'pending' || profile?.is_verified) && (
                <button
                  type="button"
                  onClick={() => setShowForm(!showForm)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#330285] shrink-0 cursor-pointer"
                >
                  {showForm ? (
                    <>
                      Hide <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      Edit <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              )}
            </div>

            {saveMsg && (
              <div className="p-2.5 rounded-xl bg-[#f3effa] text-[#330285] text-xs font-medium">
                {saveMsg}
              </div>
            )}

            {showForm && (
              <form onSubmit={handleSaveVerification} className="space-y-3.5 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    College / University Name
                  </label>
                  <input
                    type="text"
                    required
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="e.g., Delhi Technological University"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Course / Branch
                  </label>
                  <input
                    type="text"
                    required
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    placeholder="e.g., B.Tech CSE"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Current Year
                    </label>
                    <select
                      value={currentYear}
                      onChange={(e) => setCurrentYear(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#330285]"
                    >
                      <option>1st Year</option>
                      <option>2nd Year</option>
                      <option>3rd Year</option>
                      <option>4th Year</option>
                      <option>Postgraduate</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Graduation Year
                    </label>
                    <input
                      type="number"
                      required
                      min="2020"
                      max="2035"
                      value={gradYear}
                      onChange={(e) => setGradYear(e.target.value)}
                      placeholder="e.g., 2028"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                    />
                  </div>
                </div>

                {gradYear && Number(gradYear) < currentCalendarYear && (
                  <p className="text-[11px] text-red-600">
                    Note: Graduation year is in the past—alumni accounts cannot post new listings.
                  </p>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    College ID Card Photo
                  </label>
                  {idPreview && (
                    <img
                      src={idPreview}
                      alt="College ID Preview"
                      className="w-full h-32 object-cover rounded-xl border border-slate-200 mb-2"
                    />
                  )}
                  <label className="flex items-center justify-center gap-2 py-2.5 px-3 border border-dashed border-[#330285]/40 rounded-xl text-xs font-semibold text-[#330285] bg-[#f3effa]/50 cursor-pointer hover:bg-[#f3effa]">
                    <Upload className="w-4 h-4" />
                    {idPreview ? 'Replace College ID Photo' : 'Upload College ID Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleIdFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {saving ? 'Submitting...' : 'Submit for Student Verification'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* My Posted Listings */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">
              My Posted Listings ({myListings.length})
            </h3>
            <button
              type="button"
              onClick={onGoToPost}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#330285] cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Add New
            </button>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 text-center py-6">Loading your listings...</p>
          ) : myListings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center">
              <Building2 className="w-8 h-8 text-[#330285]/30 mx-auto mb-2" />
              <p className="text-xs text-slate-500">
                You haven't posted any PG or flatmate listings yet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {myListings.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onSelectListing(item)}
                  className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-3 shadow-sm cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[#330285] bg-[#f3effa] px-2 py-0.5 rounded">
                      {item.category === 'PG' ? 'PG Room' : 'Flatmate'}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 truncate mt-1">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ₹{item.rent.toLocaleString('en-IN')}/mo • {item.distance_km} km
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleDeleteListing(e, item.id)}
                    className="p-2 rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer shrink-0"
                    aria-label="Delete listing"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}