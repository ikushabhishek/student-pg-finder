import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import LoadingScreen from './LoadingScreen'
import {
  generateE2EEKeyPair,
  encryptPrivateKeyWithPin,
  decryptPrivateKeyWithPin,
  importPrivateKey,
  encryptChatMessage,
  decryptChatMessage,
} from '../utils/e2ee'
import {
  ArrowLeft,
  Send,
  MessageCircle,
  BadgeCheck,
  RefreshCw,
  User,
  Check,
  CheckCheck,
  Home,
  Lock,
  ShieldCheck,
} from 'lucide-react'

export default function ChatScreen({
  session,
  activeChat,
  onSelectChat,
  onClearChat,
  onUnreadChange,
}) {
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  // E2EE Key & PIN states
  const [myPrivateKey, setMyPrivateKey] = useState(null)
  const [myEncryptedPrivKey, setMyEncryptedPrivKey] = useState(null)
  const [checkingKeys, setCheckingKeys] = useState(true)
  const [pinMode, setPinMode] = useState(null) // 'setup' | 'unlock' | null
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')
  const [pinLoading, setPinLoading] = useState(false)
  const [recipientPublicKey, setRecipientPublicKey] = useState(null)

  const bottomRef = useRef(null)
  const myId = session.user.id
  const localKeyStorage = `cozygrad_e2ee_priv_${myId}`

  useEffect(() => {
    const initKeys = async () => {
      setCheckingKeys(true)
      const cachedPriv = localStorage.getItem(localKeyStorage)

      const { data: myProfile } = await supabase
        .from('profiles')
        .select('public_key, encrypted_private_key')
        .eq('id', myId)
        .single()

      if (cachedPriv && myProfile?.public_key) {
        try {
          const imported = await importPrivateKey(cachedPriv)
          setMyPrivateKey(imported)
          setPinMode(null)
          setCheckingKeys(false)
          return
        } catch {
          localStorage.removeItem(localKeyStorage)
        }
      }

      if (myProfile?.encrypted_private_key) {
        setMyEncryptedPrivKey(myProfile.encrypted_private_key)
        setPinMode('unlock')
      } else {
        setPinMode('setup')
      }
      setCheckingKeys(false)
    }

    initKeys()
  }, [myId])

  useEffect(() => {
    if (!activeChat?.otherUser?.id) {
      setRecipientPublicKey(null)
      setSendError('')
      return
    }

    if (activeChat.otherUser.public_key) {
      setRecipientPublicKey(activeChat.otherUser.public_key)
      return
    }

    supabase
      .from('profiles')
      .select('public_key')
      .eq('id', activeChat.otherUser.id)
      .single()
      .then(({ data }) => {
        setRecipientPublicKey(data?.public_key || null)
      })
  }, [activeChat])

  const handlePinSubmit = async (e) => {
    e.preventDefault()
    setPinError('')

    if (pinInput.trim().length < 4) {
      setPinError('Please enter at least a 4-digit PIN.')
      return
    }

    setPinLoading(true)
    try {
      if (pinMode === 'setup') {
        const { publicKeyString, privateKeyString, privateKey } =
          await generateE2EEKeyPair()
        const encryptedPriv = await encryptPrivateKeyWithPin(
          privateKeyString,
          pinInput.trim()
        )

        const { error } = await supabase.rpc('save_e2ee_keys', {
          pub_key: publicKeyString,
          enc_priv_key: encryptedPriv,
        })
        if (error) throw error

        localStorage.setItem(localKeyStorage, privateKeyString)
        setMyPrivateKey(privateKey)
        setPinMode(null)
        setPinInput('')
      } else if (pinMode === 'unlock') {
        const { privateKey, privateKeyString } = await decryptPrivateKeyWithPin(
          myEncryptedPrivKey,
          pinInput.trim()
        )
        localStorage.setItem(localKeyStorage, privateKeyString)
        setMyPrivateKey(privateKey)
        setPinMode(null)
        setPinInput('')
      }
    } catch {
      setPinError(
        pinMode === 'unlock'
          ? 'Incorrect Chat PIN. Please try again.'
          : 'Could not set up encryption keys. Please try again.'
      )
    } finally {
      setPinLoading(false)
    }
  }

  const fetchMessages = async () => {
    if (!myPrivateKey) return

    const { data, error } = await supabase
      .from('messages')
      .select(
        `
        *,
        listing:listings(id, title, rent),
        sender:profiles!messages_sender_id_fkey(id, full_name, is_verified, avatar_url, public_key),
        receiver:profiles!messages_receiver_id_fkey(id, full_name, is_verified, avatar_url, public_key)
      `
      )
      .or(`sender_id.eq.${myId},receiver_id.eq.${myId}`)
      .order('created_at', { ascending: true })

    if (!error && data) {
      const decryptedList = await Promise.all(
        data.map(async (msg) => {
          const other = msg.sender_id === myId ? msg.receiver : msg.sender
          const plain = await decryptChatMessage(
            msg.content,
            myPrivateKey,
            other?.public_key
          )
          return { ...msg, decryptedContent: plain }
        })
      )

      setMessages(decryptedList)
      const unreadCount = decryptedList.filter(
        (m) => m.receiver_id === myId && !m.is_read
      ).length
      if (onUnreadChange) onUnreadChange(unreadCount)
    }
    setLoading(false)
  }

  useEffect(() => {
    if (!myPrivateKey) return
    fetchMessages()

    const channel = supabase
      .channel('cozygrad-chat')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages' },
        () => {
          fetchMessages()
        }
      )
      .subscribe()

    const interval = setInterval(fetchMessages, 5000)

    return () => {
      supabase.removeChannel(channel)
      clearInterval(interval)
    }
  }, [myId, myPrivateKey])

  useEffect(() => {
    if (!activeChat || !myPrivateKey) return

    const unreadIds = messages
      .filter(
        (m) =>
          m.sender_id === activeChat.otherUser.id &&
          m.receiver_id === myId &&
          !m.is_read
      )
      .map((m) => m.id)

    if (unreadIds.length > 0) {
      supabase
        .from('messages')
        .update({ is_read: true })
        .in('id', unreadIds)
        .then(() => fetchMessages())
    }

    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeChat, messages.length, myPrivateKey])

  if (checkingKeys) {
    return <LoadingScreen message="Securing your encrypted chats..." />
  }

  if (pinMode) {
    return (
      <div className="h-dvh md:h-[calc(100dvh-4rem)] w-full overflow-hidden bg-[#f7f5fc] flex items-center justify-center px-5 pb-16 md:pb-0">
        <div className="bg-white rounded-2xl shadow-sm border border-[#330285]/15 p-6 w-full max-w-md text-center">
          <div className="w-12 h-12 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center mx-auto mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#330285]">
            {pinMode === 'setup' ? 'Set Your Chat PIN' : 'Unlock Encrypted Chats'}
          </h2>
          <p className="text-xs text-slate-600 mt-1.5 mb-5 leading-relaxed">
            {pinMode === 'setup'
              ? 'CozyGrad uses End-to-End Encryption so nobody (not even the database owner) can read your messages. Set a 4–6 digit PIN to protect your key across devices.'
              : 'Enter your Chat PIN to unlock your End-to-End Encrypted messages on this device.'}
          </p>

          {pinError && (
            <div className="mb-4 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {pinError}
            </div>
          )}

          <form onSubmit={handlePinSubmit} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              required
              minLength={4}
              maxLength={12}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter 4–6 digit PIN"
              className="w-full px-4 py-3 text-center tracking-widest text-base font-bold border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
            />
            <button
              type="submit"
              disabled={pinLoading}
              className="w-full py-3 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              {pinLoading
                ? 'Processing...'
                : pinMode === 'setup'
                ? 'Enable Encrypted Chat'
                : 'Unlock Messages'}
            </button>
          </form>
        </div>
      </div>
    )
  }

  const conversationsMap = new Map()
  messages.forEach((msg) => {
    const otherUser = msg.sender_id === myId ? msg.receiver : msg.sender
    if (!otherUser) return

    const existing = conversationsMap.get(otherUser.id)
    const isUnread = msg.receiver_id === myId && !msg.is_read

    conversationsMap.set(otherUser.id, {
      otherUser,
      lastMessage: msg,
      lastTitle: msg.listing?.title || msg.listing_title || 'Listing Inquiry',
      unreadCount: (existing?.unreadCount || 0) + (isUnread ? 1 : 0),
    })
  })

  const conversations = Array.from(conversationsMap.values()).sort(
    (a, b) =>
      new Date(b.lastMessage.created_at) - new Date(a.lastMessage.created_at)
  )

  const threadMessages = activeChat
    ? messages.filter(
        (m) =>
          (m.sender_id === myId && m.receiver_id === activeChat.otherUser.id) ||
          (m.sender_id === activeChat.otherUser.id && m.receiver_id === myId)
      )
    : []

  const lastMsgInThread = threadMessages[threadMessages.length - 1]
  const currentListingContext = activeChat
    ? activeChat.listing ||
      (lastMsgInThread
        ? {
            id: lastMsgInThread.listing_id,
            title:
              lastMsgInThread.listing?.title ||
              lastMsgInThread.listing_title ||
              'Listing Inquiry',
          }
        : null)
    : null

  const handleSend = async (e) => {
    e.preventDefault()
    setSendError('')
    if (!text.trim() || sending || !activeChat) return

    if (!recipientPublicKey) {
      setSendError(
        "This student hasn't activated encrypted chat yet. Ask them to open their Chats tab once to enable messaging."
      )
      return
    }

    setSending(true)
    const plainText = text.trim()
    setText('')

    try {
      const encryptedContent = await encryptChatMessage(
        plainText,
        myPrivateKey,
        recipientPublicKey
      )

      const { error } = await supabase.from('messages').insert({
        listing_id: currentListingContext?.id || null,
        listing_title: currentListingContext?.title || 'General Inquiry',
        sender_id: myId,
        receiver_id: activeChat.otherUser.id,
        content: encryptedContent,
      })

      if (error) throw error
      await fetchMessages()
    } catch {
      setText(plainText)
      setSendError('Could not send encrypted message. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="h-dvh md:h-[calc(100dvh-4rem)] w-full overflow-hidden bg-[#f7f5fc] md:py-6 md:px-4">
      <div className="max-w-md md:max-w-6xl mx-auto h-full md:bg-white md:rounded-2xl md:border md:border-slate-200 md:shadow-sm flex overflow-hidden">
        {/* Left Pane: Inbox */}
        <div
          className={`w-full md:w-80 lg:w-96 md:border-r md:border-slate-200 flex flex-col h-full bg-[#f7f5fc] md:bg-white ${
            activeChat ? 'hidden md:flex' : 'flex'
          }`}
        >
          <header className="shrink-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-base font-bold text-[#330285]">Messages</h1>
                <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  End-to-End Encrypted
                </p>
              </div>
              <button
                type="button"
                onClick={fetchMessages}
                className="p-2 rounded-full text-slate-500 hover:bg-[#f3effa] hover:text-[#330285] cursor-pointer"
                aria-label="Refresh inbox"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-4 md:px-3 pt-4 md:pt-3 pb-24 md:pb-4">
            {loading ? (
              <p className="text-xs text-slate-500 text-center py-12">Decrypting chats...</p>
            ) : conversations.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center mt-4">
                <MessageCircle className="w-10 h-10 text-[#330285]/40 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-slate-800">No messages yet</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Open any PG or flatmate listing and tap <strong>Message Student</strong> to start an encrypted conversation.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {conversations.map((conv) => {
                  const isSelected = activeChat?.otherUser?.id === conv.otherUser.id
                  return (
                    <div
                      key={conv.otherUser.id}
                      onClick={() =>
                        onSelectChat({
                          listing: null,
                          otherUser: conv.otherUser,
                        })
                      }
                      className={`rounded-2xl border p-3.5 flex items-center gap-3 shadow-sm hover:shadow-md transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#f3effa] border-[#330285]/30'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center shrink-0 overflow-hidden">
                        {conv.otherUser.avatar_url ? (
                          <img
                            src={conv.otherUser.avatar_url}
                            alt={conv.otherUser.full_name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="w-5 h-5" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 truncate">
                              {conv.otherUser.full_name || 'CozyGrad Student'}
                            </h3>
                            {conv.otherUser.is_verified && (
                              <BadgeCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            )}
                          </div>
                          {conv.unreadCount > 0 && (
                            <span className="bg-[#330285] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] font-semibold text-[#330285] truncate">
                          Latest: {conv.lastTitle}
                        </p>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {conv.lastMessage.sender_id === myId ? 'You: ' : ''}
                          {conv.lastMessage.decryptedContent}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Active Chat Room */}
        <div
          className={`flex-1 flex flex-col h-full bg-[#f7f5fc] ${
            activeChat ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeChat ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <div className="w-16 h-16 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center mb-4">
                <Lock className="w-7 h-7" />
              </div>
              <h2 className="text-base font-bold text-slate-800">
                CozyGrad Encrypted Inbox
              </h2>
              <p className="text-xs text-slate-500 max-w-xs mt-1.5 leading-relaxed">
                Select a conversation on the left to view your End-to-End Encrypted messages or reply to a student.
              </p>
            </div>
          ) : (
            <>
              <header className="shrink-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={onClearChat}
                      className="md:hidden p-1.5 rounded-lg text-[#330285] hover:bg-[#f3effa] cursor-pointer shrink-0"
                      aria-label="Back to chats"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>

                    <div className="w-9 h-9 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center shrink-0 overflow-hidden">
                      {activeChat.otherUser.avatar_url ? (
                        <img
                          src={activeChat.otherUser.avatar_url}
                          alt={activeChat.otherUser.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-sm font-bold text-slate-900 truncate">
                          {activeChat.otherUser.full_name || 'CozyGrad Student'}
                        </h2>
                        {activeChat.otherUser.is_verified && (
                          <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-[10px] text-emerald-700 font-medium flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" />
                        End-to-End Encrypted
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={fetchMessages}
                    className="p-2 rounded-full text-slate-500 hover:bg-[#f3effa] hover:text-[#330285] cursor-pointer shrink-0"
                    aria-label="Refresh chat"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </header>

              <div className="flex-1 overflow-y-auto px-4 py-4">
                <div className="max-w-md md:max-w-2xl w-full mx-auto space-y-2.5">
                  {sendError && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                      {sendError}
                    </div>
                  )}

                  {threadMessages.length === 0 ? (
                    <div className="text-center py-12">
                      <MessageCircle className="w-10 h-10 text-[#330285]/30 mx-auto mb-2" />
                      <p className="text-xs text-slate-500">
                        Messages here are End-to-End Encrypted. Say hi!
                      </p>
                    </div>
                  ) : (
                    threadMessages.map((msg, idx) => {
                      const isMine = msg.sender_id === myId
                      const msgTitle =
                        msg.listing?.title || msg.listing_title || 'Listing Inquiry'
                      const prevMsg = idx > 0 ? threadMessages[idx - 1] : null
                      const prevTitle = prevMsg
                        ? prevMsg.listing?.title || prevMsg.listing_title || 'Listing Inquiry'
                        : null
                      const showDivider = msgTitle !== prevTitle

                      const time = new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })

                      return (
                        <div key={msg.id}>
                          {showDivider && (
                            <div className="flex justify-center my-3">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f3effa] text-[#330285] text-[11px] font-semibold border border-[#330285]/15">
                                <Home className="w-3 h-3 shrink-0" />
                                Regarding: {msgTitle}
                              </span>
                            </div>
                          )}

                          <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                            <div
                              className={`max-w-[78%] md:max-w-[68%] px-3.5 py-2.5 rounded-2xl text-sm shadow-xs ${
                                isMine
                                  ? 'bg-[#330285] text-white rounded-br-sm'
                                  : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                              }`}
                            >
                              <p className="leading-snug whitespace-pre-wrap break-words">
                                {msg.decryptedContent}
                              </p>
                              <div
                                className={`flex items-center justify-end gap-1 text-[10px] mt-1 ${
                                  isMine ? 'text-white/75' : 'text-slate-400'
                                }`}
                              >
                                <span>{time}</span>
                                {isMine &&
                                  (msg.is_read ? (
                                    <CheckCheck
                                      className="w-3.5 h-3.5 text-sky-300"
                                      aria-label="Read"
                                    />
                                  ) : (
                                    <Check
                                      className="w-3.5 h-3.5 text-white/70"
                                      aria-label="Delivered"
                                    />
                                  ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })
                  )}
                  <div ref={bottomRef} />
                </div>
              </div>

              <div className="shrink-0 bg-white border-t border-slate-200 z-30">
                {activeChat.listing?.title && (
                  <div className="bg-[#f3effa] px-4 py-1.5 text-center border-b border-[#330285]/10">
                    <p className="text-[11px] font-semibold text-[#330285] truncate max-w-md md:max-w-2xl mx-auto">
                      Messaging about: {activeChat.listing.title}
                      {activeChat.listing.rent
                        ? ` (₹${activeChat.listing.rent.toLocaleString('en-IN')}/mo)`
                        : ''}
                    </p>
                  </div>
                )}
                <form onSubmit={handleSend} className="p-3">
                  <div className="max-w-md md:max-w-2xl mx-auto flex gap-2">
                    <input
                      type="text"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder="Write an encrypted message..."
                      className="flex-1 px-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                    />
                    <button
                      type="submit"
                      disabled={sending || !text.trim()}
                      className="px-4 py-2.5 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/50 text-white rounded-xl inline-flex items-center justify-center cursor-pointer"
                      aria-label="Send message"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}