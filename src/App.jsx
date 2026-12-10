import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import AuthScreen from './components/AuthScreen'
import BrowseFeed from './components/BrowseFeed'
import ListingDetails from './components/ListingDetails'
import PostListing from './components/PostListing'
import ChatScreen from './components/ChatScreen'
import SavedShortlist from './components/SavedShortlist'
import ProfileScreen from './components/ProfileScreen'
import BottomNav from './components/BottomNav'
import LoadingScreen from './components/LoadingScreen'
import PasswordStrength, { isPasswordStrong } from './components/PasswordStrength'
import { Lock, Eye, EyeOff } from 'lucide-react'

const VALID_TABS = ['home', 'post', 'chats', 'saved', 'profile']

function getUrlState() {
  const params = new URLSearchParams(window.location.search)
  const tabParam = params.get('tab')
  const listingId = params.get('listing')
  return {
    tab: VALID_TABS.includes(tabParam) ? tabParam : 'home',
    listingId: listingId || null,
  }
}

export default function App() {
  const initialUrl = getUrlState()

  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState(initialUrl.tab)
  const [selectedListing, setSelectedListing] = useState(null)
  const [editingListing, setEditingListing] = useState(null)
  const [showAuthForGuest, setShowAuthForGuest] = useState(false)
  const [activeChat, setActiveChat] = useState(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [savedListings, setSavedListings] = useState([])

  // Password reset states
  const [isResettingPassword, setIsResettingPassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPass, setShowNewPass] = useState(false)
  const [showConfirmPass, setShowConfirmPass] = useState(false)
  const [resetMsg, setResetMsg] = useState('')

  const ensureProfile = async (user) => {
    if (!user) return
    try {
      await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name: user.user_metadata?.full_name || 'CozyGrad Student',
          email: user.email,
          is_verified: false,
          verification_status: 'unverified',
        },
        { onConflict: 'id', ignoreDuplicates: true }
      )
      // Automatically reactivate if the user logs back in within the 30-day window
      await supabase.rpc('reactivate_my_account')
    } catch (err) {
      console.error('Error ensuring or reactivating profile:', err)
    }
  }

  const fetchUnreadCount = async (userId) => {
    if (!userId) return
    const { count } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('is_read', false)
    if (typeof count === 'number') setUnreadCount(count)
  }

  const fetchSavedListings = async (userId) => {
    if (!userId) {
      setSavedListings([])
      return
    }

    const cacheKey = `cozygrad_saved_${userId}`

    try {
      const cached = localStorage.getItem(cacheKey)
      setSavedListings(cached ? JSON.parse(cached) : [])
    } catch {
      setSavedListings([])
    }

    const { data, error } = await supabase
      .from('saved_listings')
      .select('listing_id, listings(*, profiles(full_name, is_verified, avatar_url))')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    if (!error && data) {
      const synced = data.map((row) => row.listings).filter(Boolean)
      setSavedListings(synced)
      localStorage.setItem(cacheKey, JSON.stringify(synced))
    }
  }

  const fetchListingById = async (listingId) => {
    if (!listingId) {
      setSelectedListing(null)
      return
    }
    const { data, error } = await supabase
      .from('listings')
      .select('*, profiles(full_name, is_verified, avatar_url)')
      .eq('id', listingId)
      .single()

    if (!error && data) {
      setSelectedListing(data)
    } else {
      setSelectedListing(null)
    }
  }

  useEffect(() => {
    const init = async () => {
      const [{ data: { session } }] = await Promise.all([
        supabase.auth.getSession(),
        initialUrl.listingId ? fetchListingById(initialUrl.listingId) : Promise.resolve(),
      ])

      if (session?.user) {
        await ensureProfile(session.user)
        fetchUnreadCount(session.user.id)
        fetchSavedListings(session.user.id)
      }
      setSession(session)
      setLoading(false)
    }

    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsResettingPassword(true)
      }
      if (session?.user) {
        setShowAuthForGuest(false)
        await ensureProfile(session.user)
        fetchUnreadCount(session.user.id)
        fetchSavedListings(session.user.id)
      } else {
        setSavedListings([])
        setUnreadCount(0)
        setActiveChat(null)
        setEditingListing(null)
      }
      setSession(session)
    })

    const handlePopState = () => {
      const urlState = getUrlState()
      setActiveTab(urlState.tab)
      setActiveChat(null)
      setEditingListing(null)
      setShowAuthForGuest(false)
      if (urlState.listingId) {
        fetchListingById(urlState.listingId)
      } else {
        setSelectedListing(null)
      }
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      subscription.unsubscribe()
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const navigateToTab = (tab) => {
    setSelectedListing(null)
    setActiveChat(null)
    setEditingListing(null)
    setActiveTab(tab)
    const nextUrl = tab === 'home' ? '/' : `/?tab=${tab}`
    window.history.pushState({}, '', nextUrl)
  }

  const openListing = (listing) => {
    setSelectedListing(listing)
    setShowAuthForGuest(false)
    window.history.pushState({}, '', `/?listing=${listing.id}`)
  }

  const closeListing = () => {
    setSelectedListing(null)
    const nextUrl = activeTab === 'home' ? '/' : `/?tab=${activeTab}`
    window.history.pushState({}, '', nextUrl)
  }

  const handleEditListing = (listing) => {
    setSelectedListing(null)
    setActiveChat(null)
    setEditingListing(listing)
    setActiveTab('post')
    window.history.pushState({}, '', '/?tab=post')
  }

  const handleUpdatePassword = async (e) => {
    e.preventDefault()
    setResetMsg('')

    if (!isPasswordStrong(newPassword)) {
      setResetMsg('Please meet all password strength requirements.')
      return
    }
    if (newPassword !== confirmPassword) {
      setResetMsg('Passwords do not match. Please re-enter carefully.')
      return
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) {
      setResetMsg(error.message)
    } else {
      setIsResettingPassword(false)
      setNewPassword('')
      setConfirmPassword('')
      setResetMsg('')
    }
  }

  const handleToggleSave = async (listing) => {
    if (!session?.user) {
      setShowAuthForGuest(true)
      return
    }
    const userId = session.user.id
    const cacheKey = `cozygrad_saved_${userId}`
    const exists = savedListings.some((item) => item.id === listing.id)

    const updated = exists
      ? savedListings.filter((item) => item.id !== listing.id)
      : [listing, ...savedListings]

    setSavedListings(updated)
    localStorage.setItem(cacheKey, JSON.stringify(updated))

    if (exists) {
      await supabase
        .from('saved_listings')
        .delete()
        .eq('user_id', userId)
        .eq('listing_id', listing.id)
    } else {
      await supabase
        .from('saved_listings')
        .upsert({ user_id: userId, listing_id: listing.id })
    }
  }

  const handleStartChat = (listing) => {
    if (!session?.user) {
      setShowAuthForGuest(true)
      return
    }
    setSelectedListing(null)
    setActiveTab('chats')
    window.history.pushState({}, '', '/?tab=chats')
    setActiveChat({
      listing: { id: listing.id, title: listing.title, rent: listing.rent },
      otherUser: {
        id: listing.user_id,
        full_name: listing.profiles?.full_name || 'CozyGrad Student',
        is_verified: listing.profiles?.is_verified || false,
        avatar_url: listing.profiles?.avatar_url || null,
      },
    })
  }

  if (loading) {
    return <LoadingScreen />
  }

  if (isResettingPassword) {
    return (
      <div className="h-dvh w-full overflow-hidden bg-[#f7f5fc] flex items-center justify-center px-5">
        <div className="bg-white rounded-2xl shadow-sm border border-[#330285]/10 p-6 w-full max-w-md">
          <h2 className="text-lg font-bold text-[#330285] mb-1">Set New Password</h2>
          <p className="text-xs text-slate-500 mb-4">
            Create a strong password for your CozyGrad account.
          </p>

          {resetMsg && (
            <div className="mb-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {resetMsg}
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showNewPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass(!showNewPass)}
                  className="absolute right-3 top-3 text-slate-400 cursor-pointer"
                  aria-label="Toggle new password visibility"
                >
                  {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordStrength password={newPassword} />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass(!showConfirmPass)}
                  className="absolute right-3 top-3 text-slate-400 cursor-pointer"
                  aria-label="Toggle confirm password visibility"
                >
                  {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {confirmPassword && newPassword !== confirmPassword && (
                <p className="text-[11px] text-red-600 mt-1">Passwords do not match yet.</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#330285] hover:bg-[#260166] text-white font-semibold text-sm rounded-xl cursor-pointer"
            >
              Save New Password
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (!session && selectedListing && !showAuthForGuest) {
    return (
      <ListingDetails
        listing={selectedListing}
        currentUserId={null}
        isSaved={false}
        onToggleSave={() => setShowAuthForGuest(true)}
        onStartChat={() => setShowAuthForGuest(true)}
        onBack={() => setShowAuthForGuest(true)}
      />
    )
  }

  if (!session) {
    return <AuthScreen />
  }

  if (selectedListing) {
    return (
      <ListingDetails
        listing={selectedListing}
        currentUserId={session.user.id}
        isSaved={savedListings.some((item) => item.id === selectedListing.id)}
        onToggleSave={handleToggleSave}
        onStartChat={handleStartChat}
        onEditListing={handleEditListing}
        onBack={closeListing}
      />
    )
  }

  if (activeChat) {
    return (
      <ChatScreen
        session={session}
        activeChat={activeChat}
        onSelectChat={setActiveChat}
        onClearChat={() => setActiveChat(null)}
        onUnreadChange={setUnreadCount}
      />
    )
  }

  return (
    <div className="min-h-screen bg-[#f7f5fc]">
      <BottomNav
        activeTab={activeTab}
        setActiveTab={navigateToTab}
        savedCount={savedListings.length}
        unreadCount={unreadCount}
      />

      {activeTab === 'home' && (
        <BrowseFeed
          savedListings={savedListings}
          onToggleSave={handleToggleSave}
          onSelectListing={openListing}
          onGoToPost={() => navigateToTab('post')}
        />
      )}

      {activeTab === 'post' && (
        <PostListing
          session={session}
          editingListing={editingListing}
          onPostSuccess={(savedListing) => {
            const wasEditing = Boolean(editingListing)
            setEditingListing(null)
            if (wasEditing && savedListing) {
              openListing(savedListing)
            } else {
              navigateToTab('home')
            }
          }}
          onCancelEdit={() => {
            setEditingListing(null)
            navigateToTab('profile')
          }}
          onGoToProfile={() => navigateToTab('profile')}
        />
      )}

      {activeTab === 'chats' && (
        <ChatScreen
          session={session}
          activeChat={null}
          onSelectChat={setActiveChat}
          onClearChat={() => setActiveChat(null)}
          onUnreadChange={setUnreadCount}
        />
      )}

      {activeTab === 'saved' && (
        <SavedShortlist
          savedListings={savedListings}
          onToggleSave={handleToggleSave}
          onSelectListing={openListing}
          onGoToHome={() => navigateToTab('home')}
        />
      )}

      {activeTab === 'profile' && (
        <ProfileScreen
          session={session}
          onSelectListing={openListing}
          onEditListing={handleEditListing}
          onGoToPost={() => navigateToTab('post')}
        />
      )}
    </div>
  )
}