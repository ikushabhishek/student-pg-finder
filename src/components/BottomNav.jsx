import { Home, PlusCircle, MessageCircle, Bookmark, User } from 'lucide-react'

export default function BottomNav({ activeTab, setActiveTab, savedCount, unreadCount }) {
  const tabs = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'post', label: 'Post', icon: PlusCircle },
    { id: 'chats', label: 'Chats', icon: MessageCircle, badge: unreadCount },
    { id: 'saved', label: 'Saved', icon: Bookmark, badge: savedCount },
    { id: 'profile', label: 'Profile', icon: User },
  ]

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-30">
      <div className="max-w-md mx-auto grid grid-cols-5 h-16">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition cursor-pointer ${
                isActive ? 'text-[#330285]' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : ''}`} />
                {tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 bg-[#330285] text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}