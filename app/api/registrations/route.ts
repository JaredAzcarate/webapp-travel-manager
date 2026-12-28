import { toDate } from "@/common/utils/timestamp.utils";
import { caravanRepositoryServer } from "@/features/caravans/repositories/caravans.repository.server";
import { registrationRepositoryServer } from "@/features/registrations/repositories/registrations.repository.server";
import { CreateRegistrationInput } from "@/features/registrations/models/registrations.model";
import { getPanelSessionUser } from "@/lib/auth/panel-session.server";
import { NextRequest, NextResponse } from "next/server";

async function getPublicRegistrationAccessError(
  caravanId: string | undefined,
  preRegistrationToken: string | undefined
): Promise<string | null> {
  if (!caravanId) {
    return "caravanId é obrigatório";
  }

  const caravan = await caravanRepositoryServer.getById(caravanId);
  const now = new Date();
  const formOpenAt = toDate(caravan.formOpenAt);
  const formCloseAt = toDate(caravan.formCloseAt);
  const publicOpen =
    !!formOpenAt && !!formCloseAt && now >= formOpenAt && now <= formCloseAt;

  if (publicOpen) {
    return null;
  }

  if (!preRegistrationToken) {
    return "O formulário de inscrição não está aberto no momento.";
  }

  const storedToken =
    await caravanRepositoryServer.getPreRegistrationToken(caravanId);
  const preOpenAt = toDate(caravan.preRegistrationOpenAt);
  const preCloseAt = toDate(caravan.preRegistrationCloseAt);
  const preOpen =
    caravan.preRegistrationEnabled === true &&
    !!storedToken &&
    storedToken === preRegistrationToken &&
    !!preOpenAt &&
    !!preCloseAt &&
    now >= preOpenAt &&
    now <= preCloseAt &&
    (!formOpenAt || now < formOpenAt);

  if (!preOpen) {
    return "A pré-inscrição fechou. Para participar, faça a inscrição a partir da página de início.";
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateRegistrationInput & {
      preRegistrationToken?: string;
    };
    const { preRegistrationToken, ...input } = body;

    const panelUser = await getPanelSessionUser();
    if (panelUser?.role === "SECRETARY") {
      if (!panelUser.chapelId || input.chapelId !== panelUser.chapelId) {
        return NextResponse.json(
          { message: "Só pode inscrever participantes da sua capela" },
          { status: 403 }
        );
      }
    }

    if (!panelUser) {
      const accessError = await getPublicRegistrationAccessError(
        input.caravanId,
        preRegistrationToken
      );
      if (accessError) {
        return NextResponse.json({ message: accessError }, { status: 403 });
      }
    }

    if (!input.caravanId) {
      return NextResponse.json(
        { message: "caravanId é obrigatório" },
        { status: 400 }
      );
    }

    if (!input.phone || !input.fullName) {
      return NextResponse.json(
        { message: "phone e fullName são obrigatórios" },
        { status: 400 }
      );
    }

    const registration = await registrationRepositoryServer.create(input);

    return NextResponse.json(
      {
        message: "Inscrição criada com sucesso",
        registration,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating registration:", error);
    if (error instanceof Error) {
      return NextResponse.json(
        { message: error.message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { message: "Erro ao criar inscrição" },
      { status: 500 }
    );
  }
}
