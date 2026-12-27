"use client";

import { useYearlyAnalytics } from "@/features/analytics/hooks/analytics.hooks";
import type {
  ChapelMembersShareStat,
  ChapelNewMembersStat,
  OrdinanceTypePeopleStat,
  PersonVisitFrequencyStat,
} from "@/features/analytics/models/analytics.model";
import { Column } from "@ant-design/charts";
import { Card, Empty, Input, Select, Spin, Statistic, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Bus, HandsClapping, UserPlus, Users } from "phosphor-react";
import { useMemo, useState } from "react";

const { Text, Title } = Typography;

interface YearlyAnalyticsViewProps {
  year: number;
  onYearChange: (year: number) => void;
}

function buildYearOptions(currentYear: number): number[] {
  const start = currentYear - 5;
  const end = currentYear + 1;
  const years: number[] = [];
  for (let y = end; y >= start; y -= 1) {
    years.push(y);
  }
  return years;
}

export function YearlyAnalyticsView({
  year,
  onYearChange,
}: YearlyAnalyticsViewProps) {
  const { summary, loading, error } = useYearlyAnalytics(year);
  const [personSearch, setPersonSearch] = useState("");
  const yearOptions = useMemo(
    () => buildYearOptions(new Date().getFullYear()),
    []
  );

  const membersByChapelColumns: ColumnsType<ChapelMembersShareStat> = [
    {
      title: "Capela",
      dataIndex: "chapelName",
      key: "chapelName",
      render: (value: string | undefined, record) => value || record.chapelId,
    },
    {
      title: "Membros",
      dataIndex: "count",
      key: "count",
      align: "right",
      width: 120,
      sorter: (a, b) => a.count - b.count,
      defaultSortOrder: "descend",
    },
    {
      title: "%",
      dataIndex: "percentage",
      key: "percentage",
      align: "right",
      width: 100,
      render: (value: number) => `${value.toFixed(1)}%`,
      sorter: (a, b) => a.percentage - b.percentage,
    },
  ];

  const newMembersColumns: ColumnsType<ChapelNewMembersStat> = [
    {
      title: "Capela",
      dataIndex: "chapelName",
      key: "chapelName",
      render: (value: string | undefined, record) => value || record.chapelId,
    },
    {
      title: "Recém-conversos",
      dataIndex: "count",
      key: "count",
      align: "right",
      width: 140,
      sorter: (a, b) => a.count - b.count,
      defaultSortOrder: "descend",
    },
  ];

  const ordinanceTypeColumns: ColumnsType<OrdinanceTypePeopleStat> = [
    {
      title: "Ordenança",
      dataIndex: "ordinanceName",
      key: "ordinanceName",
      render: (value: string | undefined, record) =>
        value || record.ordinanceId,
    },
    {
      title: "Pessoas",
      dataIndex: "peopleCount",
      key: "peopleCount",
      align: "right",
      width: 120,
      sorter: (a, b) => a.peopleCount - b.peopleCount,
      defaultSortOrder: "descend",
    },
  ];

  const filteredPeople = useMemo(() => {
    const people = summary?.personVisitFrequencies ?? [];
    const term = personSearch.trim().toLowerCase();
    if (!term) return people;
    return people.filter(
      (person) =>
        person.phone.toLowerCase().includes(term) ||
        (person.fullName ?? "").toLowerCase().includes(term)
    );
  }, [summary?.personVisitFrequencies, personSearch]);

  const personColumns: ColumnsType<PersonVisitFrequencyStat> = [
    {
      title: "Nome",
      dataIndex: "fullName",
      key: "fullName",
      render: (value: string | undefined) => value || "—",
    },
    {
      title: "Telefone",
      dataIndex: "phone",
      key: "phone",
      width: 160,
    },
    {
      title: "Visitas",
      dataIndex: "visitCount",
      key: "visitCount",
      align: "right",
      width: 120,
      sorter: (a, b) => a.visitCount - b.visitCount,
      defaultSortOrder: "descend",
    },
  ];

  const chapelShareChartData = useMemo(
    () =>
      (summary?.membersByChapel ?? []).map((item) => ({
        chapel: item.chapelName || item.chapelId,
        percentage: item.percentage,
        count: item.count,
      })),
    [summary?.membersByChapel]
  );

  const ordinanceTypeChartData = useMemo(
    () =>
      (summary?.peopleByOrdinanceType ?? []).map((item) => ({
        ordinance: item.ordinanceName || item.ordinanceId,
        peopleCount: item.peopleCount,
      })),
    [summary?.peopleByOrdinanceType]
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Title level={2} className="text-xl sm:text-2xl mb-0!">
            Análises
          </Title>
          <Text type="secondary">
            Resumo anual de viagens, membros, ordenanças e frequência de visitas
          </Text>
        </div>
        <Select
          value={year}
          onChange={onYearChange}
          options={yearOptions.map((y) => ({ label: String(y), value: y }))}
          className="w-full sm:w-36"
          aria-label="Selecionar ano"
        />
      </div>

      {error ? (
        <Card>
          <Text type="danger">{error}</Text>
        </Card>
      ) : null}

      {loading ? (
        <div className="flex justify-center py-16">
          <Spin size="large" />
        </div>
      ) : !summary ? (
        <Empty description="Sem dados para o ano selecionado" />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <Statistic
                title="Viagens no ano"
                value={summary.totalTrips}
                prefix={<Bus size={20} className="text-primary" />}
              />
            </Card>
            <Card>
              <Statistic
                title="Total de participantes no ano"
                value={summary.uniquePeople ?? 0}
                prefix={<Users size={20} className="text-primary" />}
              />
            </Card>
            <Card>
              <Statistic
                title="Recém-conversos"
                value={summary.totalNewMembers}
                prefix={<UserPlus size={20} className="text-primary" />}
              />
            </Card>
            <Card>
              <Statistic
                title="Investiduras próprias"
                value={summary.personalOrdinanceSessions}
                prefix={<HandsClapping size={20} className="text-primary" />}
              />
            </Card>
          </div>

          <Card title="Membros por capela (%)">
            {chapelShareChartData.length === 0 ? (
              <Empty description="Sem membros ativos neste ano" />
            ) : (
              <div className="h-72">
                <Column
                  data={chapelShareChartData}
                  xField="chapel"
                  yField="percentage"
                  height={280}
                  autoFit
                  color="#007da5"
                  tooltip={{
                    items: [
                      {
                        field: "percentage",
                        name: "%",
                        valueFormatter: (v: number) => `${Number(v).toFixed(1)}%`,
                      },
                      { field: "count", name: "Membros" },
                    ],
                  }}
                  axis={{
                    y: {
                      title: false,
                      labelFormatter: (v: string | number) => `${v}%`,
                    },
                    x: { title: false },
                  }}
                  style={{
                    maxWidth: 48,
                    radiusTopLeft: 4,
                    radiusTopRight: 4,
                  }}
                  scale={{
                    y: { nice: true, domainMin: 0 },
                  }}
                />
              </div>
            )}
          </Card>

          <Card title="Membros por capela">
            <Table
              columns={membersByChapelColumns}
              dataSource={summary.membersByChapel}
              rowKey="chapelId"
              pagination={false}
              locale={{ emptyText: "Sem membros ativos neste ano" }}
            />
          </Card>

          <Card title="Recém-conversos por capela">
            <Table
              columns={newMembersColumns}
              dataSource={summary.newMembersByChapel}
              rowKey="chapelId"
              pagination={false}
              locale={{ emptyText: "Sem recém-conversos neste ano" }}
            />
          </Card>

          <Card title="Pessoas por tipo de ordenança">
            {ordinanceTypeChartData.length === 0 ? (
              <Empty description="Sem ordenanças neste ano" />
            ) : (
              <div className="h-72">
                <Column
                  data={ordinanceTypeChartData}
                  xField="ordinance"
                  yField="peopleCount"
                  height={280}
                  autoFit
                  color="#007da5"
                  axis={{
                    y: { title: false },
                    x: { title: false },
                  }}
                  style={{
                    maxWidth: 48,
                    radiusTopLeft: 4,
                    radiusTopRight: 4,
                  }}
                  scale={{
                    y: { nice: true, domainMin: 0 },
                  }}
                />
              </div>
            )}
          </Card>

          <Card title="Tabela de pessoas por tipo de ordenança">
            <Table
              columns={ordinanceTypeColumns}
              dataSource={summary.peopleByOrdinanceType}
              rowKey="ordinanceId"
              pagination={false}
              locale={{ emptyText: "Sem ordenanças neste ano" }}
            />
          </Card>

          <Card
            title="Frequência de visitas por pessoa"
            extra={
              <Input.Search
                allowClear
                placeholder="Pesquisar por nome ou telefone"
                value={personSearch}
                onChange={(e) => setPersonSearch(e.target.value)}
                className="w-56 sm:w-72"
              />
            }
          >
            <Table
              columns={personColumns}
              dataSource={filteredPeople}
              rowKey="phone"
              pagination={{ pageSize: 20, showSizeChanger: true }}
              locale={{ emptyText: "Sem visitas ativas neste ano" }}
            />
          </Card>
        </>
      )}
    </div>
  );
}
