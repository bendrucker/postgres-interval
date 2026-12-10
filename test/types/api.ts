import PostgresInterval = require('../..')

export const empty: PostgresInterval.IPostgresInterval = PostgresInterval()

export const parsed: PostgresInterval.IPlainPostgresInterval = PostgresInterval.parse('01:02:03')

// @ts-expect-error parse returns a plain object without the methods
PostgresInterval.parse('01:02:03').toPostgres()
