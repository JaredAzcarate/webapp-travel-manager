"use client";

import { PublicContent } from "@/common/components/PublicContent";
import {
  formatEuroAmount,
  resolveCaravanPricing,
} from "@/common/utils/tripPrice.utils";
import { useActiveCaravans, useCaravan } from "@/features/caravans/hooks/caravans.hooks";
import { Alert, Button, Card, Spin, Steps, Typography } from "antd";
import { AnimatePresence, motion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";

const { Title } = Typography;

const sectionAnimation = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
};

function sectionTransition(delay = 0) {
  return {
    duration: 0.4,
    delay,
    ease: [0.4, 0, 0.2, 1] as const,
  };
}

function RegistrationSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const caravanIdFromUrl = searchParams.get("caravanId") ?? "";
  const isWaitlist = searchParams.get("participationStatus") === "WAITLIST";

  const { caravan: caravanFromUrl, loading: loadingFromUrl } =
    useCaravan(caravanIdFromUrl);
  const { caravans: activeCaravans, loading: loadingActive } =
    useActiveCaravans();

  const caravan = caravanFromUrl ?? activeCaravans[0];
  const loading = caravanIdFromUrl ? loadingFromUrl : loadingActive;

  const pricing = useMemo(
    () => (caravan ? resolveCaravanPricing(caravan) : resolveCaravanPricing({})),
    [caravan]
  );

  const waitlistSteps = [
    {
      title: "Inscrição em lista de espera",
      status: "finish" as const,
      content: (
        <span>
          O autocarro já estava cheio. O seu nome entrou na lista de espera.
        </span>
      ),
    },
    {
      title: "Análise da lista de espera se abrir vaga",
      status: "process" as const,
      content: (
        <span>
          Se se abrir alguma vaga, a lista de espera será analisada e será
          notificado caso essa vaga lhe seja atribuída.
        </span>
      ),
    },
  ];

  const steps = [
    {
      title: "Inscrição realizada",
      status: "finish" as const,
      content: (
        <span>
          A sua inscrição foi registrada com sucesso.
        </span>
      ),
    },
    {
      title: "Realizar pagamento",
      status: "process" as const,
      content: (
        <span>
          O valor da viagem é de{" "}
          <strong>{formatEuroAmount(pricing.childPrice)}</strong> para jovens e
          crianças (1-17 anos) ou{" "}
          <strong>{formatEuroAmount(pricing.adultPrice)}</strong> para adultos
          (18+). Recém-conversos com menos de 1 ano como membro têm a viagem
          gratuita. O pagamento deve ser efetuado através da papeleta de
          doações na coluna &quot;outros&quot; na sua unidade.
        </span>
      ),
    },
    {
      title: "Confirmar pagamento",
      status: "process" as const,
      content: (
        <div className="flex flex-col gap-2">
          <span>
            Após realizar o pagamento, pode confirmar através da página de
            confirmação de pagamento.
          </span>
          <div>
            <Button
              type="primary"
              size="middle"
              onClick={() => router.push("/confirm-payment")}
            >
              Confirmar pagamento
            </Button>
          </div>
        </div>
      ),
    },
    {
      title: "Preparar-se para a viagem",
      status: "process" as const,
      content: (
        <div className="flex flex-col gap-2">
          <span>
            Preparamos um instrutivo para a viagem que pode ser descarregado
            abaixo.
          </span>
          <div>
            <Button
              type="default"
              size="middle"
              href="/documents/Instruções.pdf"
              target="_blank"
            >
              Ver instruções
            </Button>
          </div>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <PublicContent>
        <div className="flex justify-center py-16">
          <Spin size="large" />
        </div>
      </PublicContent>
    );
  }

  return (
    <PublicContent>
      <AnimatePresence>
        <motion.div
          initial={sectionAnimation.initial}
          animate={sectionAnimation.animate}
          exit={sectionAnimation.exit}
          transition={sectionTransition(0)}
        >
          {isWaitlist ? (
            <Alert
              title="A sua inscrição entrou na lista de espera"
              description="O autocarro já está cheio. Se se abrir alguma vaga, a lista de espera será analisada e será notificado caso essa vaga lhe seja atribuída."
              type="warning"
              showIcon
              className="mb-8"
            />
          ) : (
            <Alert
              title="A sua inscrição foi registrada com sucesso."
              description="Por favor, siga os passos abaixo para desfrutar da viagem."
              type="success"
              showIcon
              className="mb-8"
            />
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        <motion.div
          initial={sectionAnimation.initial}
          animate={sectionAnimation.animate}
          exit={sectionAnimation.exit}
          transition={sectionTransition(0.15)}
        >
          <Card>
            <div className="flex flex-col gap-4">
              <Title level={4}>Próximos passos:</Title>
              <Steps
                orientation="vertical"
                items={isWaitlist ? waitlistSteps : steps}
                size="default"
              />
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        <motion.div
          initial={sectionAnimation.initial}
          animate={sectionAnimation.animate}
          exit={sectionAnimation.exit}
          transition={sectionTransition(0.3)}
          className="mt-6"
        >
          <Button type="link" size="large" onClick={() => router.push("/")}>
            Voltar ao início
          </Button>
        </motion.div>
      </AnimatePresence>
    </PublicContent>
  );
}

export default function RegistrationSuccessPage() {
  return (
    <Suspense
      fallback={
        <PublicContent>
          <div className="flex justify-center py-16">
            <Spin size="large" />
          </div>
        </PublicContent>
      }
    >
      <RegistrationSuccessContent />
    </Suspense>
  );
}
