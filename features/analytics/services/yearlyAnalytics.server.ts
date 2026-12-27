import { toDate } from "@/common/utils/timestamp.utils";
import { caravanRepositoryServer } from "@/features/caravans/repositories/caravans.repository.server";
import { chapelRepositoryServer } from "@/features/chapels/repositories/chapels.repository.server";
import { ordinanceRepositoryServer } from "@/features/ordinances/repositories/ordinances.repository.server";
import { registrationRepositoryServer } from "@/features/registrations/repositories/registrations.repository.server";
import type { RegistrationWithId } from "@/features/registrations/models/registrations.model";
import type {
  ChapelMembersShareStat,
  ChapelNewMembersStat,
  OrdinanceTypePeopleStat,
  PersonVisitFrequencyStat,
  YearlyAnalyticsSummary,
} from "../models/analytics.model";

/**
 * Aggregates yearly analytics for the given calendar year
 * (based on caravan.departureAt).
 */
export async function getYearlyAnalyticsSummary(
  year: number
): Promise<YearlyAnalyticsSummary> {
  const [caravans, chapels, ordinances] = await Promise.all([
    caravanRepositoryServer.getAll(),
    chapelRepositoryServer.getAll(),
    ordinanceRepositoryServer.getAll(),
  ]);

  const chapelNameById = new Map(chapels.map((chapel) => [chapel.id, chapel.name]));
  const ordinanceNameById = new Map(
    ordinances.map((ordinance) => [ordinance.id, ordinance.name])
  );

  const yearCaravans = caravans.filter(
    (caravan) => toDate(caravan.departureAt)?.getFullYear() === year
  );

  const registrationBatches = await Promise.all(
    yearCaravans.map((caravan) =>
      registrationRepositoryServer.getFiltered(caravan.id, {
        participationStatus: "ACTIVE",
      })
    )
  );

  const activeRegistrations = registrationBatches.flat();
  const totalActiveRegistrations = activeRegistrations.length;

  const newMemberRegistrations = activeRegistrations.filter(
    (registration) => registration.isFirstTimeConvert === true
  );

  const newMembersByChapel = buildNewMembersByChapel(
    newMemberRegistrations,
    chapelNameById
  );

  const membersByChapel = buildMembersByChapel(
    activeRegistrations,
    chapelNameById,
    totalActiveRegistrations
  );

  const peopleByOrdinanceType = buildPeopleByOrdinanceType(
    activeRegistrations,
    ordinanceNameById
  );

  const personalOrdinanceSessions = countPersonalOrdinanceSessions(
    activeRegistrations,
    ordinanceNameById
  );

  const personVisitFrequencies =
    buildPersonVisitFrequencies(activeRegistrations);

  const uniquePeople = countUniqueParticipants(activeRegistrations);

  return {
    year,
    totalTrips: yearCaravans.length,
    totalNewMembers: newMemberRegistrations.length,
    newMembersByChapel,
    membersByChapel,
    peopleByOrdinanceType,
    personalOrdinanceSessions,
    personVisitFrequencies,
    totalActiveRegistrations,
    uniquePeople,
  };
}

/**
 * Distinct participants by normalized phone + fullName (trim + lowercase).
 * Same person only when both match, so family members sharing a guardian
 * phone still count separately. If fullName is missing, the phone is still
 * included so the row is not dropped.
 */
function countUniqueParticipants(
  activeRegistrations: RegistrationWithId[]
): number {
  const uniqueKeys = new Set<string>();

  for (const registration of activeRegistrations) {
    const normalizedPhone = (registration.phone ?? "").trim().toLowerCase();
    const normalizedFullName = (registration.fullName ?? "")
      .trim()
      .toLowerCase();
    uniqueKeys.add(`${normalizedPhone}|${normalizedFullName}`);
  }

  return uniqueKeys.size;
}

function buildNewMembersByChapel(
  newMemberRegistrations: RegistrationWithId[],
  chapelNameById: Map<string, string>
): ChapelNewMembersStat[] {
  const counts = new Map<string, number>();

  for (const registration of newMemberRegistrations) {
    const current = counts.get(registration.chapelId) ?? 0;
    counts.set(registration.chapelId, current + 1);
  }

  return Array.from(counts.entries())
    .map(([chapelId, count]) => ({
      chapelId,
      chapelName: chapelNameById.get(chapelId) ?? chapelId,
      count,
    }))
    .sort((a, b) => b.count - a.count || a.chapelName!.localeCompare(b.chapelName!, "pt"));
}

/**
 * Percentage of ALL ACTIVE year registrations by chapel.
 * percentage = (count / totalActiveRegistrations) * 100, rounded to 1 decimal.
 */
function buildMembersByChapel(
  activeRegistrations: RegistrationWithId[],
  chapelNameById: Map<string, string>,
  totalActiveRegistrations: number
): ChapelMembersShareStat[] {
  const counts = new Map<string, number>();

  for (const registration of activeRegistrations) {
    const current = counts.get(registration.chapelId) ?? 0;
    counts.set(registration.chapelId, current + 1);
  }

  return Array.from(counts.entries())
    .map(([chapelId, count]) => ({
      chapelId,
      chapelName: chapelNameById.get(chapelId) ?? chapelId,
      count,
      percentage:
        totalActiveRegistrations > 0
          ? Math.round((count / totalActiveRegistrations) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.count - a.count || a.chapelName!.localeCompare(b.chapelName!, "pt"));
}

/**
 * Distinct people (registration.id) with ≥1 ordinance row of each type.
 */
function buildPeopleByOrdinanceType(
  activeRegistrations: RegistrationWithId[],
  ordinanceNameById: Map<string, string>
): OrdinanceTypePeopleStat[] {
  const peopleByOrdinance = new Map<string, Set<string>>();

  for (const registration of activeRegistrations) {
    const seenInRegistration = new Set<string>();
    for (const row of registration.ordinances ?? []) {
      if (!row.ordinanceId || seenInRegistration.has(row.ordinanceId)) {
        continue;
      }
      seenInRegistration.add(row.ordinanceId);

      let people = peopleByOrdinance.get(row.ordinanceId);
      if (!people) {
        people = new Set();
        peopleByOrdinance.set(row.ordinanceId, people);
      }
      people.add(registration.id);
    }
  }

  return Array.from(peopleByOrdinance.entries())
    .map(([ordinanceId, people]) => ({
      ordinanceId,
      ordinanceName: ordinanceNameById.get(ordinanceId) ?? ordinanceId,
      peopleCount: people.size,
    }))
    .sort(
      (a, b) =>
        b.peopleCount - a.peopleCount ||
        (a.ordinanceName ?? a.ordinanceId).localeCompare(
          b.ordinanceName ?? b.ordinanceId,
          "pt"
        )
    );
}

/**
 * Count personal Investidura session rows among ACTIVE year registrations.
 * A row counts only when isPersonal === true AND the catalog ordinance name,
 * after trim + lowercase, includes "investidura". Sessions, not distinct people.
 */
function countPersonalOrdinanceSessions(
  activeRegistrations: RegistrationWithId[],
  ordinanceNameById: Map<string, string>
): number {
  let total = 0;
  for (const registration of activeRegistrations) {
    for (const row of registration.ordinances ?? []) {
      if (row.isPersonal !== true) {
        continue;
      }
      const ordinanceName = ordinanceNameById.get(row.ordinanceId) ?? "";
      const normalizedName = ordinanceName.trim().toLowerCase();
      if (normalizedName.includes("investidura")) {
        total += 1;
      }
    }
  }
  return total;
}

function buildPersonVisitFrequencies(
  activeRegistrations: RegistrationWithId[]
): PersonVisitFrequencyStat[] {
  const byPhone = new Map<
    string,
    {
      caravanIds: Set<string>;
      registrationIds: string[];
      fullName?: string;
      latestCreatedAtMs: number;
    }
  >();

  for (const registration of activeRegistrations) {
    const createdAtMs = toDate(registration.createdAt)?.getTime() ?? 0;
    const existing = byPhone.get(registration.phone);

    if (!existing) {
      byPhone.set(registration.phone, {
        caravanIds: new Set([registration.caravanId]),
        registrationIds: [registration.id],
        fullName: registration.fullName,
        latestCreatedAtMs: createdAtMs,
      });
      continue;
    }

    existing.caravanIds.add(registration.caravanId);
    existing.registrationIds.push(registration.id);

    if (createdAtMs >= existing.latestCreatedAtMs) {
      existing.latestCreatedAtMs = createdAtMs;
      existing.fullName = registration.fullName;
    }
  }

  return Array.from(byPhone.entries())
    .map(([phone, value]) => ({
      phone,
      fullName: value.fullName,
      visitCount: value.caravanIds.size,
      registrationIds: value.registrationIds,
    }))
    .sort(
      (a, b) =>
        b.visitCount - a.visitCount ||
        (a.fullName ?? a.phone).localeCompare(b.fullName ?? b.phone, "pt")
    );
}
