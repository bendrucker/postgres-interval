import type { IPostgresInterval } from '../..'

declare const interval: IPostgresInterval

export const duration: unknown = interval.toTemporalDuration()
