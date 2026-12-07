import { Home, PlusCircle, MessageCircle, Bookmark, User } from 'lucide-react'

export default function BottomNav({ activeTab, setActiveTab, savedCount, unreadCount }) {
  const tabs = [
    { id: 'home', label: 'Home', desktopLabel: 'Browse Stays', icon: Home },
    { id: 'post', label: 'Post', desktopLabel: 'Post Stay', icon: PlusCircle },
    { id: 'chats', label: 'Chats', desktopLabel: 'Messages', icon: MessageCircle, badge: unreadCount },
    { id: 'saved', label: 'Saved', desktopLabel: 'Saved', icon: Bookmark, badge: savedCount },
    { id: 'profile', label: 'Profile', desktopLabel: 'Profile', icon: User },
  ]

  return (
    <>
      {/* DESKTOP TOP WEBSITE NAVBAR */}
      <header className="hidden md:block sticky top-0 z-40 bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 cursor-pointer text-left"
          >
            <img
              src="/favicon.svg"
              alt="CozyGrad"
              className="w-9 h-9 rounded-full"
            />
            <div>
              <span className="block text-base font-bold text-[#330285] leading-tight">
                CozyGrad
              </span>
              <span className="block text-[11px] text-slate-500">
                Find Your Perfect Student Stay
              </span>
            </div>
          </button>

          <nav className="flex items-center gap-1.5">
            {tabs.map((tab) => {
              const Icon = tab.icon
              const isActive = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
                    isActive
                      ? 'bg-[#330285] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-[#f3effa] hover:text-[#330285]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.desktopLabel}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? 'bg-white text-[#330285]'
                          : 'bg-[#330285] text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-30">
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
    </>
  )
}