"use client";

import { AdminOnlyGuard } from "@/common/components/AdminOnlyGuard";
import { YearlyAnalyticsView } from "@/features/analytics/components/YearlyAnalyticsView";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";

function AnalyticsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const year = useMemo(() => {
    const yearParam = searchParams.get("year");
    if (!yearParam) {
      return new Date().getFullYear();
    }
    const parsed = Number.parseInt(yearParam, 10);
    if (!Number.isInteger(parsed) || parsed < 2000 || parsed > 2100) {
      return new Date().getFullYear();
    }
    return parsed;
  }, [searchParams]);

  const handleYearChange = (nextYear: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("year", String(nextYear));
    router.push(`/admin/analytics?${params.toString()}`);
  };

  return <YearlyAnalyticsView year={year} onYearChange={handleYearChange} />;
}

export default function AnalyticsPage() {
  return (
    <AdminOnlyGuard>
      <div className="p-4 sm:p-6">
        <Suspense fallback={<div>Carregando...</div>}>
          <AnalyticsContent />
        </Suspense>
      </div>
    </AdminOnlyGuard>
  );
}
