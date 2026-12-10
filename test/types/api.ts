import PostgresInterval = require('../..')

export const empty: PostgresInterval.IPostgresInterval = PostgresInterval()

export const parsed: number = PostgresInterval.parse('01:02:03').hours
