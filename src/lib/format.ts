const ruNumber = new Intl.NumberFormat('ru-RU')

export const formatNumber = (value: number): string => {
  return ruNumber.format(Math.round(value))
};

/** 80 → «80», 82.5 → «82,5» */
export const formatWeight = (value: number): string => {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
};

/** Секунды → «45 мин» / «1 ч 25 мин», 0 → «—». */
export const formatWorkoutDuration = (totalSeconds: number): string => {
  if (totalSeconds <= 0) return '—'
  const minutes = Math.max(0, Math.round(totalSeconds / 60))
  if (minutes < 60) return `${minutes} мин`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest > 0 ? `${hours} ч ${rest} мин` : `${hours} ч`
};

const SHORT_MONTHS = [
  'янв',
  'фев',
  'мар',
  'апр',
  'мая',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
]

/** ISO-дата → «22 ноя» в локальном часовом поясе. */
export const formatShortDate = (iso: string): string => {
  const date = new Date(iso)
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`
};

export const formatLongDate = (iso: string): string => {
  return new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(iso))
};

/** «сегодня», «вчера», «3 дня назад», «2 нед. назад». */
export const formatRelativeDate = (
  iso: string,
  base = new Date(),
): string => {
  const date = new Date(iso)
  const today = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  const target = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  )
  const days = Math.round(
    (today.getTime() - target.getTime()) / 86_400_000,
  )

  if (days <= 0) return 'сегодня'
  if (days === 1) return 'вчера'
  if (days < 7) return `${days} дн. назад`
  if (days < 30) return `${Math.floor(days / 7)} нед. назад`
  if (days < 365) return `${Math.floor(days / 30)} мес. назад`
  return `${Math.floor(days / 365)} г. назад`
}

/** Секунды → «6:20» (часы и минуты). */
export const formatHoursMinutes = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  return `${hours}:${String(minutes).padStart(2, '0')}`
};

/** Секунды → «мм:сс» */
export const formatClock = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
};
