import { toDate } from "@/common/utils/timestamp.utils";
import { caravanRepositoryServer } from "@/features/caravans/repositories/caravans.repository.server";
import { NextRequest, NextResponse } from "next/server";

export type PreRegistrationAccessStatus =
  | "PUBLIC_OPEN"
  | "PRE_OPEN"
  | "PRE_NOT_STARTED"
  | "PRE_CLOSED"
  | "INVALID_LINK"
  | "FORM_CLOSED";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const token = request.nextUrl.searchParams.get("token") ?? "";
    const caravan = await caravanRepositoryServer.getById(id);
    const now = new Date();

    const formOpenAt = toDate(caravan.formOpenAt);
    const formCloseAt = toDate(caravan.formCloseAt);
    const preOpenAt = toDate(caravan.preRegistrationOpenAt);
    const preCloseAt = toDate(caravan.preRegistrationCloseAt);
    const publicOpen =
      !!formOpenAt && !!formCloseAt && now >= formOpenAt && now <= formCloseAt;

    if (!token) {
      return NextResponse.json(
        { status: publicOpen ? "PUBLIC_OPEN" : "FORM_CLOSED" },
        { status: 200 }
      );
    }

    const storedToken = await caravanRepositoryServer.getPreRegistrationToken(id);
    const tokenMatches = !!storedToken && storedToken === token;

    if (!caravan.preRegistrationEnabled || !tokenMatches) {
      return NextResponse.json({ status: "INVALID_LINK" }, { status: 200 });
    }

    // Once public registration has started, or pre-registration already ended,
    // the private link must stop working.
    if (
      (formOpenAt && now >= formOpenAt) ||
      (preCloseAt && now > preCloseAt)
    ) {
      return NextResponse.json({ status: "PRE_CLOSED" }, { status: 200 });
    }

    if (!preOpenAt || !preCloseAt) {
      return NextResponse.json({ status: "INVALID_LINK" }, { status: 200 });
    }

    if (now < preOpenAt) {
      return NextResponse.json(
        {
          status: "PRE_NOT_STARTED",
          preRegistrationOpenAt: preOpenAt.toISOString(),
        },
        { status: 200 }
      );
    }

    if (now >= preOpenAt && now <= preCloseAt) {
      return NextResponse.json({ status: "PRE_OPEN" }, { status: 200 });
    }

    return NextResponse.json({ status: "PRE_CLOSED" }, { status: 200 });
  } catch (error) {
    console.error("Error checking pre-registration access:", error);
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        { message: "Viagem não encontrada" },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { message: "Erro ao validar o link de pré-inscrição" },
      { status: 500 }
    );
  }
}
