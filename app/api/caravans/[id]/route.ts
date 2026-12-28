import { toDate } from "@/common/utils/timestamp.utils";
import { UpdateCaravanInput } from "@/features/caravans/models/caravans.model";
import { caravanRepositoryServer } from "@/features/caravans/repositories/caravans.repository.server";
import { requireAdminRole } from "@/lib/auth/panel-session.server";
import { NextRequest, NextResponse } from "next/server";

function validatePreRegistrationInput(input: UpdateCaravanInput): string | null {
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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole();
    if (!auth.ok) {
      return auth.response;
    }

    const input: UpdateCaravanInput = await request.json();
    const { id } = await params;

    const preRegistrationError = validatePreRegistrationInput(input);
    if (preRegistrationError) {
      return NextResponse.json(
        { message: preRegistrationError },
        { status: 400 }
      );
    }

    const caravan = await caravanRepositoryServer.update(id, input);

    return NextResponse.json(
      {
        message: "Viagem atualizada com sucesso",
        caravan,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating caravan:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { message: "Viagem não encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { message: "Erro ao atualizar viagem" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;

    await caravanRepositoryServer.delete(id);

    return NextResponse.json(
      {
        message: "Viagem eliminada com sucesso",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error deleting caravan:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { message: "Viagem não encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { message: "Erro ao eliminar viagem" },
      { status: 500 }
    );
  }
}
