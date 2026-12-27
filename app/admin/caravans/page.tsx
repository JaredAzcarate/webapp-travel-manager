"use client";

import { CaravansList } from "@/features/caravans/components/CaravansList";
import { Typography } from "antd";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";

const { Title } = Typography;

function CaravansContent() {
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
    router.push(`/admin/caravans?${params.toString()}`);
  };

  return <CaravansList year={year} onYearChange={handleYearChange} />;
}

export default function CaravansPage() {
  return (
    <div className="p-4 sm:p-6">
      <Title level={2} className="text-xl sm:text-2xl">
        Gestão de Viagens
      </Title>

      <div className="mt-4 sm:mt-8">
        <Suspense fallback={<div>Carregando...</div>}>
          <CaravansContent />
        </Suspense>
      </div>
    </div>
  );
}
