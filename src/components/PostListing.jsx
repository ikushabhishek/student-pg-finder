import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import { parseCoordsFromMapsInput } from '../utils/distance'
import {
    Upload,
    X,
    CheckCircle2,
    Lock,
    Clock,
    ShieldAlert,
    MapPin,
    ArrowLeft,
    Navigation,
    Loader2,
    ExternalLink,
    Bold,
    Italic,
    List,
    ListOrdered,
    Heading2,
    FileText,
    Eraser,
} from 'lucide-react'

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

const MAX_FILES = 15
const MAX_TOTAL_BYTES = 20 * 1024 * 1024 // 20 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

const FULL_RULES_TEMPLATE_HTML = `<h3>Electricity &amp; Water Bill</h3><ul><li><strong>Electricity:</strong> Separate meter / ₹ per unit (or included)</li><li><strong>Water:</strong> Included in monthly rent</li></ul><h3>Food &amp; Mess Timings</h3><ul><li><strong>Breakfast:</strong> 8:00 AM – 9:30 AM</li><li><strong>Lunch / Tiffin:</strong> 1:00 PM – 2:30 PM</li><li><strong>Dinner:</strong> 8:00 PM – 9:30 PM</li></ul><h3>Rent &amp; Leaving Rules</h3><ul><li><strong>Rent Due Date:</strong> 1st to 5th of every month</li><li><strong>Security Deposit:</strong> 1 month rent (refundable on exit)</li><li><strong>Notice Period:</strong> 30 days prior notice required before leaving</li></ul><h3>Gate &amp; General Rules</h3><ul><li><strong>Gate Closing / Curfew:</strong> Mention timing or 24/7 entry</li><li><strong>Visitors / Guests:</strong> Mention allowed hours or restrictions</li></ul>`

const SECTION_SNIPPETS = [
    {
        label: '+ Electricity & Water',
        html: `<h3>Electricity &amp; Water Bill</h3><ul><li><strong>Electricity:</strong> </li><li><strong>Water:</strong> </li></ul>`,
    },
    {
        label: '+ Food Timings',
        html: `<h3>Food &amp; Mess Timings</h3><ul><li><strong>Breakfast:</strong> </li><li><strong>Dinner:</strong> </li></ul>`,
    },
    {
        label: '+ Rent & Leaving Rules',
        html: `<h3>Rent &amp; Leaving Rules</h3><ul><li><strong>Rent Due Date:</strong> </li><li><strong>Notice Period:</strong> </li><li><strong>Security Deposit:</strong> </li></ul>`,
    },
]

const ALLOWED_TAGS_SET = new Set([
    'H3',
    'P',
    'DIV',
    'BR',
    'STRONG',
    'B',
    'EM',
    'I',
    'UL',
    'OL',
    'LI',
])

const sanitizeRichHtml = (rawHtml) => {
    if (!rawHtml) return ''
    const parser = new DOMParser()
    const doc = parser.parseFromString(rawHtml, 'text/html')

    const cleanNode = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            return node.textContent
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return ''

        const tag = node.tagName.toUpperCase()
        const inner = Array.from(node.childNodes).map(cleanNode).join('')

        if (!ALLOWED_TAGS_SET.has(tag)) return inner
        if (tag === 'BR') return '<br>'

        const normalizedTag =
            tag === 'B'
                ? 'strong'
                : tag === 'I'
                ? 'em'
                : tag === 'DIV'
                ? 'p'
                : tag.toLowerCase()

        return `<${normalizedTag}>${inner}</${normalizedTag}>`
    }

    return Array.from(doc.body.childNodes).map(cleanNode).join('').trim()
}

const getPlainTextLength = (rawHtml) => {
    if (!rawHtml) return 0
    const parser = new DOMParser()
    const doc = parser.parseFromString(rawHtml, 'text/html')
    return (doc.body.textContent || '').trim().length
}

const initialHtmlFromDescription = (desc) => {
    if (!desc || !desc.trim()) return ''
    if (/<(h1|h2|h3|p|div|ul|ol|li|strong|b|em|i|br)\b/i.test(desc)) {
        return sanitizeRichHtml(desc)
    }

    const escapeHtml = (str) =>
        str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const formatInline = (str) =>
        escapeHtml(str).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')

    const lines = desc.split('\n')
    const html = []
    let inUl = false
    let inOl = false

    const closeLists = () => {
        if (inUl) {
            html.push('</ul>')
            inUl = false
        }
        if (inOl) {
            html.push('</ol>')
            inOl = false
        }
    }

    lines.forEach((rawLine) => {
        const line = rawLine.trim()
        if (!line) {
            closeLists()
            return
        }
        if (line.startsWith('### ')) {
            closeLists()
            html.push(`<h3>${formatInline(line.slice(4))}</h3>`)
        } else if (/^[-•*]\s+/.test(line)) {
            if (inOl) {
                html.push('</ol>')
                inOl = false
            }
            if (!inUl) {
                html.push('<ul>')
                inUl = true
            }
            html.push(`<li>${formatInline(line.replace(/^[-•*]\s+/, ''))}</li>`)
        } else if (/^\d+\.\s+/.test(line)) {
            if (inUl) {
                html.push('</ul>')
                inUl = false
            }
            if (!inOl) {
                html.push('<ol>')
                inOl = true
            }
            html.push(`<li>${formatInline(line.replace(/^\d+\.\s+/, ''))}</li>`)
        } else {
            closeLists()
            html.push(`<p>${formatInline(line)}</p>`)
        }
    })

    closeLists()
    return html.join('')
}

const compressImage = (file) =>
    new Promise((resolve) => {
        const img = new Image()
        img.src = URL.createObjectURL(file)
        img.onload = () => {
            const maxWidth = 1280
            const scale = img.width > maxWidth ? maxWidth / img.width : 1
            const canvas = document.createElement('canvas')
            canvas.width = img.width * scale
            canvas.height = img.height * scale
            const ctx = canvas.getContext('2d')
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            URL.revokeObjectURL(img.src)
            canvas.toBlob(
                (blob) => {
                    const compressed = new File(
                        [blob],
                        file.name.replace(/\.[^.]+$/, '.jpg'),
                        { type: 'image/jpeg' }
                    )
                    resolve(compressed)
                },
                'image/jpeg',
                0.8
            )
        }
    })

export default function PostListing({
    session,
    editingListing = null,
    onPostSuccess,
    onCancelEdit,
    onGoToProfile,
}) {
    const [profile, setProfile] = useState(null)
    const [checkingAccess, setCheckingAccess] = useState(true)

    const [category, setCategory] = useState('PG')
    const [title, setTitle] = useState('')
    const [rent, setRent] = useState('')
    const [locationName, setLocationName] = useState('')
    const [distanceKm, setDistanceKm] = useState('')
    const [mapsUrl, setMapsUrl] = useState('')
    const [latitude, setLatitude] = useState('')
    const [longitude, setLongitude] = useState('')
    const [locating, setLocating] = useState(false)
    const [locationHint, setLocationHint] = useState('')
    const [gender, setGender] = useState('Boys')
    const [selectedTags, setSelectedTags] = useState(['Wi-Fi'])
    const [description, setDescription] = useState('')
    const [activeFormats, setActiveFormats] = useState({
        bold: false,
        italic: false,
        ul: false,
        ol: false,
        heading: false,
    })
    const [existingImages, setExistingImages] = useState([]) // existing URLs when editing
    const [imageFiles, setImageFiles] = useState([]) // [{ file, preview }]
    const [loading, setLoading] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    const editorRef = useRef(null)
    const lastSyncedKeyRef = useRef(null)

    const isEditing = Boolean(editingListing)
    const isAdmin = profile?.role === 'admin' || profile?.role === 'super_admin'
    const currentCalendarYear = new Date().getFullYear()

    useEffect(() => {
        lastSyncedKeyRef.current = null

        if (editingListing) {
            setCategory(editingListing.category || 'PG')
            setTitle(editingListing.title || '')
            setRent(editingListing.rent ? String(editingListing.rent) : '')
            setLocationName(editingListing.location_name || '')
            setDistanceKm(
                editingListing.distance_km !== undefined && editingListing.distance_km !== null
                    ? String(editingListing.distance_km)
                    : ''
            )
            setMapsUrl(editingListing.maps_url || '')
            setLatitude(
                editingListing.latitude !== undefined && editingListing.latitude !== null
                    ? String(editingListing.latitude)
                    : ''
            )
            setLongitude(
                editingListing.longitude !== undefined && editingListing.longitude !== null
                    ? String(editingListing.longitude)
                    : ''
            )
            setLocationHint('')
            setGender(editingListing.gender || 'Boys')
            setSelectedTags(editingListing.tags || [])
            const html = initialHtmlFromDescription(editingListing.description || '')
            setDescription(html)
            const initialImgs =
                editingListing.images && editingListing.images.length > 0
                    ? editingListing.images
                    : editingListing.image_url
                    ? [editingListing.image_url]
                    : []
            setExistingImages(initialImgs)
            setImageFiles([])
            setErrorMsg('')
        } else {
            setCategory('PG')
            setTitle('')
            setRent('')
            setLocationName('')
            setDistanceKm('')
            setMapsUrl('')
            setLatitude('')
            setLongitude('')
            setLocationHint('')
            setGender('Boys')
            setSelectedTags(['Wi-Fi'])
            setDescription('')
            setExistingImages([])
            setImageFiles([])
            setErrorMsg('')
        }
    }, [editingListing])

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
    const canPost = isAdmin || (profile?.is_verified === true && !isAlumni)

    // Populate the contentEditable editor once checkingAccess finishes and the form is mounted
    useEffect(() => {
        if (checkingAccess || !canPost || !editorRef.current) return

        const syncKey = editingListing?.id ? `edit-${editingListing.id}` : 'new-listing'
        if (lastSyncedKeyRef.current === syncKey) return

        const html = editingListing
            ? initialHtmlFromDescription(editingListing.description || '')
            : ''

        editorRef.current.innerHTML = html
        setDescription(html)
        lastSyncedKeyRef.current = syncKey
    }, [checkingAccess, canPost, editingListing])

    const totalPhotoCount = existingImages.length + imageFiles.length
    const totalBytes = imageFiles.reduce((sum, item) => sum + item.file.size, 0)
    const totalMB = (totalBytes / (1024 * 1024)).toFixed(1)
    const isRulesEmpty = getPlainTextLength(description) === 0

    const syncEditorToState = () => {
        if (!editorRef.current) return
        setDescription(editorRef.current.innerHTML)
    }

    const updateToolbarState = () => {
        try {
            const block = (document.queryCommandValue('formatBlock') || '').toLowerCase()
            setActiveFormats({
                bold: document.queryCommandState('bold'),
                italic: document.queryCommandState('italic'),
                ul: document.queryCommandState('insertUnorderedList'),
                ol: document.queryCommandState('insertOrderedList'),
                heading: block === 'h3',
            })
        } catch {
            // Ignore selection state errors when editor is not focused
        }
    }

    const execEditorCommand = (command, value = null) => {
        const el = editorRef.current
        if (!el) return
        if (document.activeElement !== el) {
            el.focus()
        }

        if (command === 'formatBlock' && value === 'H3') {
            const currentBlock = (document.queryCommandValue('formatBlock') || '').toLowerCase()
            document.execCommand('formatBlock', false, currentBlock === 'h3' ? 'P' : 'H3')
        } else {
            document.execCommand(command, false, value)
        }

        syncEditorToState()
        updateToolbarState()
    }

    const appendHtmlBlock = (htmlSnippet) => {
        const el = editorRef.current
        if (!el) return
        const currentEmpty = getPlainTextLength(el.innerHTML) === 0
        el.innerHTML = currentEmpty ? htmlSnippet : `${el.innerHTML}${htmlSnippet}`
        syncEditorToState()
        el.focus()
    }

    const handleClearRules = () => {
        if (!editorRef.current) return
        editorRef.current.innerHTML = ''
        setDescription('')
        editorRef.current.focus()
        updateToolbarState()
    }

    const handleMapsUrlChange = async (val) => {
        setMapsUrl(val)
        const trimmed = val.trim()

        // 1. Instant extraction for full Google Maps URLs
        const parsed = parseCoordsFromMapsInput(trimmed)
        if (parsed) {
            setLatitude(parsed.lat.toFixed(6))
            setLongitude(parsed.lng.toFixed(6))
            setLocationHint('Coordinates automatically extracted from Google Maps link.')
            return
        }

        // 2. Server-side resolution for shortened maps.app.goo.gl / goo.gl/maps links
        if (/^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(trimmed)) {
            setLocating(true)
            setLocationHint('Resolving shortened Google Maps link...')
            try {
                const res = await fetch(`/api/resolve-map?url=${encodeURIComponent(trimmed)}`)
                if (!res.ok) throw new Error('Could not resolve link')
                const data = await res.json()
                if (typeof data.lat === 'number' && typeof data.lng === 'number') {
                    setLatitude(data.lat.toFixed(6))
                    setLongitude(data.lng.toFixed(6))
                    setLocationHint('Coordinates extracted from Google Maps short link!')
                } else {
                    setLocationHint(
                        'Could not extract coordinates from this short link. Use Detect My GPS or paste coordinates below.'
                    )
                }
            } catch {
                setLocationHint(
                    'Short link auto-resolve works once deployed on Cloudflare Pages. Use Detect My GPS or paste coordinates below.'
                )
            } finally {
                setLocating(false)
            }
        }
    }

    const handleLatitudeInput = (val) => {
        // Support pasting "28.6863, 77.2217" directly into Latitude
        const parsed = parseCoordsFromMapsInput(val)
        if (parsed && val.includes(',')) {
            setLatitude(parsed.lat.toFixed(6))
            setLongitude(parsed.lng.toFixed(6))
            setLocationHint('Coordinates parsed from pasted value.')
            return
        }
        setLatitude(val)
    }

    const handleUseCurrentLocation = () => {
        if (!navigator.geolocation) {
            setLocationHint(
                'Geolocation is not supported by your browser. Please paste coordinates manually.'
            )
            return
        }

        setLocating(true)
        setLocationHint('')
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                setLatitude(pos.coords.latitude.toFixed(6))
                setLongitude(pos.coords.longitude.toFixed(6))
                setLocationHint('GPS coordinates captured from your current location.')
                setLocating(false)
            },
            (err) => {
                if (err.code === 1) {
                    setLocationHint(
                        'Location permission denied. Paste a Google Maps URL or enter Latitude & Longitude manually.'
                    )
                } else {
                    setLocationHint(
                        'Could not detect GPS location. Please try again or enter coordinates manually.'
                    )
                }
                setLocating(false)
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        )
    }

    const hasValidCoords = () => {
        if (latitude === '' || longitude === '') return false
        const lat = Number(latitude)
        const lng = Number(longitude)
        return (
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -90 &&
            lat <= 90 &&
            lng >= -180 &&
            lng <= 180
        )
    }

    const toggleTag = (tag) => {
        setSelectedTags((prev) =>
            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
        )
    }

    const handleImagesChange = (e) => {
        setErrorMsg('')
        const picked = Array.from(e.target.files || [])
        if (picked.length === 0) return

        if (totalPhotoCount + picked.length > MAX_FILES) {
            setErrorMsg(`You can upload a maximum of ${MAX_FILES} photos per listing.`)
            return
        }

        for (const file of picked) {
            if (!ALLOWED_TYPES.includes(file.type)) {
                setErrorMsg(
                    `"${file.name}" is not supported. Please upload only JPG, PNG, or WebP images.`
                )
                return
            }
        }

        const newBytes = picked.reduce((sum, f) => sum + f.size, 0)
        if (totalBytes + newBytes > MAX_TOTAL_BYTES) {
            setErrorMsg(
                'Total photo size exceeds the 20 MB limit. Please remove or compress some photos.'
            )
            return
        }

        const mapped = picked.map((file) => ({
            file,
            preview: URL.createObjectURL(file),
        }))
        setImageFiles((prev) => [...prev, ...mapped])
        e.target.value = ''
    }

    const removeExistingImage = (index) => {
        setExistingImages((prev) => prev.filter((_, i) => i !== index))
    }

    const removeImage = (index) => {
        setImageFiles((prev) => {
            const target = prev[index]
            if (target) URL.revokeObjectURL(target.preview)
            return prev.filter((_, i) => i !== index)
        })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setErrorMsg('')

        if (!hasValidCoords()) {
            setErrorMsg(
                'Exact property coordinates are required so students can sort by nearest distance. Use "Detect My GPS" or paste coordinates.'
            )
            return
        }

        const rawHtml = editorRef.current ? editorRef.current.innerHTML : description
        const cleanedDescription = sanitizeRichHtml(rawHtml)
        if (getPlainTextLength(cleanedDescription) === 0) {
            setErrorMsg('Please add rules, utility bills, food timings, or important information.')
            return
        }

        if (totalPhotoCount === 0) {
            setErrorMsg('Please keep or upload at least 1 room photo before saving.')
            return
        }

        if (mapsUrl.trim() && !/^https?:\/\//i.test(mapsUrl.trim())) {
            setErrorMsg('Google Maps link must start with https:// or http://')
            return
        }

        setLoading(true)

        try {
            const uploadedUrls = []

            for (let i = 0; i < imageFiles.length; i++) {
                const file = await compressImage(imageFiles[i].file)
                const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
                const filePath = `${session.user.id}/${Date.now()}-${i}-${cleanFileName}`

                const { error: uploadError } = await supabase.storage
                    .from('listing-images')
                    .upload(filePath, file)

                if (uploadError) throw uploadError

                const { data: urlData } = supabase.storage
                    .from('listing-images')
                    .getPublicUrl(filePath)

                uploadedUrls.push(urlData.publicUrl)
            }

            const finalImages = [...existingImages, ...uploadedUrls]

            const payload = {
                title: title.trim(),
                category,
                rent: Number(rent),
                location_name: locationName.trim(),
                distance_km: Number(distanceKm),
                maps_url: mapsUrl.trim() || null,
                latitude: Number(latitude),
                longitude: Number(longitude),
                gender,
                tags: selectedTags,
                description: cleanedDescription,
                image_url: finalImages[0],
                images: finalImages,
            }

            if (isEditing) {
                const { data: updatedListing, error: updateError } = await supabase
                    .from('listings')
                    .update(payload)
                    .eq('id', editingListing.id)
                    .eq('user_id', session.user.id)
                    .select('*, profiles(full_name, is_verified, avatar_url)')
                    .single()

                if (updateError) throw updateError

                await supabase.from('activity_logs').insert({
                    user_id: session.user.id,
                    user_email: session.user.email,
                    action: 'edited',
                    listing_id: updatedListing.id,
                    listing_title: updatedListing.title,
                })

                onPostSuccess(updatedListing)
            } else {
                const { data: insertedListing, error: insertError } = await supabase
                    .from('listings')
                    .insert({
                        user_id: session.user.id,
                        ...payload,
                    })
                    .select()
                    .single()

                if (insertError) throw insertError

                await supabase.from('activity_logs').insert({
                    user_id: session.user.id,
                    user_email: session.user.email,
                    action: 'published',
                    listing_id: insertedListing.id,
                    listing_title: insertedListing.title,
                })

                onPostSuccess(insertedListing)
            }
        } catch (err) {
            setErrorMsg(
                err.message ||
                    (isEditing
                        ? 'Could not update listing. Please try again.'
                        : 'Could not publish listing. Please try again.')
            )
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
            <div className="pb-24 md:pb-12">
                <header className="md:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
                    <div className="max-w-md mx-auto">
                        <h1 className="text-base font-bold text-[#330285]">
                            Post a Stay or Flatmate
                        </h1>
                        <p className="text-[11px] text-slate-500">
                            Verified active students only
                        </p>
                    </div>
                </header>

                <div className="max-w-md md:max-w-xl mx-auto px-4 pt-12">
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
                                    To keep CozyGrad trustworthy and peer-verified, please verify your College ID and graduation year in your Profile before posting.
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
        <div className="pb-24 md:pb-12">
            {/* Mobile Header */}
            <header className="md:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
                <div className="max-w-md mx-auto flex items-center justify-between gap-2">
                    <div>
                        <h1 className="text-base font-bold text-[#330285]">
                            {isEditing ? 'Edit Listing' : 'Post a Stay or Flatmate'}
                        </h1>
                        <p className="text-[11px] text-slate-500">
                            {isEditing
                                ? 'Update your listing details and photos'
                                : 'Share firsthand stay details with verified students'}
                        </p>
                    </div>
                    {isEditing && onCancelEdit && (
                        <button
                            type="button"
                            onClick={onCancelEdit}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#330285] cursor-pointer"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Cancel
                        </button>
                    )}
                </div>
            </header>

            <div className="max-w-md md:max-w-3xl mx-auto px-4 pt-5 md:pt-8">
                {/* Desktop Page Heading */}
                <div className="hidden md:flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-2xl font-bold text-[#330285]">
                            {isEditing ? 'Edit Listing' : 'Post a Stay or Flatmate'}
                        </h1>
                        <p className="text-sm text-slate-500 mt-1">
                            {isEditing
                                ? 'Update your listing details and photos'
                                : 'Share firsthand stay details with verified students'}
                        </p>
                    </div>
                    {isEditing && onCancelEdit && (
                        <button
                            type="button"
                            onClick={onCancelEdit}
                            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            Cancel Edit
                        </button>
                    )}
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="space-y-5 md:bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-sm md:p-8"
                >
                    {errorMsg && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                            {errorMsg}
                        </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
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
                                        className={`py-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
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
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                            Listing Title
                        </label>
                        <input
                            type="text"
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g., Bright Single Room in Kamla Nagar"
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3 md:gap-5">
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
                                Fallback Distance (km)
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

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {/* Landmark / Area (Distance From) */}
                        <div>
                            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Area / Landmark (Fallback Distance From)
                            </label>
                            <div className="relative">
                                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                                <input
                                    type="text"
                                    required
                                    value={locationName}
                                    onChange={(e) => setLocationName(e.target.value)}
                                    placeholder="e.g., North Campus Main Gate / Rohini Sector 16"
                                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                                />
                            </div>
                        </div>

                        {/* Google Maps Link */}
                        <div>
                            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Google Maps Location Link (Optional)
                            </label>
                            <input
                                type="url"
                                value={mapsUrl}
                                onChange={(e) => handleMapsUrlChange(e.target.value)}
                                placeholder="https://maps.app.goo.gl/..."
                                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                            />
                            <p className="text-[11px] text-slate-500 mt-1">
                                Paste any Google Maps link (including maps.app.goo.gl) to auto-fill coordinates.
                            </p>
                        </div>
                    </div>

                    {/* Mandatory Exact Coordinates Section */}
                    <div className="p-4 rounded-2xl bg-[#f7f5fc] border border-[#330285]/15 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <p className="text-sm font-semibold text-slate-800">
                                    Exact Property Coordinates <span className="text-red-500">*</span>
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    Required for real-time distance calculation when students filter by Nearest.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={handleUseCurrentLocation}
                                disabled={locating}
                                className="px-3.5 py-2 rounded-xl bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                {locating ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <Navigation className="w-3.5 h-3.5" />
                                )}
                                {locating ? 'Detecting...' : 'Detect My GPS'}
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                    Latitude
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={latitude}
                                    onChange={(e) => handleLatitudeInput(e.target.value)}
                                    placeholder="e.g., 28.686274"
                                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                                />
                            </div>
                            <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                    Longitude
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={longitude}
                                    onChange={(e) => setLongitude(e.target.value)}
                                    placeholder="e.g., 77.221783"
                                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                                />
                            </div>
                        </div>

                        {locationHint && (
                            <p className="text-[11px] text-[#330285] font-medium">
                                {locationHint}
                            </p>
                        )}

                        {hasValidCoords() && (
                            <a
                                href={`https://www.google.com/maps?q=${Number(latitude)},${Number(longitude)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#330285] hover:underline"
                            >
                                <ExternalLink className="w-3 h-3" />
                                Verify pin on Google Maps
                            </a>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-800 mb-2">
                            Amenities &amp; Lifestyle Tags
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

                    {/* Modern Visual WYSIWYG Rules, Regulations & Important Info Editor */}
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <label className="block text-sm font-semibold text-slate-800">
                                    Rules, Regulations &amp; Important Info <span className="text-red-500">*</span>
                                </label>
                                <p className="text-[11px] text-slate-500">
                                    Share electricity charges, water bill, food timings, rent due date, and notice period / leaving rules.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => appendHtmlBlock(FULL_RULES_TEMPLATE_HTML)}
                                className="px-3 py-1.5 rounded-xl bg-[#f3effa] hover:bg-[#e8dff7] text-[#330285] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                            >
                                <FileText className="w-3.5 h-3.5" />
                                Insert Full Template
                            </button>
                        </div>

                        <div className="rounded-2xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-[#330285]">
                            {/* WYSIWYG Toolbar (onMouseDown preventDefault keeps selection & scroll intact) */}
                            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-b border-slate-200">
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault()
                                            execEditorCommand('formatBlock', 'H3')
                                        }}
                                        title="Section Heading"
                                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                                            activeFormats.heading
                                                ? 'bg-[#330285] text-white'
                                                : 'text-slate-600 hover:bg-white hover:text-[#330285]'
                                        }`}
                                    >
                                        <Heading2 className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault()
                                            execEditorCommand('bold')
                                        }}
                                        title="Bold"
                                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                                            activeFormats.bold
                                                ? 'bg-[#330285] text-white'
                                                : 'text-slate-600 hover:bg-white hover:text-[#330285]'
                                        }`}
                                    >
                                        <Bold className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault()
                                            execEditorCommand('italic')
                                        }}
                                        title="Italic"
                                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                                            activeFormats.italic
                                                ? 'bg-[#330285] text-white'
                                                : 'text-slate-600 hover:bg-white hover:text-[#330285]'
                                        }`}
                                    >
                                        <Italic className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault()
                                            execEditorCommand('insertUnorderedList')
                                        }}
                                        title="Bullet List"
                                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                                            activeFormats.ul
                                                ? 'bg-[#330285] text-white'
                                                : 'text-slate-600 hover:bg-white hover:text-[#330285]'
                                        }`}
                                    >
                                        <List className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault()
                                            execEditorCommand('insertOrderedList')
                                        }}
                                        title="Numbered List"
                                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                                            activeFormats.ol
                                                ? 'bg-[#330285] text-white'
                                                : 'text-slate-600 hover:bg-white hover:text-[#330285]'
                                        }`}
                                    >
                                        <ListOrdered className="w-4 h-4" />
                                    </button>
                                </div>

                                {!isRulesEmpty && (
                                    <button
                                        type="button"
                                        onClick={handleClearRules}
                                        className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer transition"
                                    >
                                        <Eraser className="w-3.5 h-3.5" />
                                        Clear
                                    </button>
                                )}
                            </div>

                            {/* Quick Section Chips */}
                            <div className="flex flex-wrap gap-1.5 px-3 py-2 bg-slate-50/50 border-b border-slate-100">
                                {SECTION_SNIPPETS.map((snippet) => (
                                    <button
                                        key={snippet.label}
                                        type="button"
                                        onClick={() => appendHtmlBlock(snippet.html)}
                                        className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-[#330285]/40 text-[11px] font-medium text-slate-700 hover:text-[#330285] cursor-pointer transition"
                                    >
                                        {snippet.label}
                                    </button>
                                ))}
                            </div>

                            {/* Visual Rich-Text Canvas */}
                            <div className="relative">
                                {isRulesEmpty && (
                                    <div className="pointer-events-none absolute inset-0 px-3.5 py-3 text-sm text-slate-400 leading-relaxed">
                                        Write PG rules, electricity &amp; water bill details, food timings, rent due date, and notice period — or tap &ldquo;Insert Full Template&rdquo; above...
                                    </div>
                                )}
                                <div
                                    ref={editorRef}
                                    contentEditable
                                    suppressContentEditableWarning
                                    onInput={syncEditorToState}
                                    onKeyUp={updateToolbarState}
                                    onMouseUp={updateToolbarState}
                                    className="min-h-[190px] max-h-[380px] overflow-y-auto px-3.5 py-3 text-sm text-slate-700 leading-relaxed focus:outline-none [&_h3]:text-sm [&_h3]:font-bold [&_h3]:text-[#330285] [&_h3]:mt-3 [&_h3:first-child]:mt-0 [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_li]:my-0.5 [&_p]:my-1 [&_strong]:font-semibold [&_strong]:text-slate-900"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Multi-Photo Upload (Up to 15 photos, 20 MB total) */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-sm font-semibold text-slate-800">
                                Room Photos (Required)
                            </label>
                            <span className="text-[11px] font-medium text-slate-500">
                                {totalPhotoCount}/{MAX_FILES} • {totalMB}/20 MB new
                            </span>
                        </div>

                        {totalPhotoCount > 0 && (
                            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 mb-3">
                                {existingImages.map((url, idx) => (
                                    <div
                                        key={`existing-${idx}`}
                                        className="relative h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                                    >
                                        <img
                                            src={url}
                                            alt={`Existing photo ${idx + 1}`}
                                            className="w-full h-full object-cover"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeExistingImage(idx)}
                                            className="absolute top-1 right-1 p-1 bg-black/70 text-white rounded-full hover:bg-black cursor-pointer"
                                            aria-label="Remove existing photo"
                                        >
                                            <X className="w-3 h-3" />
                                        </button>
                                    </div>
                                ))}
                                {imageFiles.map((item, idx) => (
                                    <div
                                        key={`new-${idx}`}
                                        className="relative h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                                    >
                                        <img
                                            src={item.preview}
                                            alt={`New photo ${idx + 1}`}
                                            className="w-full h-full object-cover"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeImage(idx)}
                                            className="absolute top-1 right-1 p-1 bg-black/70 text-white rounded-full hover:bg-black cursor-pointer"
                                            aria-label="Remove photo"
                                        >
                                            <X className="w-3 h-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {totalPhotoCount < MAX_FILES && (
                            <label className="flex flex-col items-center justify-center h-28 bg-white border-2 border-dashed border-[#330285]/30 rounded-2xl cursor-pointer hover:bg-[#f3effa]/50 transition">
                                <Upload className="w-6 h-6 text-[#330285] mb-1" />
                                <span className="text-xs font-semibold text-[#330285]">
                                    Tap to add up to {MAX_FILES} photos
                                </span>
                                <span className="text-[11px] text-slate-400 mt-0.5">
                                    JPG, PNG, or WebP • 20 MB total limit
                                </span>
                                <input
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleImagesChange}
                                    className="hidden"
                                />
                            </label>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white font-semibold text-sm rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <CheckCircle2 className="w-4 h-4" />
                        {loading
                            ? isEditing
                                ? 'Saving Changes...'
                                : 'Uploading & Publishing...'
                            : isEditing
                            ? 'Save Listing Changes'
                            : 'Publish Listing'}
                    </button>
                </form>
            </div>
        </div>
    )
}