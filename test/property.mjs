import test from 'tape'
import * as hegel from '@hegeldev/hegel'
import * as gs from '@hegeldev/hegel/generators'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const PostgresInterval = require('../')

const USECS_PER_SECOND = 1000000n
const USECS_PER_MINUTE = 60n * USECS_PER_SECOND
const USECS_PER_HOUR = 60n * USECS_PER_MINUTE
const USECS_PER_DAY = 24n * USECS_PER_HOUR

// A Postgres interval is stored as int32 months, int32 days and int64 microseconds
const months = gs.oneOf(
  gs.integers({ minValue: -30, maxValue: 30 }),
  gs.integers({ minValue: -2147483648, maxValue: 2147483647 })
)
const days = gs.oneOf(
  gs.integers({ minValue: -40, maxValue: 40 }),
  gs.integers({ minValue: -2147483648, maxValue: 2147483647 })
)
const microseconds = gs.oneOf(
  gs.just(0n),
  gs.bigIntegers({ minValue: -USECS_PER_MINUTE, maxValue: USECS_PER_MINUTE }),
  gs.bigIntegers({ minValue: -3n * USECS_PER_DAY, maxValue: 3n * USECS_PER_DAY }),
  gs.bigIntegers({ minValue: -(10n ** 9n), maxValue: 10n ** 9n }).map((seconds) => seconds * USECS_PER_SECOND),
  gs.bigIntegers({ minValue: -(2n ** 63n), maxValue: 2n ** 63n - 1n })
)

function drawInterval (tc) {
  return { months: tc.draw(months), days: tc.draw(days), microseconds: tc.draw(microseconds) }
}

// The fields Postgres breaks a stored interval into for output (interval2itm)
function fieldsOf ({ months, days, microseconds }) {
  const sign = microseconds < 0n ? -1 : 1
  const abs = microseconds < 0n ? -microseconds : microseconds

  return {
    years: Math.trunc(months / 12) + 0,
    months: (months % 12) + 0,
    days,
    hours: sign * Number(abs / USECS_PER_HOUR) + 0,
    minutes: sign * Number(abs / USECS_PER_MINUTE % 60n) + 0,
    seconds: sign * Number(abs / USECS_PER_SECOND % 60n) + 0,
    microseconds: sign * Number(abs % USECS_PER_SECOND) + 0
  }
}

// Renders an interval as Postgres does with the default IntervalStyle (postgres),
// following EncodeInterval in src/backend/utils/adt/datetime.c
function render (interval) {
  const { years, months, days } = fieldsOf(interval)
  let output = ''
  let isZero = true
  let isBefore = false

  for (const [value, unit] of [[years, 'year'], [months, 'mon'], [days, 'day']]) {
    if (value === 0) continue
    output += (isZero ? '' : ' ') + (isBefore && value > 0 ? '+' : '') + value + ' ' + unit + (value === 1 ? '' : 's')
    isBefore = value < 0
    isZero = false
  }

  if (isZero || interval.microseconds !== 0n) {
    const negative = interval.microseconds < 0n
    const abs = negative ? -interval.microseconds : interval.microseconds
    const pad = (n) => String(n).padStart(2, '0')

    output += (isZero ? '' : ' ') + (negative ? '-' : isBefore ? '+' : '') +
      pad(abs / USECS_PER_HOUR) + ':' + pad(abs / USECS_PER_MINUTE % 60n) + ':' + pad(abs / USECS_PER_SECOND % 60n)

    const fraction = abs % USECS_PER_SECOND
    if (fraction) output += '.' + String(fraction).padStart(6, '0').replace(/0+$/, '')
  }

  return output
}

function fieldsOfParsed (parsed) {
  return {
    years: parsed.years,
    months: parsed.months,
    days: parsed.days,
    hours: parsed.hours,
    minutes: parsed.minutes,
    seconds: parsed.seconds,
    microseconds: Math.round(parsed.milliseconds * 1000)
  }
}

// Compares with Object.is, so a -0 field fails
function assertFields (actual, expected, input) {
  for (const key of Object.keys(expected)) {
    if (!Object.is(actual[key], expected[key])) {
      throw new Error(`${input}: ${key} is ${actual[key]}, expected ${expected[key]}`)
    }
  }
}

// Splits a decimal number of seconds into whole seconds and microseconds
function readSeconds (value) {
  const sign = value.startsWith('-') ? -1 : 1
  const [whole, fraction = ''] = value.replace('-', '').split('.')

  return {
    seconds: sign * Number(whole) + 0,
    microseconds: sign * Number(fraction.padEnd(6, '0')) + 0
  }
}

const units = {
  year: 'years',
  month: 'months',
  day: 'days',
  hour: 'hours',
  minute: 'minutes',
  second: 'seconds'
}

// Reads the "<number> <unit>" pairs that toPostgres writes, one per nonzero field
function readPostgresInput (input) {
  const fields = { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0, microseconds: 0 }
  if (input === '0') return fields

  const parts = input.split(' ')
  for (let i = 0; i < parts.length; i += 2) {
    const value = parts[i]
    const unit = parts[i + 1]
    const singular = unit.replace(/s$/, '')

    if (!/^-?\d+(\.\d+)?$/.test(value) || !units[singular] || (unit === singular) !== (value === '1')) {
      throw new Error(`${input}: unexpected "${value} ${unit}"`)
    }

    if (singular === 'second') {
      Object.assign(fields, readSeconds(value))
    } else {
      fields[units[singular]] = Number(value)
    }
  }

  return fields
}

const isoFields = ['years', 'months', 'days', 'hours', 'minutes', 'seconds']

// Reads P[nY][nM][nD][T[nH][nM][nS]], where each n may be negative
function readISO (input, { short }) {
  const match = /^P(?=.)(?:(-?\d+)Y)?(?:(-?\d+)M)?(?:(-?\d+)D)?(?:T(?=.)(?:(-?\d+)H)?(?:(-?\d+)M)?(?:(-?\d+(?:\.\d+)?)S)?)?$/.exec(input)
  if (!match) throw new Error(`${input}: not an ISO 8601 duration`)

  const fields = { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0, microseconds: 0 }
  isoFields.forEach((key, i) => {
    const value = match[i + 1]
    if (value === undefined) {
      if (!short) throw new Error(`${input}: missing ${key}`)
      return
    }
    if (short && Number(value) === 0 && input !== 'PT0S') throw new Error(`${input}: zero ${key} in short form`)
    if (key === 'seconds') {
      Object.assign(fields, readSeconds(value))
    } else {
      fields[key] = Number(value)
    }
  })

  return fields
}

test('parse recovers the fields of every interval Postgres outputs', (t) => {
  hegel.test((tc) => {
    const interval = drawInterval(tc)
    const output = render(interval)
    const expected = fieldsOf(interval)

    assertFields(fieldsOfParsed(PostgresInterval(output)), expected, output)
    assertFields(fieldsOfParsed(PostgresInterval.parse(output)), expected, output)
  }, { testCases: 1000 })
  t.end()
})

test('toPostgres writes each nonzero field as a value and unit', (t) => {
  hegel.test((tc) => {
    const interval = drawInterval(tc)
    const parsed = PostgresInterval(render(interval))
    const input = parsed.toPostgres()

    assertFields(readPostgresInput(input), fieldsOf(interval), input)
  }, { testCases: 1000 })
  t.end()
})

test('toISOString and toISOStringShort write every field', (t) => {
  hegel.test((tc) => {
    const interval = drawInterval(tc)
    const parsed = PostgresInterval(render(interval))
    const expected = fieldsOf(interval)

    assertFields(readISO(parsed.toISOString(), { short: false }), expected, parsed.toISOString())
    assertFields(readISO(parsed.toISOStringShort(), { short: true }), expected, parsed.toISOStringShort())
  }, { testCases: 1000 })
  t.end()
})

if (typeof globalThis.Temporal !== 'undefined') {
  test('toTemporalDuration matches the fields, or throws RangeError for mixed signs', (t) => {
    hegel.test((tc) => {
      const interval = drawInterval(tc)
      const output = render(interval)
      const expected = fieldsOf(interval)
      const signs = new Set(Object.values(expected).filter(Boolean).map(Math.sign))

      let duration
      try {
        duration = PostgresInterval(output).toTemporalDuration()
      } catch (err) {
        if (signs.size > 1 && err instanceof RangeError) return
        throw err
      }

      if (signs.size > 1) throw new Error(`${output}: expected RangeError for mixed signs`)

      assertFields({
        years: duration.years,
        months: duration.months,
        days: duration.days,
        hours: duration.hours,
        minutes: duration.minutes,
        seconds: duration.seconds,
        microseconds: duration.milliseconds * 1000 + duration.microseconds
      }, expected, output)
    }, { testCases: 1000 })
    t.end()
  })
} else {
  test.skip('toTemporalDuration matches the fields (Temporal unavailable)')
}
