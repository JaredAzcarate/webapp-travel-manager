import type { YearlyAnalyticsSummary } from "@/features/analytics/models/analytics.model";
import { useQuery } from "@tanstack/react-query";

export const useYearlyAnalytics = (year: number) => {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["analytics", "yearly", year],
    queryFn: async (): Promise<YearlyAnalyticsSummary> => {
      const response = await fetch(
        `/api/analytics/yearly?year=${encodeURIComponent(String(year))}`
      );
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || "Erro ao buscar análises anuais");
      }
      const result = await response.json();
      return result.summary;
    },
    enabled: Number.isInteger(year) && year > 0,
  });

  return {
    summary: data,
    loading: isLoading,
    error: error instanceof Error ? error.message : null,
    refetch,
  };
};
