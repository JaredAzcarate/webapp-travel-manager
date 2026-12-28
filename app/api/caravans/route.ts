import { toDate } from "@/common/utils/timestamp.utils";
import { CreateCaravanInput } from "@/features/caravans/models/caravans.model";
import { caravanRepositoryServer } from "@/features/caravans/repositories/caravans.repository.server";
import { requireAdminRole, requirePanelSession } from "@/lib/auth/panel-session.server";
import { NextRequest, NextResponse } from "next/server";

function validatePreRegistrationInput(input: CreateCaravanInput): string | null {
  if (!input.preRegistrationEnabled) {
    return null;
  }

  const preOpenAt = toDate(input.preRegistrationOpenAt);
  const preCloseAt = toDate(input.preRegistrationCloseAt);
  const formOpenAt = toDate(input.formOpenAt);

  if (!preOpenAt || !preCloseAt || !formOpenAt) {
    return "Indique as datas de início e fim da pré-inscrição";
  }
  if (preOpenAt >= preCloseAt) {
    return "A data de fim da pré-inscrição deve ser posterior à data de início";
  }
  if (preCloseAt > formOpenAt) {
    return "A pré-inscrição não pode terminar depois da abertura do formulário público";
  }
  return null;
}

export async function GET() {
  try {
    const auth = await requirePanelSession();
    if (!auth.ok) {
      return auth.response;
    }

    const caravans = await caravanRepositoryServer.getAll();
    return NextResponse.json({ caravans }, { status: 200 });
  } catch (error) {
    console.error("Error fetching caravans:", error);
    return NextResponse.json(
      { message: "Erro ao buscar viagens ao templo" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminRole();
    if (!auth.ok) {
      return auth.response;
    }

    const body = await request.json();

    if (body?.reservePreRegistration === true) {
      const reserved = await caravanRepositoryServer.reservePreRegistration();
      return NextResponse.json(
        {
          caravanId: reserved.caravanId,
          path: `/registration/${reserved.caravanId}?pre=${encodeURIComponent(reserved.token)}`,
        },
        { status: 200 }
      );
    }

    const reservedId =
      typeof body?.id === "string" && body.id.length > 0 ? body.id : undefined;
    const { id: _reservedId, reservePreRegistration: _reserve, ...input } =
      body as CreateCaravanInput & {
        id?: string;
        reservePreRegistration?: boolean;
      };

    if (!input.name) {
      return NextResponse.json(
        { message: "Nome é obrigatório" },
        { status: 400 }
      );
    }

    const preRegistrationError = validatePreRegistrationInput(input);
    if (preRegistrationError) {
      return NextResponse.json(
        { message: preRegistrationError },
        { status: 400 }
      );
    }

    const caravan = await caravanRepositoryServer.create(input, reservedId);

    return NextResponse.json(
      {
        message: "Viagem ao templo criado com sucesso",
        caravan,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error creating caravan:", error);
    return NextResponse.json(
      { message: "Erro ao criar viagem ao templo" },
      { status: 500 }
    );
  }
}
