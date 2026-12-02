/** Работа с датами и временем через Temporal API. */

export const timeZone = (): string => Temporal.Now.timeZoneId()

export const instantFrom = (iso: string): Temporal.Instant =>
  Temporal.Instant.from(iso)

export const zonedFromInstant = (
  iso: string,
): Temporal.ZonedDateTime =>
  instantFrom(iso).toZonedDateTimeISO(timeZone())

/** ISO-строка с миллисекундной точностью — безопасна для строковой сортировки. */
export const instantToIso = (instant: Temporal.Instant): string =>
  instant.toString({ smallestUnit: 'millisecond' })

export const nowIso = (): string => instantToIso(Temporal.Now.instant())

export const nowMilliseconds = (): number =>
  Temporal.Now.instant().epochMilliseconds

export const currentPlainDate = (): Temporal.PlainDate =>
  Temporal.Now.plainDateISO(timeZone())

export const plainDateFromInstant = (iso: string): Temporal.PlainDate =>
  instantFrom(iso).toZonedDateTimeISO(timeZone()).toPlainDate()

export const plainDateFromKey = (key: string): Temporal.PlainDate =>
  Temporal.PlainDate.from(key)

/** Локальная дата → ISO-инстант (по умолчанию полдень). */
export const plainDateToInstantIso = (
  date: Temporal.PlainDate,
  time = '12:00',
): string =>
  instantToIso(
    date
      .toZonedDateTime({
        timeZone: timeZone(),
        plainTime: Temporal.PlainTime.from(time),
      })
      .toInstant(),
  )

export const startOfDayIso = (date: Temporal.PlainDate): string =>
  plainDateToInstantIso(date, '00:00')

export const yearMonthFromInstant = (
  iso: string,
): Temporal.PlainYearMonth =>
  plainDateFromInstant(iso).toPlainYearMonth()

export const monthStartIso = (month: Temporal.PlainYearMonth): string =>
  startOfDayIso(month.toPlainDate({ day: 1 }))

export const nextMonthStartIso = (month: Temporal.PlainYearMonth): string =>
  startOfDayIso(month.add({ months: 1 }).toPlainDate({ day: 1 }))

export const dayKey = (iso: string): string =>
  plainDateFromInstant(iso).toString()

export const startOfWeek = (date: Temporal.PlainDate): Temporal.PlainDate =>
  date.subtract({ days: date.dayOfWeek - 1 })

export const addDays = (
  date: Temporal.PlainDate,
  days: number,
): Temporal.PlainDate => date.add({ days })

export const daysBetween = (
  from: Temporal.PlainDate,
  to: Temporal.PlainDate,
): number => from.until(to, { largestUnit: 'days' }).days
