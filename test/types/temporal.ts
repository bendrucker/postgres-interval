import type { IPostgresInterval } from '../..'

declare const interval: IPostgresInterval

export const duration: Temporal.Duration = interval.toTemporalDuration()
