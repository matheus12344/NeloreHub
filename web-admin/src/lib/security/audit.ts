import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getClientIdentifier } from "./rate-limit";

const REDACTED_KEY_PATTERN = /password|secret|token|authorization|cookie|api_key|apikey|signature|private/i;

function scrubMetadata(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || value === undefined) return null;
  if (typeof value === "string") return value.slice(0, 300);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => scrubMetadata(item, depth + 1));
  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEY_PATTERN.test(k)) {
        result[k] = "[REDACTED]";
      } else {
        result[k] = scrubMetadata(v, depth + 1);
      }
    }
    return result;
  }
  return String(value).slice(0, 120);
}

function hashClientIp(request?: Request): string | null {
  if (!request) return null;
  const ip = getClientIdentifier(request);
  if (!ip || ip === "local") return null;
  const salt = process.env.AUDIT_IP_SALT || "nelorehub-audit-v1";
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24);
}

export interface AuditLogInput {
  actorUserId?: string | null;
  actorAuthId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome?: "SUCCESS" | "DENIED" | "FAILURE";
  metadata?: Record<string, unknown>;
  request?: Request;
}

export async function recordAuditLog(input: AuditLogInput): Promise<void> {
  const safeMetadata = JSON.stringify(scrubMetadata(input.metadata || {}) || {});
  const ipHash = hashClientIp(input.request);

  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: input.actorUserId || null,
        actorAuthId: input.actorAuthId || null,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId || null,
        outcome: input.outcome || "SUCCESS",
        metadata: safeMetadata,
        ipHash,
      },
    });
  } catch (err) {
    console.error("[AUDIT_FALLBACK]", JSON.stringify({
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId || null,
      outcome: input.outcome || "SUCCESS",
      actorAuthId: input.actorAuthId || null,
      error: err instanceof Error ? err.message : "unknown",
    }));
  }
}

