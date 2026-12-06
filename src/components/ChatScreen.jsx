import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabaseClient'
import {
  ArrowLeft,
  Send,
  MessageCircle,
  BadgeCheck,
  RefreshCw,
  User,
  Check,
  CheckCheck,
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
  const bottomRef = useRef(null)

  const myId = session.user.id

  const fetchMessages = async () => {
    const { data, error } = await supabase
      .from('messages')
      .select(
        `
        *,
        listing:listings(id, title, rent),
        sender:profiles!messages_sender_id_fkey(id, full_name, is_verified),
        receiver:profiles!messages_receiver_id_fkey(id, full_name, is_verified)
      `
      )
      .or(`sender_id.eq.${myId},receiver_id.eq.${myId}`)
      .order('created_at', { ascending: true })

    if (!error && data) {
      setMessages(data)
      const unreadCount = data.filter(
        (m) => m.receiver_id === myId && !m.is_read
      ).length
      if (onUnreadChange) onUnreadChange(unreadCount)
    }
    setLoading(false)
  }

  useEffect(() => {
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
  }, [myId])

  const getThreadKey = (listingId, listingTitle, otherUserId) =>
    `${listingId || listingTitle || 'deleted'}_${otherUserId}`

  useEffect(() => {
    if (!activeChat) return

    const activeKey = getThreadKey(
      activeChat.listing?.id,
      activeChat.listing?.title,
      activeChat.otherUser.id
    )

    const unreadIds = messages
      .filter((m) => {
        const msgKey = getThreadKey(m.listing_id, m.listing_title, m.sender_id)
        return msgKey === activeKey && m.receiver_id === myId && !m.is_read
      })
      .map((m) => m.id)

    if (unreadIds.length > 0) {
      supabase
        .from('messages')
        .update({ is_read: true })
        .in('id', unreadIds)
        .then(() => fetchMessages())
    }

    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeChat, messages.length])

  const handleSend = async (e) => {
    e.preventDefault()
    if (!text.trim() || !activeChat || sending) return

    setSending(true)
    const content = text.trim()
    setText('')

    const { error } = await supabase.from('messages').insert({
      listing_id: activeChat.listing?.id || null,
      listing_title: activeChat.listing?.title || 'Deleted Listing',
      sender_id: myId,
      receiver_id: activeChat.otherUser.id,
      content,
    })

    if (!error) {
      await fetchMessages()
    } else {
      setText(content)
    }
    setSending(false)
  }

  // Group messages into Inbox conversations (preserving deleted-listing threads)
  const conversationsMap = new Map()
  messages.forEach((msg) => {
    const otherUser = msg.sender_id === myId ? msg.receiver : msg.sender
    if (!otherUser) return

    const title = msg.listing?.title || msg.listing_title || 'Deleted Listing'
    const key = getThreadKey(msg.listing_id, title, otherUser.id)
    const existing = conversationsMap.get(key)
    const isUnread = msg.receiver_id === myId && !msg.is_read

    conversationsMap.set(key, {
      key,
      listing: msg.listing || { id: null, title, rent: null, isDeleted: true },
      otherUser,
      lastMessage: msg,
      unreadCount: (existing?.unreadCount || 0) + (isUnread ? 1 : 0),
    })
  })

  const conversations = Array.from(conversationsMap.values()).sort(
    (a, b) =>
      new Date(b.lastMessage.created_at) - new Date(a.lastMessage.created_at)
  )

  if (activeChat) {
    const activeKey = getThreadKey(
      activeChat.listing?.id,
      activeChat.listing?.title,
      activeChat.otherUser.id
    )

    const threadMessages = messages.filter((m) => {
      const otherId = m.sender_id === myId ? m.receiver_id : m.sender_id
      const title = m.listing?.title || m.listing_title || 'Deleted Listing'
      return getThreadKey(m.listing_id, title, otherId) === activeKey
    })

    return (
      <div className="min-h-screen bg-[#f7f5fc] flex flex-col">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
          <div className="max-w-md mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onClearChat}
                className="p-1.5 rounded-lg text-[#330285] hover:bg-[#f3effa] cursor-pointer shrink-0"
                aria-label="Back to chats"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-slate-900 truncate">
                    {activeChat.otherUser.full_name || 'CozyGrad Student'}
                  </h2>
                  {activeChat.otherUser.is_verified && (
                    <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-[#330285] font-medium truncate">
                  {activeChat.listing?.title}
                  {activeChat.listing?.rent
                    ? ` (₹${activeChat.listing.rent.toLocaleString('en-IN')}/mo)`
                    : ' (Listing removed)'}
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

        <div className="flex-1 max-w-md w-full mx-auto px-4 py-4 space-y-2.5 overflow-y-auto pb-24">
          {threadMessages.length === 0 ? (
            <div className="text-center py-12">
              <MessageCircle className="w-10 h-10 text-[#330285]/30 mx-auto mb-2" />
              <p className="text-xs text-slate-500">
                Say hi! Ask about room availability, rules, or visiting timings.
              </p>
            </div>
          ) : (
            threadMessages.map((msg) => {
              const isMine = msg.sender_id === myId
              const time = new Date(msg.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })
              return (
                <div
                  key={msg.id}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm shadow-xs ${
                      isMine
                        ? 'bg-[#330285] text-white rounded-br-sm'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                    }`}
                  >
                    <p className="leading-snug whitespace-pre-wrap break-words">
                      {msg.content}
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
              )
            })
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 p-3 z-30"
        >
          <div className="max-w-md mx-auto flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message..."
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
    )
  }

  return (
    <div className="pb-24">
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-[#330285]">Messages</h1>
            <p className="text-[11px] text-slate-500">
              Private student-to-student chat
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

      <div className="max-w-md mx-auto px-4 pt-4">
        {loading ? (
          <p className="text-xs text-slate-500 text-center py-12">Loading chats...</p>
        ) : conversations.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center mt-4">
            <MessageCircle className="w-10 h-10 text-[#330285]/40 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-800">No messages yet</h3>
            <p className="text-xs text-slate-500 mt-1">
              Open any PG or flatmate listing and tap <strong>Message Student</strong> to start a conversation.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {conversations.map((conv) => (
              <div
                key={conv.key}
                onClick={() =>
                  onSelectChat({
                    listing: conv.listing,
                    otherUser: conv.otherUser,
                  })
                }
                className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center gap-3 shadow-sm hover:shadow-md transition cursor-pointer"
              >
                <div className="w-11 h-11 rounded-full bg-[#f3effa] text-[#330285] flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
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
                    {conv.listing.title}
                    {conv.listing.isDeleted ? ' (Removed)' : ''}
                  </p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {conv.lastMessage.sender_id === myId ? 'You: ' : ''}
                    {conv.lastMessage.content}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}