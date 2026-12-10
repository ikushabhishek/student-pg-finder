import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { Mail, Lock, User, Eye, EyeOff, CheckCircle2, Info, ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react'
import PasswordStrength, { isPasswordStrong } from './PasswordStrength'

export default function AuthScreen() {
  const [mode, setMode] = useState('signin') // 'signin' | 'signup' | 'forgot'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const isCollegeEmail = /\.(ac\.in|edu|edu\.in)$/i.test(email.trim())

  const switchMode = (newMode) => {
    setMode(newMode)
    setErrorMsg('')
    setSuccessMsg('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMsg('')
    setSuccessMsg('')
    setLoading(true)

    const cleanEmail = email.trim().toLowerCase()

    try {
      const { data: exists, error: rpcError } = await supabase.rpc('email_exists', {
        check_email: cleanEmail,
      })
      if (rpcError) throw rpcError

      if (mode === 'signup') {
        if (exists) {
          throw new Error(
            'This email is already registered. Please sign in with your credentials.'
          )
        }
        if (!fullName.trim()) {
          throw new Error('Please enter your full name.')
        }
        if (!isPasswordStrong(password)) {
          throw new Error(
            'Password must have 6+ characters, 1 uppercase, 1 lowercase, 1 number, and 1 special character.'
          )
        }

        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName.trim() },
          },
        })
        if (error) throw error

        if (data.user && data.user.identities && data.user.identities.length === 0) {
          throw new Error(
            'This email is already registered. Please sign in with your credentials.'
          )
        }

        if (data.user && !data.session) {
          setSuccessMsg(
            `Verification link sent to ${cleanEmail}! Please check your inbox (and spam folder) and click the link before signing in.`
          )
        }
      } else if (mode === 'signin') {
        if (!exists) {
          throw new Error(
            'User ID is not registered. Please create an account first to sign in.'
          )
        }

        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (error) {
          if (error.message.toLowerCase().includes('invalid login credentials')) {
            throw new Error('Incorrect password. Please try again or use Forgot Password.')
          }
          throw error
        }
      } else if (mode === 'forgot') {
        if (!exists) {
          throw new Error(
            'User ID is not registered. Please create an account first.'
          )
        }

        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        })
        if (error) throw error

        setSuccessMsg(
          `Password reset link sent to ${cleanEmail}! Check your inbox to set a new password.`
        )
      }
    } catch (err) {
      setErrorMsg(err.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#f7f5fc] flex items-center justify-center px-4 md:px-8">
      <div className="w-full max-w-md md:max-w-5xl max-h-[94dvh] md:grid md:grid-cols-12 md:bg-white md:rounded-3xl md:shadow-xl md:border md:border-[#330285]/10 md:overflow-hidden">
        {/* Left Branding Hero (Desktop Only) */}
        <div className="hidden md:flex md:col-span-6 bg-gradient-to-br from-[#330285] to-[#1e0152] text-white p-10 flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-64 h-64 bg-purple-400/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-72 h-72 bg-indigo-400/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 bg-white/10 px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide mb-6 border border-white/15">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>VERIFIED STUDENT COMMUNITY</span>
            </div>
            <div className="flex items-center gap-3.5 mb-3">
              <img
                src="/favicon.svg"
                alt="CozyGrad Logo"
                className="w-14 h-14 rounded-full shadow-md border-2 border-white/20"
              />
              <div>
                <h1 className="text-3xl font-extrabold tracking-tight">CozyGrad</h1>
                <p className="text-purple-200 text-sm font-medium">
                  Find Your Perfect Student Stay
                </p>
              </div>
            </div>
            <p className="text-purple-100/80 text-sm mt-4 leading-relaxed">
              Connect directly with verified college peers for PGs, flats, and roommates—without brokers, spam, or fake listings.
            </p>
          </div>

          <div className="relative z-10 space-y-3.5 my-6">
            <div className="flex items-start gap-3.5 bg-white/5 p-3.5 rounded-2xl border border-white/10">
              <div className="p-2 bg-emerald-400/20 text-emerald-300 rounded-xl shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">Admin-Verified Student IDs</h3>
                <p className="text-xs text-purple-200/80 mt-0.5">
                  Every poster is verified via college ID before publishing a stay.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 bg-white/5 p-3.5 rounded-2xl border border-white/10">
              <div className="p-2 bg-sky-400/20 text-sky-300 rounded-xl shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">End-to-End Encrypted Chat</h3>
                <p className="text-xs text-purple-200/80 mt-0.5">
                  Private peer-to-peer messaging secured with your personal Chat PIN.
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-xs text-purple-300/70">
            Built for students • Zero brokerage
          </div>
        </div>

        {/* Right Auth Container */}
        <div className="md:col-span-6 max-h-[94dvh] md:max-h-[90dvh] overflow-y-auto py-2 md:p-10 md:flex md:flex-col md:justify-center">
          {/* Mobile App Header */}
          <div className="text-center mb-6 md:hidden">
            <img
              src="/favicon.svg"
              alt="CozyGrad Logo"
              className="w-16 h-16 mx-auto mb-3 rounded-full shadow-md"
            />
            <h1 className="text-2xl font-bold text-[#330285]">CozyGrad</h1>
            <p className="text-sm text-slate-600 mt-1">
              Find Your Perfect Student Stay
            </p>
          </div>

          {/* Auth Card */}
          <div className="bg-white rounded-2xl md:rounded-none shadow-sm md:shadow-none border border-[#330285]/10 md:border-none p-6 md:p-0">
            {mode === 'forgot' ? (
              <div className="mb-5">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#330285] mb-3 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
                <h2 className="text-lg font-bold text-slate-900">Reset your password</h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your registered email and we'll send you a reset link.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 bg-[#f3effa] p-1 rounded-xl mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                    mode === 'signin' ? 'bg-white text-[#330285] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-2 text-sm font-semibold rounded-lg transition cursor-pointer ${
                    mode === 'signup' ? 'bg-white text-[#330285] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Error Banner */}
            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
                {errorMsg}
              </div>
            )}

            {/* Success Banner */}
            {successMsg && (
              <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Full Name (Sign Up only) */}
              {mode === 'signup' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Aarav Sharma"
                      className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                    />
                  </div>
                </div>
              )}

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  College or Personal Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g., aarav@college.ac.in"
                    className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                  />
                </div>

                {mode === 'signup' && email.includes('@') && (
                  <div className={`mt-2 flex items-start gap-2 text-xs p-2.5 rounded-lg ${
                    isCollegeEmail ? 'bg-emerald-50 text-emerald-700' : 'bg-[#f3effa] text-[#330285]'
                  }`}>
                    {isCollegeEmail ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>College email detected! You will get a <strong>Verified Student</strong> badge.</span>
                      </>
                    ) : (
                      <>
                        <Info className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>Tip: Use a <strong>.ac.in</strong> or <strong>.edu</strong> email to earn a Verified Student badge.</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Password (Sign In & Sign Up) */}
              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-sm font-medium text-slate-700">
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-semibold text-[#330285] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#330285]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {mode === 'signup' && <PasswordStrength password={password} />}
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#330285] hover:bg-[#260166] disabled:bg-[#330285]/60 text-white font-semibold text-sm rounded-xl shadow-sm transition cursor-pointer"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'signup'
                  ? 'Create My Account'
                  : mode === 'forgot'
                  ? 'Send Reset Link'
                  : 'Sign In to CozyGrad'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}