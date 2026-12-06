/**
 * How long a closed request stays visible. After this many days its record is deleted from Queueless.
 * The case system keeps its own record for as long as the council's records policy says.
 */
import { addDays, type Ymd } from './dates'

export const RETENTION_DAYS = 28

/** The day a closed request's record is deleted. */
export const removalDate = (closedOn: Ymd) => addDays(closedOn, RETENTION_DAYS)
