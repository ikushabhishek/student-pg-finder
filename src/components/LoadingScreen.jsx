export default function LoadingScreen({ message = 'Find Your Perfect Student Stay' }) {
  return (
    <div className="h-dvh w-full overflow-hidden bg-[#f7f5fc] flex flex-col items-center justify-center px-6 text-center">
      <div className="relative flex items-center justify-center w-24 h-24 mb-5">
        {/* Spinning Outer Ring */}
        <div className="absolute inset-0 rounded-full border-4 border-[#330285]/15 border-t-[#330285] animate-spin" />
        {/* CozyGrad Logo */}
        <img
          src="/favicon.svg"
          alt="CozyGrad"
          className="w-16 h-16 rounded-full shadow-sm"
        />
      </div>

      <h1 className="text-xl font-bold text-[#330285] tracking-tight">CozyGrad</h1>
      <p className="text-xs text-slate-500 mt-1 animate-pulse">{message}</p>
    </div>
  )
}