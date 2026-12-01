import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/api/context";
import { ROLE_CAPABILITIES } from "@/lib/rbac/permissions";
import { recordAuditEvent } from "@/lib/engine/audit";

const UpdateRoleSchema = z.object({
  userId: z.string().uuid(),
  role: z.enum(["admin", "analyst", "operator"]),
});

export async function GET() {
  const session = await requireApiSession();
  if (!session.ok) return session.response;

  const { ctx } = session;
  if (!ROLE_CAPABILITIES[ctx.profile.role].canManageUsers) {
    return NextResponse.json(
      { error: "Only Admins can list and manage all user roles." },
      { status: 403 }
    );
  }

  try {
    const profiles = await ctx.repo.listProfiles();
    return NextResponse.json({ data: profiles });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list users" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;

  const { ctx } = session;
  if (!ROLE_CAPABILITIES[ctx.profile.role].canManageUsers) {
    await recordAuditEvent(ctx.repo, {
      userId: ctx.userId,
      action: "update_user_role",
      resourceType: "profile",
      resourceId: "unknown",
      outcome: "denied",
      metadata: { actorRole: ctx.profile.role },
    });
    return NextResponse.json(
      { error: "Only Admins can modify user roles." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = UpdateRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid user role update payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const updated = await ctx.repo.updateProfileRole(
      parsed.data.userId,
      parsed.data.role
    );

    await recordAuditEvent(ctx.repo, {
      userId: ctx.userId,
      action: "update_user_role",
      resourceType: "profile",
      resourceId: parsed.data.userId,
      outcome: "success",
      metadata: {
        targetEmail: updated.email,
        newRole: parsed.data.role,
      },
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update role" },
      { status: 500 }
    );
  }
}
