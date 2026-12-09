import { ABCZError } from "@/services/abcz/abcz.service";
import { genealogyError, lookupGenealogy } from "@/services/abcz/abcz.http";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get("content-length")) > 4096) throw new ABCZError("INVALID_QUERY", "Consulta acima do limite permitido.", 400);
    let body;
    try { body = await request.json(); } catch { throw new ABCZError("INVALID_QUERY", "Consulta inválida.", 400); }
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new ABCZError("INVALID_QUERY", "Consulta inválida.", 400);
    if (body.animalId !== undefined && (typeof body.animalId !== "string" || body.animalId.length > 100)) throw new ABCZError("INVALID_QUERY", "Cadastro inválido.", 400);
    return await lookupGenealogy(body.query, body.animalId, body.refresh === true);
  } catch (error) { return genealogyError(error); }
}
