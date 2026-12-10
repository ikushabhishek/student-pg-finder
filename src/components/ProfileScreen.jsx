import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'
import ConfirmModal from './ConfirmModal'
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
  Eye,
  X,
  ZoomIn,
  ZoomOut,
  UserPlus,
  UserMinus,
  Shield,
  ClipboardList,
  Search,
  Pencil,
} from 'lucide-react'

export default function ProfileScreen({
  session,
  onSelectListing,
  onEditListing,
  onGoToPost,
}) {
  const [profile, setProfile] = useState(null)
  const [myListings, setMyListings] = useState([])
  const [pendingProfiles, setPendingProfiles] = useState([])
  const [adminList, setAdminList] = useState([])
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

  // Edit Profile Modal states
  const [showEditModal, setShowEditModal] = useState(false)
  const [editName, setEditName] = useState('')
  const [avatarFile, setAvatarFile] = useState(null)
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')

  // In-app Admin Verification Modal states
  const [reviewStudent, setReviewStudent] = useState(null)
  const [reviewImageBlobUrl, setReviewImageBlobUrl] = useState(null)
  const [loadingImage, setLoadingImage] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)

  // Super Admin management states
  const [newAdminEmail, setNewAdminEmail] = useState('')
  const [adminActionMsg, setAdminActionMsg] = useState('')
  const [promotingAdmin, setPromotingAdmin] = useState(false)

  // Super Admin Paginated Activity Logs Modal states
  const [showLogsModal, setShowLogsModal] = useState(false)
  const [activityLogs, setActivityLogs] = useState([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsFilter, setLogsFilter] = useState('all')
  const [logsSearch, setLogsSearch] = useState('')
  const [hasMoreLogs, setHasMoreLogs] = useState(false)

  // Delete account error state
  const [deleteAccountError, setDeleteAccountError] = useState('')

  // Global Confirm Modal state
  const [confirmState, setConfirmState] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const LOGS_PAGE_SIZE = 20

  const isSuperAdmin = profile?.role === 'super_admin'
  const isAdmin = profile?.role === 'admin' || isSuperAdmin
  const currentCalendarYear = new Date().getFullYear()

  const extractStoragePath = (value) => {
    if (!value) return null
    const marker = '/student-ids/'
    if (value.includes(marker)) {
      return value.split(marker)[1]
    }
    return value
  }

  const extractPublicBucketPath = (url, bucketName) => {
    if (!url) return null
    const marker = `/storage/v1/object/public/${bucketName}/`
    const idx = url.indexOf(marker)
    if (idx !== -1) return decodeURIComponent(url.slice(idx + marker.length))
    return null
  }

  const loadPrivateIdBlob = async (storedValue) => {
    const path = extractStoragePath(storedValue)
    if (!path) return null
    const { data, error } = await supabase.storage
      .from('student-ids')
      .download(path)
    if (error || !data) return null
    return URL.createObjectURL(data)
  }

  const fetchData = async () => {
    setLoading(true)

    const [{ data: profileData }, { data: listingsData }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', session.user.id).single(),
      supabase
        .from('listings')
        .select('*, profiles(full_name, is_verified, avatar_url)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false }),
    ])

    if (profileData) {
      setProfile(profileData)
      setCollegeName(profileData.college_name || '')
      setCourse(profileData.course || '')
      setCurrentYear(profileData.current_year || '1st Year')
      setGradYear(profileData.grad_year ? String(profileData.grad_year) : '')

      if (profileData.student_id_url) {
        const blobUrl = await loadPrivateIdBlob(profileData.student_id_url)
        setIdPreview(blobUrl)
      } else {
        setIdPreview(null)
      }
    }

    if (listingsData) setMyListings(listingsData)

    const role = profileData?.role
    if (role === 'admin' || role === 'super_admin') {
      const { data: pendingData } = await supabase
        .from('profiles')
        .select('*')
        .eq('verification_status', 'pending')
        .order('created_at', { ascending: false })
      if (pendingData) setPendingProfiles(pendingData)
    }

    if (role === 'super_admin') {
      const { data: adminsData } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'admin')
        .order('created_at', { ascending: false })
      if (adminsData) setAdminList(adminsData)
    }

    setLoading(false)
  }

  useEffect(() => {
    fetchData()
  }, [session.user.id])

  const fetchLogs = async (reset = true, filterOverride = logsFilter, searchOverride = logsSearch) => {
    setLogsLoading(true)
    const offset = reset ? 0 : activityLogs.length

    let query = supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .range(offset, offset + LOGS_PAGE_SIZE - 1)

    if (filterOverride !== 'all') {
      query = query.eq('action', filterOverride)
    }

    if (searchOverride.trim()) {
      const q = searchOverride.trim()
      query = query.or(`listing_title.ilike.%${q}%,user_email.ilike.%${q}%`)
    }

    const { data, error } = await query
    if (!error && data) {
      setActivityLogs((prev) => (reset ? data : [...prev, ...data]))
      setHasMoreLogs(data.length === LOGS_PAGE_SIZE)
    }
    setLogsLoading(false)
  }

  const openLogsModal = () => {
    setShowLogsModal(true)
    fetchLogs(true, logsFilter, logsSearch)
  }

  const openEditModal = () => {
    setEditName(profile?.full_name || '')
    setAvatarPreview(profile?.avatar_url || null)
    setAvatarFile(null)
    setEditError('')
    setShowEditModal(true)
  }

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
  }

  const executeSaveProfileEdit = async () => {
    setEditError('')
    setSavingEdit(true)

    try {
      let newAvatarUrl = profile?.avatar_url || null

      if (avatarFile) {
        const cleanName = avatarFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const filePath = `${session.user.id}/${Date.now()}-${cleanName}`

        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(filePath, avatarFile)
        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(filePath)
        newAvatarUrl = urlData.publicUrl
      }

      const updatePayload = {
        full_name: editName.trim(),
        avatar_url: newAvatarUrl,
      }

      if (!isAdmin) {
        updatePayload.is_verified = false
        if (profile?.is_verified || profile?.verification_status === 'verified') {
          updatePayload.verification_status = 'pending'
        } else {
          updatePayload.verification_status =
            profile?.verification_status || 'unverified'
        }
      }

      const { error } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', session.user.id)

      if (error) throw error

      setShowEditModal(false)
      if (!isAdmin && profile?.is_verified) {
        setSaveMsg(
          'Profile updated! Since you changed your profile details, an admin will re-verify your badge shortly.'
        )
      }
      fetchData()
    } catch (err) {
      setEditError(err.message || 'Could not update profile.')
    } finally {
      setSavingEdit(false)
    }
  }

  const handleSaveProfileEdit = (e) => {
    e.preventDefault()
    if (!editName.trim()) {
      setEditError('Full name cannot be empty.')
      return
    }

    setConfirmState({
      title: !isAdmin && profile?.is_verified
        ? 'Update profile & re-verify?'
        : 'Save profile changes?',
      message: !isAdmin && profile?.is_verified
        ? 'Changing your name or profile picture will pause your Verified Student badge until an admin re-approves it.'
        : 'Are you sure you want to update your profile name and picture?',
      confirmText: 'Save Changes',
      variant: 'primary',
      onConfirm: async () => {
        setConfirmLoading(true)
        await executeSaveProfileEdit()
        setConfirmLoading(false)
        setConfirmState(null)
      },
    })
  }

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
      let storedPath = extractStoragePath(profile?.student_id_url)

      if (idFile) {
        const cleanName = idFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const filePath = `${session.user.id}/${Date.now()}-${cleanName}`

        const { error: uploadError } = await supabase.storage
          .from('student-ids')
          .upload(filePath, idFile)
        if (uploadError) throw uploadError

        storedPath = filePath
      }

      if (!storedPath) {
        throw new Error('Please upload a photo of your College ID card.')
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          college_name: collegeName.trim(),
          course: course.trim(),
          current_year: currentYear,
          grad_year: Number(gradYear),
          student_id_url: storedPath,
          verification_status: 'pending',
          is_verified: false,
        })
        .eq('id', session.user.id)

      if (error) throw error

      setSaveMsg(
        "Your College ID has been submitted and is currently under review. You'll be able to post listings once an admin approves it."
      )
      setIdFile(null)
      fetchData()
    } catch (err) {
      setSaveMsg(err.message || 'Could not save details. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const openReviewModal = async (student) => {
    setReviewStudent(student)
    setReviewImageBlobUrl(null)
    setZoomLevel(1)
    setLoadingImage(true)

    const blobUrl = await loadPrivateIdBlob(student.student_id_url)
    setReviewImageBlobUrl(blobUrl)
    setLoadingImage(false)
  }

  const closeReviewModal = () => {
    if (reviewImageBlobUrl) {
      URL.revokeObjectURL(reviewImageBlobUrl)
    }
    setReviewStudent(null)
    setReviewImageBlobUrl(null)
    setZoomLevel(1)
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
      closeReviewModal()
      if (targetUserId === session.user.id) fetchData()
    }
  }

  const handleMakeAdmin = async (e) => {
    e.preventDefault()
    setAdminActionMsg('')
    setPromotingAdmin(true)

    try {
      const cleanEmail = newAdminEmail.trim().toLowerCase()
      const { data: targetUser, error: findError } = await supabase
        .from('profiles')
        .select('*')
        .ilike('email', cleanEmail)
        .single()

      if (findError || !targetUser) {
        throw new Error('No registered user found with that email. Ask them to sign up first.')
      }

      if (targetUser.role === 'admin' || targetUser.role === 'super_admin') {
        throw new Error('This user already has Admin privileges.')
      }

      const { data: updatedUser, error: updateError } = await supabase
        .from('profiles')
        .update({
          role: 'admin',
          is_verified: true,
          verification_status: 'verified',
        })
        .eq('id', targetUser.id)
        .select()
        .single()

      if (updateError) throw updateError

      setAdminList((prev) => [updatedUser, ...prev])
      setAdminActionMsg(`Success! ${targetUser.email} is now a CozyGrad Admin.`)
      setNewAdminEmail('')
    } catch (err) {
      setAdminActionMsg(err.message || 'Could not promote user.')
    } finally {
      setPromotingAdmin(false)
    }
  }

  const handleRemoveAdmin = (targetAdmin) => {
    setConfirmState({
      title: 'Remove Admin Access?',
      message: `${targetAdmin.full_name} (${targetAdmin.email}) will be reverted to a regular student account.`,
      confirmText: 'Remove Admin',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmLoading(true)
        setAdminActionMsg('')
        const { error } = await supabase
          .from('profiles')
          .update({ role: 'student' })
          .eq('id', targetAdmin.id)

        if (!error) {
          setAdminList((prev) => prev.filter((a) => a.id !== targetAdmin.id))
          setAdminActionMsg(`Removed Admin access from ${targetAdmin.email}.`)
        }
        setConfirmLoading(false)
        setConfirmState(null)
      },
    })
  }

  const handleDeleteListing = (e, item) => {
    e.stopPropagation()
    setConfirmState({
      title: 'Delete this listing?',
      message: `"${item.title}" will be permanently deleted from CozyGrad. This cannot be undone.`,
      confirmText: 'Delete Listing',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmLoading(true)
        const { error } = await supabase.from('listings').delete().eq('id', item.id)
        if (!error) {
          setMyListings((prev) => prev.filter((l) => l.id !== item.id))
          await supabase.from('activity_logs').insert({
            user_id: session.user.id,
            user_email: session.user.email,
            action: 'deleted',
            listing_id: item.id,
            listing_title: item.title,
          })
        }
        setConfirmLoading(false)
        setConfirmState(null)
      },
    })
  }

  const handleSignOutClick = () => {
    setConfirmState({
      title: 'Sign out of CozyGrad?',
      message: 'You will need to sign back in to message students, view saved stays, or post listings.',
      confirmText: 'Sign Out',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmLoading(true)
        await supabase.auth.signOut()
        setConfirmLoading(false)
        setConfirmState(null)
      },
    })
  }

  const executeDeleteAccount = async () => {
    setDeleteAccountError('')
    try {
      // 1. Clean up private student ID file
      const studentIdPath = extractStoragePath(profile?.student_id_url)
      if (studentIdPath) {
        await supabase.storage.from('student-ids').remove([studentIdPath])
      }

      // 2. Clean up profile avatar
      const avatarPath = extractPublicBucketPath(profile?.avatar_url, 'avatars')
      if (avatarPath) {
        await supabase.storage.from('avatars').remove([avatarPath])
      }

      // 3. Clean up all uploaded listing photos owned by this user
      const listingImagePaths = []
      ;(myListings || []).forEach((listing) => {
        const urls =
          listing.images && listing.images.length > 0
            ? listing.images
            : listing.image_url
            ? [listing.image_url]
            : []
        urls.forEach((u) => {
          const p = extractPublicBucketPath(u, 'listing-images')
          if (p) listingImagePaths.push(p)
        })
      })
      if (listingImagePaths.length > 0) {
        await supabase.storage.from('listing-images').remove(listingImagePaths)
      }

      // 4. Delete database rows and auth user via SECURITY DEFINER RPC
      const { error } = await supabase.rpc('delete_my_account')
      if (error) throw error

      // 5. Sign out locally and redirect to home
      await supabase.auth.signOut()
      window.location.href = '/'
    } catch (err) {
      setDeleteAccountError(
        err.message || 'Could not delete account. Please try again.'
      )
    }
  }

  const handleDeleteAccountClick = () => {
    setDeleteAccountError('')
    setConfirmState({
      title: 'Delete Account Permanently?',
      message:
        'This will permanently erase your profile, posted listings, saved shortlist, messages, and uploaded photos. This action cannot be undone.',
      confirmText: 'Delete Account',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmLoading(true)
        await executeDeleteAccount()
        setConfirmLoading(false)
        setConfirmState(null)
      },
    })
  }

  const isAlumni =
    profile?.grad_year && Number(profile.grad_year) < currentCalendarYear

  const canSubmitVerification =
    !profile?.verification_status ||
    profile.verification_status === 'unverified' ||
    profile.verification_status === 'rejected'

  return (
    <div className="pb-24 md:pb-12">
      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <h1 className="text-base font-bold text-[#330285]">My Profile</h1>
          <button
            type="button"
            onClick={handleSignOutClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-md md:max-w-5xl mx-auto px-4 pt-5 md:pt-8">
        {/* Desktop Page Header */}
        <div className="hidden md:flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-[#330285]">My Profile</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Manage your student verification, account details, and listings
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOutClick}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition cursor-pointer shadow-xs"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 items-start">
          {/* Left Column: Identity Card + Academic Details + Danger Zone */}
          <div className="md:col-span-5 space-y-5">
            {/* Student Identity Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-full bg-[#330285] text-white flex items-center justify-center shrink-0 overflow-hidden border border-[#330285]/20">
                    {profile?.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt={profile.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-6 h-6" />
                    )}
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

                <button
                  type="button"
                  onClick={openEditModal}
                  className="px-2.5 py-1.5 rounded-lg bg-[#f3effa] hover:bg-[#e7def7] text-[#330285] text-xs font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  Edit
                </button>
              </div>

              <div className="mt-4 pt-3.5 border-t border-slate-100">
                {isSuperAdmin ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#330285] text-amber-300">
                    <Shield className="w-4 h-4" />
                    CozyGrad Super Admin
                  </div>
                ) : isAdmin ? (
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
                    Your College ID is under review
                  </div>
                ) : profile?.verification_status === 'rejected' ? (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                    <XCircle className="w-4 h-4" />
                    Verification Declined — Please Re-upload ID
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#f3effa] text-[#330285]">
                    <GraduationCap className="w-4 h-4" />
                    Verify your College ID to unlock posting
                  </div>
                )}
              </div>
            </div>

            {/* Academic Details & Verification */}
            {!isAdmin && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Student Academic Details
                  </h3>
                  {!canSubmitVerification && profile?.college_name && (
                    <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                      <p><span className="font-semibold">College:</span> {profile.college_name}</p>
                      <p><span className="font-semibold">Course:</span> {profile.course}</p>
                      <p><span className="font-semibold">Year:</span> {profile.current_year} (Graduating {profile.grad_year})</p>
                    </div>
                  )}
                </div>

                {saveMsg && (
                  <div className="p-3 rounded-xl bg-[#f3effa] text-[#330285] text-xs font-medium leading-relaxed">
                    {saveMsg}
                  </div>
                )}

                {canSubmitVerification && (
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
                          onContextMenu={(e) => e.preventDefault()}
                          draggable={false}
                          className="w-full h-32 object-cover rounded-xl border border-slate-200 mb-2 select-none"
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

            {/* Danger Zone: Permanent Account Deletion */}
            <div className="bg-white rounded-2xl border border-red-200/80 p-5 shadow-sm space-y-3">
              <div>
                <h3 className="text-sm font-bold text-red-700 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  Danger Zone
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Permanently delete your CozyGrad account along with your profile, listings, shortlist, messages, and uploaded photos.
                </p>
              </div>

              {deleteAccountError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {deleteAccountError}
                </div>
              )}

              <button
                type="button"
                onClick={handleDeleteAccountClick}
                className="w-full py-2.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Account Permanently
              </button>
            </div>
          </div>

          {/* Right Column: Admin Panels + My Posted Listings */}
          <div className="md:col-span-7 space-y-5">
            {/* Admin Verification Panel */}
            {isAdmin && (
              <div className="bg-white rounded-2xl border-2 border-[#330285]/20 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-bold text-[#330285]">
                  Admin: Pending ID Verifications ({pendingProfiles.length})
                </h3>
                {pendingProfiles.length === 0 ? (
                  <p className="text-xs text-slate-500">No pending student IDs right now.</p>
                ) : (
                  <div className="space-y-2.5">
                    {pendingProfiles.map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{p.full_name}</p>
                          <p className="text-xs text-slate-600 truncate">{p.college_name}</p>
                          <p className="text-[11px] text-[#330285] font-medium mt-0.5">
                            {p.course} • Grad {p.grad_year}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openReviewModal(p)}
                          className="px-3 py-2 bg-[#330285] hover:bg-[#260166] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Review
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Super Admin Only: Manage Admins & Activity Logs Button */}
            {isSuperAdmin && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <UserPlus className="w-4 h-4 text-[#330285]" />
                      Super Admin Controls
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Manage admins and audit listing history.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openLogsModal}
                    className="px-3 py-1.5 bg-[#f3effa] hover:bg-[#e7def7] text-[#330285] text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    View Logs
                  </button>
                </div>

                {adminActionMsg && (
                  <div className="p-2.5 rounded-xl bg-[#f3effa] text-[#330285] text-xs font-medium">
                    {adminActionMsg}
                  </div>
                )}

                <form onSubmit={handleMakeAdmin} className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="e.g., teammate@college.ac.in"
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                  />
                  <button
                    type="submit"
                    disabled={promotingAdmin}
                    className="px-3.5 py-2 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white text-xs font-semibold rounded-xl shrink-0 cursor-pointer"
                  >
                    {promotingAdmin ? 'Saving...' : 'Make Admin'}
                  </button>
                </form>

                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    Current Admins ({adminList.length})
                  </p>
                  {adminList.length === 0 ? (
                    <p className="text-xs text-slate-500">No additional admins added yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {adminList.map((admin) => (
                        <div
                          key={admin.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {admin.full_name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">{admin.email}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveAdmin(admin)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* My Posted Listings */}
            <div className="md:bg-white md:rounded-2xl md:border md:border-slate-200 md:p-5 md:shadow-sm">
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
                <div className="bg-white md:bg-slate-50 rounded-2xl border border-slate-200 p-6 text-center">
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
                      className="bg-white md:bg-slate-50/70 rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-3 shadow-sm md:shadow-none hover:border-[#330285]/30 transition cursor-pointer"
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

                      <div className="flex items-center gap-1 shrink-0">
                        {onEditListing && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onEditListing(item)
                            }}
                            className="p-2 rounded-xl text-slate-400 hover:bg-[#f3effa] hover:text-[#330285] transition cursor-pointer"
                            aria-label="Edit listing"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteListing(e, item)}
                          className="p-2 rounded-xl text-slate-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
                          aria-label="Delete listing"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#330285]">Edit Profile</h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfileEdit} className="p-5 space-y-4">
              {editError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                  {editError}
                </div>
              )}

              {!isAdmin && profile?.is_verified && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
                  <strong>Heads up:</strong> Changing your name or profile picture will pause your Verified Student badge until an admin re-approves it.
                </div>
              )}

              <div className="flex flex-col items-center gap-2.5">
                <div className="w-20 h-20 rounded-full bg-[#330285] text-white flex items-center justify-center overflow-hidden border-2 border-[#330285]/20">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Profile Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-9 h-9" />
                  )}
                </div>
                <label className="px-3 py-1.5 rounded-lg bg-[#f3effa] hover:bg-[#e7def7] text-[#330285] text-xs font-semibold cursor-pointer">
                  Change Profile Picture
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                />
              </div>

              <button
                type="submit"
                disabled={savingEdit}
                className="w-full py-2.5 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* In-App Admin Verification Detail Modal */}
      {reviewStudent && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md md:max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between z-10">
              <h3 className="text-sm font-bold text-[#330285]">
                Student Verification Details
              </h3>
              <button
                type="button"
                onClick={closeReviewModal}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
                <div className="flex items-center gap-3 pb-2 mb-2 border-b border-slate-200">
                  <div className="w-10 h-10 rounded-full bg-[#330285] text-white flex items-center justify-center overflow-hidden shrink-0">
                    {reviewStudent.avatar_url ? (
                      <img
                        src={reviewStudent.avatar_url}
                        alt={reviewStudent.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{reviewStudent.full_name}</p>
                    <p className="text-slate-500 truncate">{reviewStudent.email}</p>
                  </div>
                </div>
                <p><span className="font-semibold text-slate-900">College:</span> {reviewStudent.college_name}</p>
                <p><span className="font-semibold text-slate-900">Course:</span> {reviewStudent.course}</p>
                <p><span className="font-semibold text-slate-900">Year:</span> {reviewStudent.current_year}</p>
                <p><span className="font-semibold text-slate-900">Graduation Year:</span> {reviewStudent.grad_year}</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Uploaded College ID Card
                  </p>
                  {reviewImageBlobUrl && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setZoomLevel((z) => Math.max(1, z - 0.5))}
                        disabled={zoomLevel <= 1}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 cursor-pointer"
                        aria-label="Zoom out"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomLevel(1)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                      >
                        {Math.round(zoomLevel * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomLevel((z) => Math.min(3, z + 0.5))}
                        disabled={zoomLevel >= 3}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 cursor-pointer"
                        aria-label="Zoom in"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-auto max-h-80 min-h-48 flex items-center justify-center">
                  {loadingImage ? (
                    <span className="text-xs text-slate-500">Loading ID securely...</span>
                  ) : reviewImageBlobUrl ? (
                    <img
                      src={reviewImageBlobUrl}
                      alt="Student College ID"
                      onContextMenu={(e) => e.preventDefault()}
                      draggable={false}
                      style={{ width: `${zoomLevel * 100}%`, maxWidth: 'none' }}
                      className="object-contain select-none transition-all duration-150"
                    />
                  ) : (
                    <span className="text-xs text-red-600">Could not load ID image.</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleAdminDecision(reviewStudent.id, true)}
                  className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve Student
                </button>
                <button
                  type="button"
                  onClick={() => handleAdminDecision(reviewStudent.id, false)}
                  className="py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" /> Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Paginated Activity Logs Modal */}
      {showLogsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md md:max-w-2xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
            <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#330285]">
                Listing Activity Logs
              </h3>
              <button
                type="button"
                onClick={() => setShowLogsModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close logs"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 space-y-2.5 bg-slate-50">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={logsSearch}
                  onChange={(e) => {
                    const val = e.target.value
                    setLogsSearch(val)
                    fetchLogs(true, logsFilter, val)
                  }}
                  placeholder="Search by listing title or user email..."
                  className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {['all', 'published', 'edited', 'deleted'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => {
                      setLogsFilter(f)
                      fetchLogs(true, f, logsSearch)
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize cursor-pointer ${
                      logsFilter === f
                        ? 'bg-[#330285] text-white'
                        : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {activityLogs.length === 0 && !logsLoading ? (
                <p className="text-xs text-slate-500 text-center py-8">
                  No matching activity logs found.
                </p>
              ) : (
                activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {log.listing_title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{log.user_email}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold uppercase text-[10px] ${
                          log.action === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : log.action === 'edited'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {log.action}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(log.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))
              )}

              {hasMoreLogs && (
                <button
                  type="button"
                  onClick={() => fetchLogs(false, logsFilter, logsSearch)}
                  disabled={logsLoading}
                  className="w-full py-2 mt-2 bg-[#f3effa] hover:bg-[#e7def7] text-[#330285] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {logsLoading ? 'Loading...' : 'Load More Logs'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Branded Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmText={confirmState?.confirmText}
        variant={confirmState?.variant}
        loading={confirmLoading}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => {
          if (!confirmLoading) setConfirmState(null)
        }}
      />
    </div>
  )
}