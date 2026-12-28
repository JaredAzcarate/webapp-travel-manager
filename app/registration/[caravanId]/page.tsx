"use client";

import { PublicContent } from "@/common/components/PublicContent";
import { toDate } from "@/common/utils/timestamp.utils";
import { useCaravan } from "@/features/caravans/hooks/caravans.hooks";
import { RegistrationForm } from "@/features/registrations/components/RegistrationForm";
import { RegistrationWithId } from "@/features/registrations/models/registrations.model";
import { Alert, App, Card, Spin, Typography } from "antd";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";

const { Title } = Typography;

function PublicRegistrationContent() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const { notification } = App.useApp();
  const caravanId = params.caravanId as string;
  const preRegistrationToken = searchParams.get("pre");

  const { caravan, loading } = useCaravan(caravanId || "");
  const [preAccessStatus, setPreAccessStatus] = useState<string | null>(null);
  const [preRegistrationOpenAt, setPreRegistrationOpenAt] = useState<string | null>(
    null
  );
  const [checkingPreAccess, setCheckingPreAccess] = useState(
    Boolean(preRegistrationToken)
  );

  const isFormOpen = useMemo(() => {
    if (!caravan) return false;
    const now = new Date();
    const formOpenAt = toDate(caravan.formOpenAt);
    const formCloseAt = toDate(caravan.formCloseAt);

    if (!formOpenAt || !formCloseAt) return false;

    return now >= formOpenAt && now <= formCloseAt;
  }, [caravan]);

  useEffect(() => {
    if (!preRegistrationToken || !caravanId) {
      setCheckingPreAccess(false);
      setPreAccessStatus(null);
      return;
    }

    let cancelled = false;
    const checkAccess = async () => {
      setCheckingPreAccess(true);
      try {
        const response = await fetch(
          `/api/caravans/${caravanId}/pre-registration-access?token=${encodeURIComponent(preRegistrationToken)}`
        );
        const data = await response.json();
        if (!cancelled) {
          setPreAccessStatus(
            typeof data.status === "string" ? data.status : "INVALID_LINK"
          );
          setPreRegistrationOpenAt(
            typeof data.preRegistrationOpenAt === "string"
              ? data.preRegistrationOpenAt
              : null
          );
        }
      } catch {
        if (!cancelled) {
          setPreAccessStatus("INVALID_LINK");
        }
      } finally {
        if (!cancelled) {
          setCheckingPreAccess(false);
        }
      }
    };

    void checkAccess();
    return () => {
      cancelled = true;
    };
  }, [caravanId, preRegistrationToken]);

  const handleSuccess = (registration?: RegistrationWithId) => {
    const isWaitlist = registration?.participationStatus === "WAITLIST";

    if (isWaitlist) {
      notification.warning({
        title: "A sua inscrição entrou na lista de espera",
        description:
          "O autocarro já está cheio. Se se abrir alguma vaga, a lista de espera será analisada e será notificado caso essa vaga lhe seja atribuída.",
      });
      router.push(
        `/registration/success?caravanId=${encodeURIComponent(caravanId)}&participationStatus=WAITLIST`
      );
      return;
    }

    notification.success({
      title: "Sucesso",
      description: "A inscrição foi criada com sucesso",
    });
    router.push(`/registration/success?caravanId=${encodeURIComponent(caravanId)}`);
  };

  if (loading || checkingPreAccess) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Spin size="large" />
      </div>
    );
  }

  if (!caravan) {
    return (
      <PublicContent>
        <Card>
          <Alert
            title="Viagem não encontrada"
            description="A viagem solicitada não existe ou não está disponível."
            type="error"
            showIcon
          />
        </Card>
      </PublicContent>
    );
  }

  if (preRegistrationToken) {
    if (preAccessStatus === "PRE_OPEN") {
      return (
        <PublicContent>
          <Title level={3}>{caravan.name}</Title>
          <RegistrationForm
            mode="create"
            caravanId={caravan.id}
            preRegistrationToken={preRegistrationToken}
            onSuccess={handleSuccess}
          />
        </PublicContent>
      );
    }

    const preMessage =
      preAccessStatus === "PRE_NOT_STARTED" && preRegistrationOpenAt
        ? `A pré-inscrição abrirá no dia ${new Date(preRegistrationOpenAt).toLocaleDateString("pt-PT")}.`
        : preAccessStatus === "INVALID_LINK"
          ? "O link de pré-inscrição não é válido."
          : "A pré-inscrição fechou. Para participar, faça a inscrição a partir da página de início.";

    return (
      <PublicContent>
        <Card>
          <Alert description={preMessage} type="warning" showIcon />
        </Card>
      </PublicContent>
    );
  }

  if (!isFormOpen) {
    return (
      <PublicContent>
        <Card>
          <Alert
            description="O formulário de inscrição não está aberto no momento."
            type="warning"
            showIcon
          />
        </Card>
      </PublicContent>
    );
  }

  return (
    <PublicContent>

      <Title level={3}>
        {caravan.name}
      </Title>

      <RegistrationForm
        mode="create"
        caravanId={caravan.id}
        onSuccess={handleSuccess}
      />
    </PublicContent>
  );
}

export default function PublicRegistrationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-screen">
          <Spin size="large" />
        </div>
      }
    >
      <PublicRegistrationContent />
    </Suspense>
  );
}
