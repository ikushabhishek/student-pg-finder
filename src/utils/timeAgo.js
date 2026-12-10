export function formatPostedTime(dateString) {
  if (!dateString) return ''
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const diffMs = now - date
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  let relative = ''
  if (diffMins < 1) {
    relative = 'Just now'
  } else if (diffMins < 60) {
    relative = `${diffMins} min${diffMins === 1 ? '' : 's'} ago`
  } else if (diffHours < 24) {
    relative = `${diffHours} hr${diffHours === 1 ? '' : 's'} ago`
  } else if (diffDays === 1) {
    relative = 'Yesterday'
  } else if (diffDays < 7) {
    relative = `${diffDays} days ago`
  } else if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7)
    relative = `${weeks} week${weeks === 1 ? '' : 's'} ago`
  } else if (diffDays < 365) {
    const months = Math.floor(diffDays / 30)
    relative = `${months} month${months === 1 ? '' : 's'} ago`
  } else {
    const years = Math.floor(diffDays / 365)
    relative = `${years} year${years === 1 ? '' : 's'} ago`
  }

  const exactDate = date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  return `Posted ${relative} • ${exactDate}`
}