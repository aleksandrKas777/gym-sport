const ruNumber = new Intl.NumberFormat('ru-RU')

export const formatNumber = (value: number): string => {
  return ruNumber.format(Math.round(value))
};

/** 80 → «80», 82.5 → «82,5» */
export const formatWeight = (value: number): string => {
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',')
};

export const formatTons = (kg: number): string => {
  return `${(kg / 1000).toFixed(1).replace('.', ',')} т`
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
