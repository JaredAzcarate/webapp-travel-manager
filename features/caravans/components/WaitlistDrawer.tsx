"use client";

import { toDate } from "@/common/utils/timestamp.utils";
import { useBus, useBuses } from "@/features/buses/hooks/buses.hooks";
import { useCaravan } from "@/features/caravans/hooks/caravans.hooks";
import { RegistrationForm } from "@/features/registrations/components/RegistrationForm";
import {
  useCancelRegistration,
  useCountActiveByBus,
  usePromoteFromWaitlist,
  useWaitlistByCaravanId,
} from "@/features/registrations/hooks/registrations.hooks";
import { RegistrationWithId } from "@/features/registrations/models/registrations.model";
import { App, Button, Drawer, Space, Spin, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useSession } from "next-auth/react";
import { Check, Pencil, Plus, X } from "phosphor-react";
import { useState } from "react";

const { Title } = Typography;

interface WaitlistDrawerProps {
  open: boolean;
  onClose: () => void;
  caravanId: string;
  chapelMap: Map<string, string>;
}

export const WaitlistDrawer = ({
  open,
  onClose,
  caravanId,
  chapelMap,
}: WaitlistDrawerProps) => {
  const { notification, modal } = App.useApp();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role !== "SECRETARY";
  const { waitlist, loading } = useWaitlistByCaravanId(caravanId);
  const { caravan, loading: loadingCaravan } = useCaravan(caravanId);
  const { buses } = useBuses();
  const {
    promoteFromWaitlist,
    isPending: isPromoting,
  } = usePromoteFromWaitlist();
  const { cancelRegistration, isPending: isCancelling } = useCancelRegistration();
  const [createDrawerOpen, setCreateDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [selectedRegistration, setSelectedRegistration] =
    useState<RegistrationWithId | null>(null);

  const handlePromote = async (registration: RegistrationWithId) => {
    try {
      await promoteFromWaitlist(registration.id);
      notification.success({
        title: "Sucesso",
        description: `${registration.fullName} foi promovido da lista de espera`,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Erro desconhecido";
      notification.error({
        title: "Erro",
        description: `Não foi possível promover: ${errorMessage}`,
      });
    }
  };

  const handleCreateSuccess = (registration?: RegistrationWithId) => {
    if (registration?.participationStatus === "WAITLIST") {
      notification.warning({
        title: "Lista de espera",
        description:
          "O autocarro já está cheio. O nome entrou na lista de espera. Se se abrir alguma vaga, a lista de espera será analisada e a pessoa será notificada caso essa vaga lhe seja atribuída.",
      });
    } else {
      notification.success({
        title: "Sucesso",
        description: "A inscrição foi criada com sucesso",
      });
    }
    setCreateDrawerOpen(false);
  };

  const handleEditSuccess = () => {
    setEditDrawerOpen(false);
    setSelectedRegistration(null);
  };

  const handleCancelParticipation = (registration: RegistrationWithId) => {
    modal.confirm({
      title: "Cancelar Participação",
      content: `Tem certeza que deseja cancelar a participação de ${registration.fullName}? Esta pessoa sairá da lista de espera.`,
      okText: "Sim, cancelar",
      okType: "danger",
      cancelText: "Não",
      onOk: async () => {
        try {
          await cancelRegistration(registration.id);
          notification.success({
            title: "Sucesso",
            description: "Participação cancelada com sucesso",
          });
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "Erro desconhecido";
          notification.error({
            title: "Erro",
            description: `Não foi possível cancelar a participação: ${errorMessage}`,
          });
        }
      },
    });
  };

  const columns: ColumnsType<RegistrationWithId> = [
    {
      title: "Nome Completo",
      dataIndex: "fullName",
      key: "fullName",
    },
    {
      title: "Capela",
      key: "chapelId",
      render: (_, record) => {
        const chapelName = chapelMap.get(record.chapelId);
        return chapelName || record.chapelId;
      },
    },
    {
      title: "Autocarro",
      key: "busId",
      render: (_, record) => {
        return <BusName busId={record.busId} />;
      },
    },
    {
      title: "Data de Inscrição",
      key: "createdAt",
      render: (_, record) => {
        const date = toDate(record.createdAt);
        return date ? dayjs(date).format("DD/MM/YYYY HH:mm") : "-";
      },
    },
    {
      title: "Ações",
      key: "actions",
      render: (_, record) => {
        return (
          <Space>
            <PromoteButton
              registration={record}
              onPromote={handlePromote}
              isPromoting={isPromoting}
            />
            {isAdmin && (
              <>
                <Button
                  size="small"
                  icon={<Pencil size={16} />}
                  onClick={() => {
                    setSelectedRegistration(record);
                    setEditDrawerOpen(true);
                  }}
                >
                  Editar
                </Button>
                <Button
                  size="small"
                  danger
                  icon={<X size={16} />}
                  loading={isCancelling}
                  onClick={() => handleCancelParticipation(record)}
                >
                  Cancelar
                </Button>
              </>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <>
      <Drawer
        title="Lista de Espera"
        open={open}
        onClose={onClose}
        size="large"
        placement="right"
      >
        {loading || loadingCaravan ? (
          <div className="flex justify-center py-8">
            <Spin size="large" />
          </div>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between gap-3">
              <Title level={5} style={{ margin: 0 }}>
                Participantes em lista de espera
              </Title>
              {isAdmin && (
                <Button
                  type="primary"
                  icon={<Plus size={16} />}
                  onClick={() => setCreateDrawerOpen(true)}
                >
                  Adicionar
                </Button>
              )}
            </div>

            <div className="mb-4 p-4 bg-blue-50 rounded-lg">
              <div className="text-sm font-medium text-gray-700 mb-2">
                Vagas Disponíveis na Viagem
              </div>
              <div className="flex gap-4 flex-wrap">
                {caravan?.busIds.map((busId) => {
                  const bus = buses.find((b) => b.id === busId);
                  if (!bus) return null;
                  return (
                    <BusAvailableSpotsCard
                      key={busId}
                      busId={busId}
                      busName={bus.name}
                      caravanId={caravanId}
                    />
                  );
                })}
              </div>
            </div>

            <Table
              columns={columns}
              dataSource={waitlist || []}
              rowKey="id"
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showTotal: (total) => `Total: ${total} em lista de espera`,
              }}
              locale={{
                emptyText: "Nenhuma pessoa em lista de espera para esta viagem",
              }}
            />
          </>
        )}
      </Drawer>

      {isAdmin && (
        <Drawer
          title="Criar Inscrição"
          open={createDrawerOpen}
          onClose={() => setCreateDrawerOpen(false)}
          size="large"
          destroyOnClose
        >
          <RegistrationForm
            mode="create"
            caravanId={caravanId}
            onSuccess={handleCreateSuccess}
          />
        </Drawer>
      )}

      {isAdmin && (
        <Drawer
          title="Editar Inscrição"
          open={editDrawerOpen}
          onClose={() => {
            setEditDrawerOpen(false);
            setSelectedRegistration(null);
          }}
          size="large"
          destroyOnClose
        >
          {selectedRegistration && (
            <RegistrationForm
              mode="edit"
              registrationId={selectedRegistration.id}
              initialRegistrationData={selectedRegistration}
              onSuccess={handleEditSuccess}
            />
          )}
        </Drawer>
      )}
    </>
  );
};

const BusName = ({ busId }: { busId: string }) => {
  const { bus, loading } = useBus(busId);

  if (loading) {
    return <Spin size="small" />;
  }

  return <span>{bus?.name || busId}</span>;
};

const BusAvailableSpotsCard = ({
  busId,
  busName,
  caravanId,
}: {
  busId: string;
  busName: string;
  caravanId: string;
}) => {
  const { count } = useCountActiveByBus(caravanId, busId);
  const { buses } = useBuses();
  const bus = buses.find((b) => b.id === busId);

  if (!bus) return null;

  const available = bus.capacity - count;
  return (
    <div className="flex items-center gap-2">
      <span className="font-medium">{busName}:</span>
      <Tag color={available > 0 ? "green" : "red"}>
        {available > 0 ? `${available} vagas disponíveis` : "Cheio"}
      </Tag>
    </div>
  );
};

const PromoteButton = ({
  registration,
  onPromote,
  isPromoting,
}: {
  registration: RegistrationWithId;
  onPromote: (registration: RegistrationWithId) => void;
  isPromoting: boolean;
}) => {
  const { buses } = useBuses();
  const { count } = useCountActiveByBus(
    registration.caravanId,
    registration.busId
  );
  const bus = buses.find((b) => b.id === registration.busId);

  if (!bus) return null;

  const available = bus.capacity - count;
  const canPromote = available > 0;

  return (
    <Button
      type="primary"
      size="small"
      icon={<Check size={16} />}
      onClick={() => onPromote(registration)}
      disabled={!canPromote}
      loading={isPromoting}
    >
      Promover
    </Button>
  );
};
