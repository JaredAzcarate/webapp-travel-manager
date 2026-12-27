/**
 * Phase 1 analytics contracts.
 *
 * Business rules:
 * - New member: registration.isFirstTimeConvert === true
 * - "Barrio" grouping: chapel (chapelId)
 * - Visits counted only when participationStatus === "ACTIVE"
 * - Year: calendar year of caravan.departureAt
 * - membersByChapel: share of ALL ACTIVE members by chapel (not only new)
 * - peopleByOrdinanceType: distinct registration.id with ≥1 ordinance of that type
 * - personalOrdinanceSessions: count of personal Investidura session rows
 *   (isPersonal === true AND catalog ordinance name, trim + lowercase,
 *   includes "investidura")
 * - uniquePeople: distinct ACTIVE participants by normalized phone + fullName
 *   (trim + lowercase). Same person only when both match, so family members
 *   sharing a guardian phone still count separately.
 */

/** Input for yearly analytics aggregation. */
export interface YearlyAnalyticsQuery {
  /** Calendar year of caravan.departureAt (e.g. 2026). */
  year: number;
}

/** New-member count for a single chapel ("barrio"). */
export interface ChapelNewMembersStat {
  chapelId: string;
  /** Display name when resolved; optional for aggregation without a chapel join. */
  chapelName?: string;
  /** Count of registrations with isFirstTimeConvert === true in the year. */
  count: number;
}

/**
 * Share of ACTIVE year registrations by chapel ("barrio").
 * percentage = (count / totalActiveRegistrations) * 100
 */
export interface ChapelMembersShareStat {
  chapelId: string;
  chapelName?: string;
  /** ACTIVE registrations in this chapel for the year. */
  count: number;
  /** Percentage of total ACTIVE registrations (1 decimal). */
  percentage: number;
}

/**
 * Distinct people (registration.id) with ≥1 ordinance row of a given type
 * among ACTIVE year registrations.
 */
export interface OrdinanceTypePeopleStat {
  ordinanceId: string;
  ordinanceName?: string;
  /** Distinct registration ids with at least one row of this ordinance type. */
  peopleCount: number;
}

/**
 * How many trips a phone participated in during the year.
 * Only ACTIVE participation counts; visitCount = distinct caravanId
 * (not registration docs — guardian phones are shared by minors).
 */
export interface PersonVisitFrequencyStat {
  /** Contact phone used as cross-caravan key (may be shared by a household). */
  phone: string;
  /** Latest or most representative full name when available. */
  fullName?: string;
  /** Number of distinct caravans with at least one ACTIVE registration for this phone. */
  visitCount: number;
  /** Optional registration ids linked to those trips (may be > visitCount). */
  registrationIds?: string[];
}

/**
 * Aggregated yearly analytics result (Phase 1 + ordinance enhancements).
 *
 * Metrics:
 * - totalNewMembers + newMembersByChapel
 * - membersByChapel (ACTIVE share % by chapel)
 * - peopleByOrdinanceType (distinct people per ordinance type)
 * - personalOrdinanceSessions (personal Investidura session rows)
 * - personVisitFrequencies (visits per phone)
 * - uniquePeople (distinct participants by phone + fullName)
 */
export interface YearlyAnalyticsSummary {
  year: number;
  /** Caravans (trips) whose departureAt falls in this calendar year. */
  totalTrips: number;
  /** Total new members (isFirstTimeConvert) across all chapels in the year. */
  totalNewMembers: number;
  /** New members grouped by chapel ("barrio"). */
  newMembersByChapel: ChapelNewMembersStat[];
  /** ACTIVE members share by chapel (count + percentage of total ACTIVE). */
  membersByChapel: ChapelMembersShareStat[];
  /** Distinct people per ordinance type among ACTIVE year registrations. */
  peopleByOrdinanceType: OrdinanceTypePeopleStat[];
  /**
   * Personal Investidura session/rows across ACTIVE year regs:
   * isPersonal === true AND catalog ordinance name (trim + lowercase)
   * includes "investidura".
   */
  personalOrdinanceSessions: number;
  /** Visit frequency per person (phone) for ACTIVE registrations in the year. */
  personVisitFrequencies: PersonVisitFrequencyStat[];
  /** Optional: total ACTIVE registrations in the year (useful for later charts). */
  totalActiveRegistrations?: number;
  /**
   * Optional: distinct participants with at least one ACTIVE visit in the year.
   * Identity is normalized phone + fullName (trim + lowercase).
   */
  uniquePeople?: number;
}

/** Alias for service/API return typing. */
export type YearlyAnalyticsResult = YearlyAnalyticsSummary;
