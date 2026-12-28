import { caravanRepositoryServer } from "@/features/caravans/repositories/caravans.repository.server";
import { requireAdminRole } from "@/lib/auth/panel-session.server";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    const caravan = await caravanRepositoryServer.getById(id);

    if (!caravan.preRegistrationEnabled) {
      return NextResponse.json(
        { message: "A pré-inscrição não está ativa nesta viagem" },
        { status: 400 }
      );
    }

    const token = await caravanRepositoryServer.ensurePreRegistrationToken(id);

    return NextResponse.json(
      {
        token,
        path: `/registration/${id}?pre=${encodeURIComponent(token)}`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error fetching pre-registration link:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { message: "Viagem não encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { message: "Erro ao obter o link de pré-inscrição" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();
    const enabled = body?.enabled === true;
    const token = await caravanRepositoryServer.setPreRegistrationEnabled(
      id,
      enabled
    );

    if (!enabled || !token) {
      return NextResponse.json({ enabled: false }, { status: 200 });
    }

    return NextResponse.json(
      {
        enabled: true,
        token,
        path: `/registration/${id}?pre=${encodeURIComponent(token)}`,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating pre-registration status:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { message: "Viagem não encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { message: "Erro ao atualizar a pré-inscrição" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminRole();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;
    await caravanRepositoryServer.deletePreRegistrationTokenIfCaravanMissing(id);
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    console.error("Error deleting reserved pre-registration token:", error);
    return NextResponse.json(
      { message: "Erro ao limpar o link de pré-inscrição" },
      { status: 500 }
    );
  }
}
