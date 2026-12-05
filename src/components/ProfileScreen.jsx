import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import { User, BadgeCheck, LogOut, Trash2, Building2, PlusCircle, Mail } from 'lucide-react'

export default function ProfileScreen({ session, onSelectListing, onGoToPost }) {
  const [profile, setProfile] = useState(null)
  const [myListings, setMyListings] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchProfileAndListings = async () => {
    setLoading(true)

    const [{ data: profileData }, { data: listingsData }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', session.user.id).single(),
      supabase
        .from('listings')
        .select('*, profiles(full_name, is_verified)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }),
    ])

    if (profileData) setProfile(profileData)
    if (listingsData) setMyListings(listingsData)
    setLoading(false)
  }

  useEffect(() => {
    fetchProfileAndListings()
  }, [session.user.id])

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    const { error } = await supabase.from('listings').delete().eq('id', id)
    if (!error) {
      setMyListings((prev) => prev.filter((item) => item.id !== id))
    }
  }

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
            {profile?.is_verified ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <BadgeCheck className="w-4 h-4" />
                Verified Student Account
              </div>
            ) : (
              <p className="text-xs text-slate-600 bg-[#f3effa] px-3 py-2 rounded-xl">
                Standard Account — sign up with a <strong>.ac.in</strong> or <strong>.edu</strong> email to earn a Verified Student badge.
              </p>
            )}
          </div>
        </div>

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
                    onClick={(e) => handleDelete(e, item.id)}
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