import { Check, X } from 'lucide-react'

export function checkPasswordRules(password) {
  return {
    length: password.length >= 6,
    lower: /[a-z]/.test(password),
    upper: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }
}

export function isPasswordStrong(password) {
  const rules = checkPasswordRules(password)
  return Object.values(rules).every(Boolean)
}

export default function PasswordStrength({ password }) {
  if (!password) return null

  const rules = checkPasswordRules(password)
  const score = Object.values(rules).filter(Boolean).length

  let strengthLabel = 'Weak'
  let barColor = 'bg-red-500'
  let textColor = 'text-red-600'
  let barWidth = 'w-1/3'

  if (score === 3 || score === 4) {
    strengthLabel = 'Medium'
    barColor = 'bg-amber-500'
    textColor = 'text-amber-600'
    barWidth = 'w-2/3'
  } else if (score === 5) {
    strengthLabel = 'Strong'
    barColor = 'bg-emerald-500'
    textColor = 'text-emerald-600'
    barWidth = 'w-full'
  }

  const items = [
    { key: 'lower', label: '1 lowercase (a-z)', met: rules.lower },
    { key: 'upper', label: '1 uppercase (A-Z)', met: rules.upper },
    { key: 'number', label: '1 number (0-9)', met: rules.number },
    { key: 'special', label: '1 special (!@#$)', met: rules.special },
    { key: 'length', label: '6+ characters', met: rules.length },
  ]

  return (
    <div className="mt-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
      {/* Strength Bar */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600 font-medium">Password strength:</span>
        <span className={`font-bold ${textColor}`}>{strengthLabel}</span>
      </div>
      <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
        <div className={`h-full ${barColor} ${barWidth} transition-all duration-300`} />
      </div>

      {/* Rules Checklist */}
      <div className="grid grid-cols-2 gap-1.5 pt-1">
        {items.map((item) => (
          <div
            key={item.key}
            className={`flex items-center gap-1.5 text-[11px] ${
              item.met ? 'text-emerald-700 font-medium' : 'text-slate-500'
            }`}
          >
            {item.met ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <X className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            )}
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}