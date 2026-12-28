"use client";

import { toDate } from "@/common/utils/timestamp.utils";
import { useBus } from "@/features/buses/hooks/buses.hooks";
import { useBusStops } from "@/features/buses/hooks/busStops.hooks";
import { CaravanForm } from "@/features/caravans/components/CaravanForm";
import { PaymentStatusDrawer } from "@/features/caravans/components/PaymentStatusDrawer";
import {
  useCaravan,
  useCaravans,
  useDeleteCaravan,
} from "@/features/caravans/hooks/caravans.hooks";
import { CaravanWithId } from "@/features/caravans/models/caravans.model";
import { useCountActiveByBus } from "@/features/registrations/hooks/registrations.hooks";
import { App, Button, Drawer, Select, Space, Spin, Table, Tag, Tooltip, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash } from "phosphor-react";
import { useMemo, useState } from "react";

const { Title } = Typography;

interface CaravansListProps {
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

/** Same rule as the Status column: form open window (not DB flag alone). */
function isCaravanFormWindowOpen(caravan: CaravanWithId): boolean {
  const now = new Date();
  const formOpenAt = toDate(caravan.formOpenAt);
  const formCloseAt = toDate(caravan.formCloseAt);
  if (!formOpenAt || !formCloseAt) return false;
  return now >= formOpenAt && now <= formCloseAt;
}

/** True when departureAt is already in the past. */
function hasCaravanDeparted(caravan: CaravanWithId): boolean {
  const departureAt = toDate(caravan.departureAt);
  if (!departureAt) return false;
  return departureAt < new Date();
}

interface CaravanOccupationProps {
  caravan: CaravanWithId;
  isSecretary?: boolean;
  secretaryChapelId?: string;
  busIdsForSecretary?: Set<string>;
}

const CaravanOccupation = ({
  caravan,
  isSecretary,
  secretaryChapelId,
  busIdsForSecretary,
}: CaravanOccupationProps) => {
  const busIds = (caravan.busIds || []).filter((busId) => {
    if (!isSecretary) {
      return true;
    }
    if (!secretaryChapelId || !busIdsForSecretary) {
      return false;
    }
    return busIdsForSecretary.has(busId);
  });

  if (busIds.length === 0) {
    return (
      <span className="text-gray-400">
        {isSecretary
          ? "Sem autocarros da sua unidade"
          : "Sem autocarros"}
      </span>
    );
  }

  return (
    <div className="space-y-1">
      {busIds.map((busId) => (
        <BusOccupation key={busId} busId={busId} caravanId={caravan.id} />
      ))}
    </div>
  );
};

interface BusOccupationProps {
  busId: string;
  caravanId: string;
}

const BusOccupation = ({ busId, caravanId }: BusOccupationProps) => {
  const { bus, loading: loadingBus } = useBus(busId);
  const { count, loading: loadingCount } = useCountActiveByBus(
    caravanId,
    busId
  );

  if (loadingBus || loadingCount || !bus) {
    return <span className="text-gray-400">-</span>;
  }

  const available = bus.capacity - count;
  const isFull = count >= bus.capacity;
  const isAlmostFull = available <= 3 && available > 0;

  const color = isFull ? "red" : isAlmostFull ? "orange" : "green";

  return (
    <div className="text-sm">
      <Tag color={color}>
        {bus.name}: {available} disponíveis
      </Tag>
    </div>
  );
};

export const CaravansList = ({ year, onYearChange }: CaravansListProps) => {
  const router = useRouter();
  const { data: session } = useSession();
  const isSecretary = session?.user?.role === "SECRETARY";
  const secretaryChapelId = session?.user?.chapelId;
  const { notification, modal } = App.useApp();
  const { caravans, loading } = useCaravans();
  const { busStops } = useBusStops();
  const { deleteCaravan, isPending: isDeleting } = useDeleteCaravan();

  const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);
  const [selectedCaravanForPayment, setSelectedCaravanForPayment] = useState<
    string | null
  >(null);

  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [selectedCaravanForEdit, setSelectedCaravanForEdit] = useState<
    string | null
  >(null);

  const handleViewPaymentStatus = (caravanId: string) => {
    setSelectedCaravanForPayment(caravanId);
    setPaymentDrawerOpen(true);
  };

  const handleClosePaymentDrawer = () => {
    setPaymentDrawerOpen(false);
    setSelectedCaravanForPayment(null);
  };

  const handleEdit = (caravan: CaravanWithId) => {
    if (hasCaravanDeparted(caravan)) {
      notification.warning({
        title: "Aviso",
        description: "Não é possível editar uma viagem que já partiu",
      });
      return;
    }
    setSelectedCaravanForEdit(caravan.id);
    setEditDrawerOpen(true);
  };

  const handleCloseEditDrawer = () => {
    setEditDrawerOpen(false);
    setSelectedCaravanForEdit(null);
  };

  const handleEditSuccess = () => {
    setEditDrawerOpen(false);
    setSelectedCaravanForEdit(null);
  };

  const yearOptions = useMemo(
    () => buildYearOptions(new Date().getFullYear()),
    []
  );

  const sortedCaravans = useMemo(
    () =>
      caravans
        .filter((caravan) => {
          const departureAt = toDate(caravan.departureAt);
          return departureAt?.getFullYear() === year;
        })
        .sort((a, b) => {
          const timeA = toDate(a.departureAt)?.getTime() ?? 0;
          const timeB = toDate(b.departureAt)?.getTime() ?? 0;
          return timeB - timeA;
        }),
    [caravans, year]
  );

  const handleDelete = (caravan: CaravanWithId) => {
    modal.confirm({
      title: "Eliminar Viagem",
      content: `Tem certeza que deseja eliminar a viagem "${caravan.name}"?`,
      okText: "Eliminar",
      okType: "danger",
      cancelText: "Cancelar",
      onOk: () => {
        deleteCaravan(caravan.id);
        notification.success({
          title: "Sucesso",
          description: "A viagem foi eliminada com sucesso",
        });
      },
    });
  };

  const columns: ColumnsType<CaravanWithId> = [
    {
      title: "Status",
      key: "isActive",
      render: (_, record) => {
        const isActive = isCaravanFormWindowOpen(record);

        return (
          <Tag color={isActive ? "green" : "default"}>
            {isActive ? "Ativa" : "Inativa"}
          </Tag>
        );
      },
    },
    {
      title: "Nome da Viagem",
      dataIndex: "name",
      key: "name",
    },
    {
      title: "Partida",
      key: "departureAt",
      render: (_, record) => {
        const date = toDate(record.departureAt);
        return date ? dayjs(date).format("DD/MM/YYYY HH:mm") : "-";
      },
    },
    {
      title: "Regresso",
      key: "returnAt",
      render: (_, record) => {
        const date = toDate(record.returnAt);
        return date ? dayjs(date).format("DD/MM/YYYY HH:mm") : "-";
      },
    },
    {
      title: "Vagas disponíveis",
      key: "occupation",
      render: (_, record) => {
        const busIdsForSecretary = new Set(
          busStops
            .filter((stop) => stop.chapelId === secretaryChapelId)
            .map((stop) => stop.busId)
        );
        return (
          <CaravanOccupation
            caravan={record}
            isSecretary={isSecretary}
            secretaryChapelId={secretaryChapelId}
            busIdsForSecretary={busIdsForSecretary}
          />
        );
      },
    },
    {
      title: "Ações",
      key: "actions",
      render: (_, record) => (
        <Space size={"large"} className="w-82">
          <Button
            type="primary"
            onClick={() =>
              router.push(`/admin/caravans/distribution?caravanId=${record.id}`)
            }
          >
            Ver inscrições
          </Button>
          <Button
            type="primary"
            onClick={() => handleViewPaymentStatus(record.id)}
          >
            Ver pagamentos
          </Button>
          {!isSecretary && (
            <>
              <Tooltip
                title={
                  hasCaravanDeparted(record)
                    ? "Não é possível editar uma viagem que já partiu"
                    : "Editar viagem"
                }
              >
                <span>
                  <Button
                    type="link"
                    icon={<Pencil size={16} />}
                    disabled={hasCaravanDeparted(record)}
                    onClick={() => handleEdit(record)}
                  />
                </span>
              </Tooltip>
              <Button
                type="link"
                danger
                icon={<Trash size={16} />}
                onClick={() => handleDelete(record)}
                loading={isDeleting}
              />
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Title level={4} style={{ margin: 0 }}>
          Lista de Viagens
        </Title>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <Select
            value={year}
            onChange={onYearChange}
            options={yearOptions.map((y) => ({ label: String(y), value: y }))}
            className="w-full sm:w-36"
            aria-label="Selecionar ano"
          />
          {!isSecretary && (
            <Button
              type="primary"
              icon={<Plus size={16} />}
              onClick={() => router.push("/admin/caravans/new")}
            >
              Nova Viagem
            </Button>
          )}
        </div>
      </div>
      <Table
        columns={columns}
        dataSource={sortedCaravans}
        rowKey="id"
        loading={loading}
        scroll={{ x: true }}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showTotal: (total) => `Total: ${total} viagens`,
          responsive: true,
        }}
        locale={{
          emptyText: "Nenhuma viagem neste ano",
        }}
      />

      {selectedCaravanForPayment && (
        <PaymentStatusDrawer
          open={paymentDrawerOpen}
          onClose={handleClosePaymentDrawer}
          caravanId={selectedCaravanForPayment}
        />
      )}

      {selectedCaravanForEdit && (
        <EditCaravanDrawer
          open={editDrawerOpen}
          onClose={handleCloseEditDrawer}
          caravanId={selectedCaravanForEdit}
          onSuccess={handleEditSuccess}
        />
      )}
    </>
  );
};

interface EditCaravanDrawerProps {
  open: boolean;
  onClose: () => void;
  caravanId: string;
  onSuccess: () => void;
}

const EditCaravanDrawer = ({
  open,
  onClose,
  caravanId,
  onSuccess,
}: EditCaravanDrawerProps) => {
  const { caravan, loading } = useCaravan(caravanId);

  return (
    <Drawer
      title="Editar Viagem"
      open={open}
      onClose={onClose}
      size="large"
      destroyOnClose
    >
      {loading ? (
        <div className="flex justify-center py-8">
          <Spin size="large" />
        </div>
      ) : caravan ? (
        <CaravanForm
          mode="edit"
          caravanId={caravan.id}
          initialCaravanData={caravan}
          onSuccess={onSuccess}
          onCancel={onClose}
        />
      ) : (
        <p className="text-gray-500">Viagem não encontrada.</p>
      )}
    </Drawer>
  );
};
