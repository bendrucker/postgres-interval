declare namespace PostgresInterval {
  type TemporalDuration = typeof globalThis extends {
    Temporal: { Duration: new (...args: never[]) => infer D }
  } ? D : unknown;

  export interface IPlainPostgresInterval {
    years: number;
    months: number;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    milliseconds: number;
  }

  export interface IPostgresInterval extends IPlainPostgresInterval {
    /**
     * Returns an interval string. This allows the interval object to be passed into prepared statements.
     *
     * ```js
     * var parse = require('postgres-interval')
     * var interval = parse('01:02:03')
     * // => { hours: 1, minutes: 2, seconds: 3 }
     * interval.toPostgres()
     * // 1 hour 2 minutes 3 seconds
     * ```
     */
    toPostgres(): string;

    /**
     * Returns an [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601#Durations) compliant string, for example P0Y0M0DT0H9M0S.
     *
     * Also available as {@link toISOString toISOString}.
     *
     * Throws a `RangeError` for infinite intervals.
     *
     * ```js
     * var parse = require('postgres-interval')
     * var interval = parse('01:02:03')
     * // => { hours: 1, minutes: 2, seconds: 3 }
     * interval.toISO()
     * // P0Y0M0DT1H2M3S
     * ```
     */
    toISO(): string;
    /**
     * Returns an [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601#Durations) compliant string, for example P0Y0M0DT0H9M0S.
     *
     * Also available as {@link toISO toISO} for backwards compatibility.
     *
     * Throws a `RangeError` for infinite intervals.
     *
     * ```js
     * var parse = require('postgres-interval')
     * var interval = parse('01:02:03')
     * // => { hours: 1, minutes: 2, seconds: 3 }
     * interval.toISOString()
     * // P0Y0M0DT1H2M3S
     * ```
     */
    toISOString(): string;
    /**
     * Returns an [ISO 8601](https://en.wikipedia.org/wiki/ISO_8601#Durations) compliant string shortened to minimum length, for example `PT9M`.
     *
     * Throws a `RangeError` for infinite intervals.
     *
     * ```js
     * var parse = require('postgres-interval')
     * var interval = parse('01:02:03')
     * // => { hours: 1, minutes: 2, seconds: 3 }
     * interval.toISOStringShort()
     * // PT1H2M3S
     * ```
     */
    toISOStringShort(): string;
    /**
     * Returns a [`Temporal.Duration`](https://tc39.es/proposal-temporal/docs/duration.html) representing the interval.
     *
     * Requires `globalThis.Temporal` (Node 26+, or a polyfill assigned to the global). Throws otherwise.
     *
     * Postgres mixed-sign intervals (e.g. `1 mon -1 days`) throw a `RangeError`, because `Temporal.Duration` requires a single sign across all fields. Infinite intervals throw a `RangeError` too.
     *
     * The return type is `Temporal.Duration` when your project declares a global `Temporal` (the `esnext.temporal` lib, or a polyfill's global types), and `unknown` otherwise.
     *
     * ```js
     * var parse = require('postgres-interval')
     * var interval = parse('01:02:03')
     * // => { hours: 1, minutes: 2, seconds: 3 }
     * interval.toTemporalDuration().toString()
     * // PT1H2M3S
     * ```
     */
    toTemporalDuration(): TemporalDuration;
  }
}

declare const PostgresInterval: {
  /**
   * Parse Postgres interval columns.
   *
   * ```js
   * var parse = require('postgres-interval')
   * var interval = parse('01:02:03')
   * // => { hours: 1, minutes: 2, seconds: 3 }
   * interval.toPostgres()
   * // 1 hour 2 minutes 3 seconds
   * interval.toISOString()
   * // P0Y0M0DT1H2M3S
   * interval.toISOStringShort()
   * // PT1H2M3S
   * ```
   *
   * For `infinity` and `-infinity` (Postgres 17+), every field is `Infinity` or `-Infinity`.
   *
   * @param raw A Postgres interval string.
   */
  (raw?: string): PostgresInterval.IPostgresInterval;
  new (raw?: string): PostgresInterval.IPostgresInterval;

  /**
   * Parses a Postgres interval string into a plain object, without the methods of {@link PostgresInterval.IPostgresInterval}.
   *
   * ```js
   * var PostgresInterval = require('postgres-interval')
   * PostgresInterval.parse('01:02:03')
   * // => { years: 0, months: 0, days: 0, hours: 1, minutes: 2, seconds: 3, milliseconds: 0 }
   * ```
   */
  parse(raw: string): PostgresInterval.IPlainPostgresInterval;
};

export = PostgresInterval;
