import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const roles = ["admin", "cashier", "stock_manager"];

class ApiError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function responseError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ApiError) {
    return responseError(error.message, error.status);
  }

  console.error("Erreur API Personnel :", error);

  return responseError("Une erreur serveur est survenue.", 500);
}

async function getContext(request: Request, companyId: string) {
  if (!url || !publicKey || !serviceKey) {
    throw new ApiError("Configuration serveur Supabase incomplète.", 500);
  }

  const authorization = request.headers.get("authorization") || "";

  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7).trim()
    : "";

  if (!token) {
    throw new ApiError("Session utilisateur manquante.", 401);
  }

  const userClient = createClient(url, publicKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const adminClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await userClient.auth.getUser(token);

  if (error || !data.user) {
    throw new ApiError(
      "Session invalide. Veuillez vous reconnecter.",
      401
    );
  }

  const { data: membership, error: membershipError } =
    await adminClient
      .from("company_members")
      .select("role")
      .eq("company_id", companyId)
      .eq("user_id", data.user.id)
      .maybeSingle();

  if (membershipError) {
    console.error("Erreur vérification membre :", membershipError);
    throw new ApiError("Impossible de vérifier vos autorisations.", 500);
  }

  if (!membership) {
    throw new ApiError(
      "Vous n'avez pas accès à cette entreprise.",
      403
    );
  }

  if (!["owner", "admin"].includes(membership.role)) {
    throw new ApiError(
      "Vous n'avez pas les autorisations nécessaires.",
      403
    );
  }

  return {
    user: data.user,
    role: membership.role,
    userClient,
    adminClient,
  };
}

function validUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const companyId = searchParams.get("companyId") || "";

    if (!validUuid(companyId)) {
      throw new ApiError("Identifiant d'entreprise invalide.");
    }

    const { adminClient } = await getContext(request, companyId);

    const { data: members, error } = await adminClient
      .from("company_members")
      .select("user_id, role, created_at")
      .eq("company_id", companyId)
      .order("created_at", { ascending: true });

    if (error) {
      throw new ApiError("Impossible de charger les membres.", 500);
    }

    const result = await Promise.all(
      (members || []).map(async (member) => {
        const { data, error: userError } =
          await adminClient.auth.admin.getUserById(member.user_id);

        return {
          user_id: member.user_id,
          email:
            !userError && data.user?.email
              ? data.user.email
              : "Adresse indisponible",
          role: member.role,
          created_at: member.created_at,
        };
      })
    );

    return NextResponse.json({ members: result });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      throw new ApiError("Corps de requête invalide.");
    }

    const companyId = String(body.companyId || "");
    const email = String(body.email || "").trim().toLowerCase();
    const role = String(body.role || "");

    if (!validUuid(companyId)) {
      throw new ApiError("Identifiant d'entreprise invalide.");
    }

    if (!validEmail(email)) {
      throw new ApiError("Adresse e-mail invalide.");
    }

    if (!roles.includes(role)) {
      throw new ApiError("Rôle sélectionné invalide.");
    }

    const context = await getContext(request, companyId);

    if (context.user.email?.toLowerCase() === email) {
      throw new ApiError("Vous ne pouvez pas vous inviter vous-même.");
    }

    if (role === "admin" && context.role !== "owner") {
      throw new ApiError(
        "Seul le propriétaire peut inviter un administrateur.",
        403
      );
    }

    const redirectBase = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      "https://nextbusiness-brown.vercel.app"
    ).replace(/\/+$/, "");

    const { data: invitation, error: invitationError } =
      await context.adminClient.auth.admin.inviteUserByEmail(email, {
        redirectTo: `${redirectBase}/accepter-invitation`,
      });

    if (invitationError || !invitation.user) {
      console.error("Erreur invitation Supabase :", invitationError);

      throw new ApiError(
        "Impossible d'envoyer cette invitation. Vérifiez l'adresse et réessayez.",
        400
      );
    }

    const invitedUserId = invitation.user.id;

    const { error: memberError } = await context.userClient.rpc(
      "add_company_member",
      {
        p_company_id: companyId,
        p_user_id: invitedUserId,
        p_role: role,
      }
    );

    if (memberError) {
      console.error("Erreur rattachement membre :", memberError);

      return NextResponse.json(
        {
          error:
            "L'invitation a été créée, mais le rattachement à l'entreprise a échoué. Le compte utilisateur a été conservé. Vérifiez les autorisations et contactez l'administrateur avant de réessayer.",
          invitationCreated: true,
          membershipCreated: false,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Invitation envoyée avec succès.",
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      throw new ApiError("Corps de requête invalide.");
    }

    const companyId = String(body.companyId || "");
    const userId = String(body.userId || "");
    const role = String(body.role || "");

    if (!validUuid(companyId) || !validUuid(userId)) {
      throw new ApiError("Identifiants invalides.");
    }

    if (!roles.includes(role)) {
      throw new ApiError("Rôle sélectionné invalide.");
    }

    const context = await getContext(request, companyId);

    if (role === "admin" && context.role !== "owner") {
      throw new ApiError(
        "Seul le propriétaire peut attribuer le rôle administrateur.",
        403
      );
    }

    const { data, error } = await context.userClient.rpc(
      "update_company_member_role",
      {
        p_company_id: companyId,
        p_user_id: userId,
        p_role: role,
      }
    );

    if (error) {
      throw new ApiError(error.message);
    }

    if (!data) {
      throw new ApiError("Modification non effectuée.");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    let body: Record<string, unknown>;

    try {
      body = await request.json();
    } catch {
      throw new ApiError("Corps de requête invalide.");
    }

    const companyId = String(body.companyId || "");
    const userId = String(body.userId || "");

    if (!validUuid(companyId) || !validUuid(userId)) {
      throw new ApiError("Identifiants invalides.");
    }

    const context = await getContext(request, companyId);

    const { data, error } = await context.userClient.rpc(
      "remove_company_member",
      {
        p_company_id: companyId,
        p_user_id: userId,
      }
    );

    if (error) {
      throw new ApiError(error.message);
    }

    if (!data) {
      throw new ApiError("Révocation non effectuée.");
    }

    return NextResponse.json({
      success: true,
      message: "Accès à cette entreprise révoqué.",
    });
  } catch (error) {
    return handleError(error);
  }
}
