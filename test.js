'use strict'

const test = require('tape')
const interval = require('./')
const PostgresInterval = require('./')

test(function (t) {
  t.test('parser', function (t) {
    t.equal(Object.assign(interval(), { milliseconds: 1000 }).toPostgres(), '1 second')
    t.deepEqual(interval('01:02:03.456'), Object.assign(new PostgresInterval(), {
      hours: 1,
      minutes: 2,
      seconds: 3,
      milliseconds: 456
    }))
    t.deepEqual(interval('-01:02:03.456'), Object.assign(new PostgresInterval(), {
      hours: -1,
      minutes: -2,
      seconds: -3,
      milliseconds: -456
    }))

    t.equal(interval('00:00:00-5').milliseconds, 0, 'invalid interval format')
    t.equal(interval('00:00:00.5').milliseconds, 500)
    t.equal(interval('00:00:00.50').milliseconds, 500)
    t.equal(interval('00:00:00.500').milliseconds, 500)
    t.equal(interval('00:00:00.5000').milliseconds, 500)
    t.equal(interval('00:00:00.100500').milliseconds, 100.5)
    t.equal(interval('00:00:00.1005005').milliseconds, 100.5005)
    t.equal(interval('00:00:00.05').milliseconds, 50)
    t.equal(interval('00:00:00.005').milliseconds, 5)
    t.equal(interval('00:00:00.0005').milliseconds, 0.5)
    t.equal(interval('00:00:00.00005').milliseconds, 0.05)
    t.equal(interval('00:00:00.000005').milliseconds, 0.005)
    t.equal(interval('00:00:00.0000005').milliseconds, 0.0005)

    t.test('zero', function (t) {
      const result = interval('00:00:00')
      t.equal(result.years, 0)
      t.equal(result.months, 0)
      t.equal(result.days, 0)
      t.equal(result.hours, 0)
      t.equal(result.seconds, 0)
      t.equal(result.milliseconds, 0)

      t.end()
    })

    t.test('empty', function (t) {
      const result = interval('')
      t.equal(result.years, 0)
      t.equal(result.months, 0)
      t.equal(result.days, 0)
      t.equal(result.hours, 0)
      t.equal(result.seconds, 0)
      t.equal(result.milliseconds, 0)

      t.end()
    })

    t.test('infinity', function (t) {
      const fields = ['years', 'months', 'days', 'hours', 'minutes', 'seconds', 'milliseconds']

      fields.forEach(function (field) {
        t.equal(interval('infinity')[field], Infinity, field)
        t.equal(interval('-infinity')[field], -Infinity, field)
        t.equal(PostgresInterval.parse('infinity')[field], Infinity, field)
        t.equal(PostgresInterval.parse('-infinity')[field], -Infinity, field)
      })

      t.end()
    })

    t.end()
  })

  t.test('toPostgres', function (t) {
    t.equal(interval('01:02:03').toPostgres(), '1 hour 2 minutes 3 seconds')
    t.equal(interval('100:02:03').toPostgres(), '100 hours 2 minutes 3 seconds')
    t.equal(interval('1 year -32 days').toPostgres(), '1 year -32 days')
    t.equal(interval('1 day -00:00:03').toPostgres(), '1 day -3 seconds')
    t.equal(interval('00:00:00').toPostgres(), '0')
    t.equal(interval('00:00:01.100').toPostgres(), '1.1 seconds')
    t.equal(interval('00:00:00.5').toPostgres(), '0.5 seconds')
    t.equal(interval('00:00:00.100500').toPostgres(), '0.1005 seconds')
    t.equal(interval('00:00:00.123456').toPostgres(), '0.123456 seconds')
    t.equal(interval('-00:00:00.123456').toPostgres(), '-0.123456 seconds')
    t.equal(interval('-00:00:59.999999').toPostgres(), '-59.999999 seconds')
    t.equal(interval('00:00:01.000001').toPostgres(), '1.000001 seconds')
    t.equal(interval('00:00:00.000105').toPostgres(), '0.000105 seconds')
    t.equal(interval('-00:00:00.000105').toPostgres(), '-0.000105 seconds')
    t.equal(interval('infinity').toPostgres(), 'infinity')
    t.equal(interval('-infinity').toPostgres(), '-infinity')

    t.end()
  })

  t.test('toISOString', function (t) {
    t.equal(interval('01:02:03').toISOString(), 'P0Y0M0DT1H2M3S')
    t.equal(interval('100:02:03').toISOString(), 'P0Y0M0DT100H2M3S')
    t.equal(interval('1 year -32 days').toISOString(), 'P1Y0M-32DT0H0M0S')
    t.equal(interval('1 day -00:00:03').toISOString(), 'P0Y0M1DT0H0M-3S')
    t.equal(interval('00:00:00').toISOString(), 'P0Y0M0DT0H0M0S')
    t.equal(interval('00:00:00.0').toISOString(), 'P0Y0M0DT0H0M0S')
    t.equal(interval('00:00:01.100').toISOString(), 'P0Y0M0DT0H0M1.1S')
    t.equal(interval('00:00:00.5').toISOString(), 'P0Y0M0DT0H0M0.5S')
    t.equal(interval('00:00:00.100500').toISOString(), 'P0Y0M0DT0H0M0.1005S')
    t.equal(interval('00:00:00.123456').toISOString(), 'P0Y0M0DT0H0M0.123456S')
    t.equal(interval('-00:00:00.123456').toISOString(), 'P0Y0M0DT0H0M-0.123456S')
    t.equal(interval('-00:00:59.999999').toISOString(), 'P0Y0M0DT0H0M-59.999999S')
    t.equal(interval('00:00:01.000001').toISOString(), 'P0Y0M0DT0H0M1.000001S')
    t.equal(interval('-00:00:00.000105').toISOString(), 'P0Y0M0DT0H0M-0.000105S')
    t.throws(function () { interval('infinity').toISOString() }, RangeError)
    t.throws(function () { interval('-infinity').toISOString() }, RangeError)
    t.end()
  })

  t.test('toISO', function (t) {
    t.equal(interval('01:02:03').toISOString(), 'P0Y0M0DT1H2M3S')
    t.equal(interval('100:02:03').toISOString(), 'P0Y0M0DT100H2M3S')
    t.end()
  })

  t.test('toISOStringShort', function (t) {
    t.equal(interval('01:02:03').toISOStringShort(), 'PT1H2M3S')
    t.equal(interval('100:02:03').toISOStringShort(), 'PT100H2M3S')
    t.equal(interval('1 year -32 days').toISOStringShort(), 'P1Y-32D')
    t.equal(interval('1 day -00:00:03').toISOStringShort(), 'P1DT-3S')
    t.equal(interval('00:00:00').toISOStringShort(), 'PT0S')
    t.equal(interval('00:00:00.0').toISOStringShort(), 'PT0S')
    t.equal(interval('00:00:01.100').toISOStringShort(), 'PT1.1S')
    t.equal(interval('00:00:00.5').toISOStringShort(), 'PT0.5S')
    t.equal(interval('00:00:00.100500').toISOStringShort(), 'PT0.1005S')
    t.equal(interval('00:00:00.123456').toISOStringShort(), 'PT0.123456S')
    t.equal(interval('-00:00:00.123456').toISOStringShort(), 'PT-0.123456S')
    t.equal(interval('00:00:00.000105').toISOStringShort(), 'PT0.000105S')
    t.throws(function () { interval('infinity').toISOStringShort() }, RangeError)
    t.throws(function () { interval('-infinity').toISOStringShort() }, RangeError)
    t.end()
  })

  if (typeof globalThis.Temporal !== 'undefined') {
    t.test('toTemporalDuration', function (t) {
      const simple = interval('01:02:03').toTemporalDuration()
      t.equal(simple.hours, 1)
      t.equal(simple.minutes, 2)
      t.equal(simple.seconds, 3)

      const full = interval('1 year 2 mons 3 days 04:05:06').toTemporalDuration()
      t.equal(full.years, 1)
      t.equal(full.months, 2)
      t.equal(full.days, 3)
      t.equal(full.hours, 4)
      t.equal(full.minutes, 5)
      t.equal(full.seconds, 6)

      const subSecond = interval('00:00:00.123456').toTemporalDuration()
      t.equal(subSecond.milliseconds, 123)
      t.equal(subSecond.microseconds, 456)

      t.throws(function () {
        interval('1 mon -1 days').toTemporalDuration()
      }, RangeError, 'mixed-sign interval throws')

      t.throws(function () {
        interval('infinity').toTemporalDuration()
      }, RangeError, 'infinite interval throws')

      const negative = interval('-01:02:03').toTemporalDuration()
      t.equal(negative.sign, -1)
      t.equal(negative.hours, -1)
      t.equal(negative.minutes, -2)
      t.equal(negative.seconds, -3)

      t.end()
    })
  } else {
    t.skip('toTemporalDuration (Temporal unavailable)')
  }

  t.end()
})
