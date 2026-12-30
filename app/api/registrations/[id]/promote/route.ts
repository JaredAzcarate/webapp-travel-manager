import { registrationRepositoryServer } from "@/features/registrations/repositories/registrations.repository.server";
import { denySecretaryIfWrongChapel } from "@/lib/auth/registration-access.server";
import { requirePanelSession } from "@/lib/auth/panel-session.server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requirePanelSession();
    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;

    const denied = await denySecretaryIfWrongChapel(id);
    if (denied) {
      return denied;
    }

    const registration =
      await registrationRepositoryServer.promoteFromWaitlist(id);

    return NextResponse.json(
      {
        message: "Inscrição promovida com sucesso",
        registration,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error promoting registration:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { message: "Inscrição não encontrada" },
        { status: 404 }
      );
    }
    if (
      error instanceof Error &&
      error.message === "Registration is not in waitlist"
    ) {
      return NextResponse.json(
        { message: "A inscrição não está na lista de espera" },
        { status: 400 }
      );
    }
    if (
      error instanceof Error &&
      error.message === "Bus is full, cannot promote from waitlist"
    ) {
      return NextResponse.json(
        {
          message:
            "O autocarro está cheio. Não é possível promover a inscrição da lista de espera",
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { message: "Erro ao promover inscrição" },
      { status: 500 }
    );
  }
}
