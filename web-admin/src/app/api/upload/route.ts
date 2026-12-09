import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { createClient as createServerCookieClient } from "@/utils/supabase/server";
import { handleAuthError, requireAdminContext } from "@/lib/auth/server-auth";
import { checkMaxContentLength, checkRateLimit } from "@/lib/security/rate-limit";
import { recordAuditLog } from "@/lib/security/audit";

export const runtime = "nodejs";

type VerifiedImageFormat = "jpeg" | "png" | "webp" | "gif";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION_PX = 8000;

export function detectRasterMagicFormat(buf: Buffer): VerifiedImageFormat | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }

  // GIF87a / GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return "gif";
  }

  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

export async function validateAndSanitizeImageBuffer(rawBuffer: Buffer): Promise<{
  buffer: Buffer;
  ext: string;
  mimeType: string;
}> {
  const magicFormat = detectRasterMagicFormat(rawBuffer);
  if (!magicFormat) {
    throw new Error("INVALID_MAGIC_BYTES");
  }

  const pipeline = sharp(rawBuffer, {
    animated: magicFormat === "gif" || magicFormat === "webp",
    limitInputPixels: 64_000_000,
  });

  const metadata = await pipeline.metadata();
  if (
    !metadata.format ||
    metadata.format !== magicFormat ||
    !metadata.width ||
    !metadata.height ||
    metadata.width < 1 ||
    metadata.height < 1 ||
    metadata.width > MAX_DIMENSION_PX ||
    metadata.height > MAX_DIMENSION_PX
  ) {
    throw new Error("INVALID_IMAGE_METADATA");
  }

  if (magicFormat === "jpeg") {
    return {
      buffer: await pipeline.rotate().jpeg({ quality: 88, mozjpeg: true }).toBuffer(),
      ext: "jpg",
      mimeType: "image/jpeg",
    };
  }

  if (magicFormat === "png") {
    return {
      buffer: await pipeline.rotate().png({ compressionLevel: 8 }).toBuffer(),
      ext: "png",
      mimeType: "image/png",
    };
  }

  if (magicFormat === "webp") {
    return {
      buffer: await pipeline.rotate().webp({ quality: 88 }).toBuffer(),
      ext: "webp",
      mimeType: "image/webp",
    };
  }

  return {
    buffer: await pipeline.gif().toBuffer(),
    ext: "gif",
    mimeType: "image/gif",
  };
}

export async function POST(request: Request) {
  const tooLarge = checkMaxContentLength(request, Math.floor(MAX_UPLOAD_BYTES * 1.08));
  if (tooLarge) return tooLarge;

  const rateLimited = checkRateLimit(request, "upload", 20, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const adminCtx = await requireAdminContext(request, "upload");

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Armazenamento em nuvem não configurado no servidor." },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Nenhum arquivo válido enviado." },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Tamanho excedido. O arquivo deve ter no máximo 10MB." },
        { status: 413 }
      );
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    if (rawBuffer.byteLength === 0 || rawBuffer.byteLength > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Tamanho do buffer inválido." },
        { status: 413 }
      );
    }

    let sanitized: { buffer: Buffer; ext: string; mimeType: string };
    try {
      sanitized = await validateAndSanitizeImageBuffer(rawBuffer);
    } catch {
      await recordAuditLog({
        actorUserId: adminCtx.userId,
        actorAuthId: adminCtx.authUserId,
        action: "UPLOAD_REJECTED_INVALID_IMAGE",
        resourceType: "storage_animals",
        outcome: "DENIED",
        metadata: { declaredType: file.type, declaredSize: file.size },
        request,
      });
      return NextResponse.json(
        {
          error:
            "Arquivo inválido ou corrompido. Envie apenas imagens raster legítimas (JPG, PNG, WEBP ou GIF).",
          code: "INVALID_IMAGE",
        },
        { status: 400 }
      );
    }

    const cleanFileName = `animal_${crypto.randomUUID()}.${sanitized.ext}`;

    const authHeader = request.headers.get("authorization") || "";
    const storageClient = authHeader.toLowerCase().startsWith("bearer ")
      ? createSupabaseJsClient(supabaseUrl, supabaseKey, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { Authorization: authHeader } },
        })
      : createServerCookieClient(await cookies());

    const { error: uploadError } = await storageClient.storage
      .from("animals")
      .upload(cleanFileName, sanitized.buffer, {
        contentType: sanitized.mimeType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      console.error("Erro no upload autenticado do Supabase Storage:", uploadError.message);
      return NextResponse.json(
        { error: "Falha ao salvar a imagem no armazenamento em nuvem." },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = storageClient.storage
      .from("animals")
      .getPublicUrl(cleanFileName);

    await recordAuditLog({
      actorUserId: adminCtx.userId,
      actorAuthId: adminCtx.authUserId,
      action: "UPLOAD_ACCEPTED",
      resourceType: "storage_animals",
      resourceId: cleanFileName,
      metadata: {
        mimeType: sanitized.mimeType,
        size: sanitized.buffer.byteLength,
      },
      request,
    });

    return NextResponse.json({
      url: publicUrlData.publicUrl,
      fileName: cleanFileName,
      size: sanitized.buffer.byteLength,
      type: sanitized.mimeType,
    });
  } catch (error) {
    const authRes = handleAuthError(error);
    if (authRes) return authRes;
    console.error("Erro na rota /api/upload:", error);
    return NextResponse.json(
      { error: "Erro interno no processamento do upload." },
      { status: 500 }
    );
  }
}
