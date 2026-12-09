import { XMLParser, XMLValidator } from "fast-xml-parser";
import { type ABCZAnimal, type AncestorData, type GenealogyQuery, type GenealogyRecord, normalizeIdentifier } from "@/lib/genealogy/genealogy-provider";

const namespace = "https://www.abczstat.com.br/softwareterceiros/";
const defaultUrl = `${namespace}eletro.asmx`;
const maxResponseBytes = 2 * 1024 * 1024;
type XmlObject = Record<string, unknown>;

export class ABCZError extends Error {
  constructor(public code: string, message: string, public status = 502) { super(message); }
}

export function validateQuery(input: unknown): GenealogyQuery {
  const value = input as Record<string, unknown> | null;
  if (!value || typeof value !== "object") throw new ABCZError("INVALID_QUERY", "Informe os identificadores do animal.", 400);
  const identifier = (key: string, max = 30) => {
    if (typeof value[key] !== "string" || (value[key] as string).length > 80) throw new ABCZError("INVALID_QUERY", `Informe ${key}.`, 400);
    const clean = normalizeIdentifier(value[key] as string);
    if (!clean || clean.length > max || !/^[A-Z0-9-]+$/.test(clean)) throw new ABCZError("INVALID_QUERY", `Identificador ${key} inválido.`, 400);
    return clean;
  };
  if (value.mode === "sui") return { mode: "sui", serieAlfa: identifier("serieAlfa", 12), rgn: identifier("rgn") };
  if (value.mode === "rgd") {
    if (value.sex !== "M" && value.sex !== "F") throw new ABCZError("INVALID_QUERY", "Informe o sexo para consultar por RGD.", 400);
    return { mode: "rgd", rgd: identifier("rgd"), race: identifier("race", 12), bloodGrade: identifier("bloodGrade", 12), sex: value.sex };
  }
  throw new ABCZError("INVALID_QUERY", "Escolha RGD ou Série Alfa + RGN (SUI).", 400);
}

const object = (value: unknown): XmlObject => value && typeof value === "object" && !Array.isArray(value) ? value as XmlObject : {};
const list = (value: unknown): XmlObject[] => (Array.isArray(value) ? value : value ? [value] : []).map(object).filter(v => v["@_nil"] !== "true");
const string = (value: unknown): string | null => typeof value === "string" && value.trim() ? value.trim() : null;

function animal(value: XmlObject, sex?: string): ABCZAnimal {
  const rgd = string(value.rgd);
  const rgn = string(value.rgn);
  const serieAlfa = string(value.serie);
  const race = string(value.racasigla);
  const bloodGrade = string(value.graudesanguesigla);
  const actualSex = string(value.sexo) || sex || null;
  // The WSDL exposes no numeric external ID. Composite keys are explicitly labeled.
  const externalId = serieAlfa && rgn ? `SUI:${normalizeIdentifier(serieAlfa)}:${normalizeIdentifier(rgn)}` :
    rgd && race && bloodGrade && actualSex ? `RGD:${[race, bloodGrade, actualSex, rgd].map(normalizeIdentifier).join(":")}` : null;
  return { externalId, name: string(value.nome), rgd, rgn, serieAlfa, race, bloodGrade, sex: actualSex, birthDate: string(value.nascimento) };
}

function matches(reference: ABCZAnimal, candidate: ABCZAnimal): boolean {
  if (reference.serieAlfa && reference.rgn) return Boolean(candidate.serieAlfa && candidate.rgn &&
    normalizeIdentifier(reference.serieAlfa) === normalizeIdentifier(candidate.serieAlfa) && normalizeIdentifier(reference.rgn) === normalizeIdentifier(candidate.rgn));
  return Boolean(reference.rgd && reference.race && reference.bloodGrade && reference.sex && candidate.rgd && candidate.race && candidate.bloodGrade && candidate.sex &&
    [reference.rgd, reference.race, reference.bloodGrade, reference.sex].map(normalizeIdentifier).join(":") ===
    [candidate.rgd, candidate.race, candidate.bloodGrade, candidate.sex].map(normalizeIdentifier).join(":"));
}

function rootMatches(root: ABCZAnimal, query: GenealogyQuery): boolean {
  if (query.mode === "sui") return Boolean(root.serieAlfa && root.rgn && normalizeIdentifier(root.serieAlfa) === query.serieAlfa && normalizeIdentifier(root.rgn) === query.rgn);
  return Boolean(root.rgd && root.race && root.bloodGrade && root.sex && normalizeIdentifier(root.rgd) === query.rgd &&
    normalizeIdentifier(root.race) === query.race && normalizeIdentifier(root.bloodGrade) === query.bloodGrade && normalizeIdentifier(root.sex) === query.sex);
}

export function parseGenealogy(xml: string, operation: string, query: GenealogyQuery, now = new Date()): GenealogyRecord[] {
  if (Buffer.byteLength(xml) > maxResponseBytes || /<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw new ABCZError("INVALID_XML", "A ABCZ retornou uma resposta inválida. Tente novamente.");
  let parsed: XmlObject;
  try { parsed = new XMLParser({ removeNSPrefix: true, ignoreAttributes: false, parseTagValue: false, processEntities: true, maxNestedTags: 30 }).parse(xml); }
  catch { throw new ABCZError("INVALID_XML", "A ABCZ retornou uma resposta inválida."); }
  const body = object(object(parsed.Envelope).Body);
  if (body.Fault) {
    const fault = object(body.Fault);
    const description = `${string(fault.faultstring) || ""} ${JSON.stringify(fault.Reason || "")}`;
    const auth = /autentic|senha|login|credencia|permission|unauthor|acesso negado/i.test(description);
    throw new ABCZError(auth ? "ABCZ_AUTH" : "SOAP_FAULT", auth ? "A ABCZ recusou as credenciais da integração. Verifique a configuração no servidor." : "A ABCZ não conseguiu processar a consulta.");
  }
  const response = object(body[`${operation}Response`]);
  if (!(`${operation}Result` in response)) throw new ABCZError("INVALID_XML", "A ABCZ retornou uma estrutura inesperada.");
  const result = object(response[`${operation}Result`]);
  const message = string(result.mensagem);
  const rawRoots = list(object(result.animaisPesquisados).AnimalParaGenealogia);
  const auth = Boolean(message && /autentic|senha|login|credencia|software|n[aã]o autoriz|permiss|acesso negado/i.test(message));
  const notFound = Boolean(message && /nenhum|n[aã]o (encontr|localiz|exist)|animal n[aã]o|sem (registro|animal)/i.test(message));
  const rejected = Boolean(message && /erro|falha|inv[aá]lid|indispon[ií]vel|negado/i.test(message));
  if (auth || rejected || (message && !rawRoots.length && !notFound && !/^(ok|sucesso|consulta realizada)/i.test(message))) {
    throw new ABCZError(auth ? "ABCZ_AUTH" : "ABCZ_REJECTED", auth ? "A ABCZ recusou a autorização da integração. Verifique a configuração no servidor." : "A ABCZ informou uma falha na consulta.");
  }
  const roots = rawRoots.filter(root => rootMatches(animal(root), query));
  const records = [...roots, ...list(object(result.animaisDaGenealogia).AnimalParaGenealogia)];
  if (records.length > 2000 || roots.length > 20) throw new ABCZError("INVALID_XML", "A ABCZ retornou resultados demais para esta consulta.");
  const resolve = (raw: XmlObject, sex: "M" | "F", visited: Set<string>, depth: number): AncestorData | null => {
    if (!Object.keys(raw).length || raw["@_nil"] === "true") return null;
    const reference = animal(raw, sex);
    if (!reference.externalId && !reference.rgd && !reference.rgn && !reference.name) return null;
    const found = records.filter(record => matches(reference, animal(record)));
    const unique = [...new Map(found.map(record => [JSON.stringify(record), record])).values()];
    const data = unique.length === 1 ? unique[0] : raw;
    const node = animal(data, sex);
    const key = node.externalId;
    if (depth > 6 || (key && visited.has(key))) return null;
    const next = new Set(visited);
    if (key) next.add(key);
    return { ...node, father: resolve(object(data.pai), "M", next, depth + 1), mother: resolve(object(data.mae), "F", next, depth + 1) };
  };
  return [...new Map(roots.map(root => [JSON.stringify(root), root])).values()].map(root => {
    const main = animal(root);
    const seen = new Set(main.externalId ? [main.externalId] : []);
    const father = resolve(object(root.pai), "M", seen, 1);
    const mother = resolve(object(root.mae), "F", seen, 1);
    return { animal: main, father, mother, paternalGrandfather: father?.father ?? null, paternalGrandmother: father?.mother ?? null,
      maternalGrandfather: mother?.father ?? null, maternalGrandmother: mother?.mother ?? null, source: "ABCZ", updatedAt: now.toISOString() };
  });
}

export interface ABCZConfig {
  url: string; softwareId: number; username?: string; password?: string; creatorCode?: number;
  authenticated: boolean; timeoutMs: number; cacheTtlMs: number;
}

export function getABCZConfig(env: Record<string, string | undefined> = process.env): ABCZConfig {
  const int = (name: string, required = true) => {
    const value = env[name];
    if (!value && !required) return undefined;
    if (!value || !/^\d+$/.test(value) || Number(value) <= 0 || Number(value) > 2147483647) throw new ABCZError("NOT_CONFIGURED", `Integração indisponível. Configure ${name} no servidor.`, 503);
    return Number(value);
  };
  const url = env.ABCZ_SOAP_URL || defaultUrl;
  try { if (new URL(url).protocol !== "https:") throw new Error(); }
  catch { throw new ABCZError("NOT_CONFIGURED", "Configure uma URL HTTPS válida para ABCZ_SOAP_URL.", 503); }
  const authenticated = env.ABCZ_OPERATION === "PesquisarGenealogia";
  if (env.ABCZ_OPERATION && !authenticated && env.ABCZ_OPERATION !== "GEN") throw new ABCZError("NOT_CONFIGURED", "ABCZ_OPERATION deve ser GEN ou PesquisarGenealogia.", 503);
  if (authenticated && (!env.ABCZ_USERNAME || !env.ABCZ_PASSWORD)) throw new ABCZError("NOT_CONFIGURED", "Configure ABCZ_USERNAME e ABCZ_PASSWORD no servidor.", 503);
  const timeoutMs = Number(env.ABCZ_TIMEOUT_MS || 12000);
  const cacheTtlMs = Number(env.ABCZ_CACHE_TTL_SECONDS || 300) * 1000;
  if (!Number.isFinite(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000 || !Number.isFinite(cacheTtlMs) || cacheTtlMs < 0 || cacheTtlMs > 3600000) throw new ABCZError("NOT_CONFIGURED", "Timeout ou cache ABCZ inválido.", 503);
  return { url, softwareId: int("ABCZ_SOFTWARE_ID")!, authenticated, username: env.ABCZ_USERNAME, password: env.ABCZ_PASSWORD,
    creatorCode: authenticated ? int("ABCZ_CREATOR_CODE") : undefined, timeoutMs, cacheTtlMs };
}

function escapeXml(value: string | number) { return String(value).replace(/[<>&"']/g, char => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char]!); }

export class ABCZGenealogyService {
  private cache = new Map<string, { expires: number; records: GenealogyRecord[] }>();
  private pending = new Map<string, Promise<GenealogyRecord[]>>();
  constructor(private config: ABCZConfig, private transport: typeof fetch = fetch) {}

  async search(input: unknown, scope: string, refresh = false): Promise<GenealogyRecord[]> {
    const query = validateQuery(input);
    const key = `${scope}:${JSON.stringify(query)}`;
    const cached = this.cache.get(key);
    if (!refresh && cached && cached.expires > Date.now()) return structuredClone(cached.records);
    const running = this.pending.get(key);
    if (running) return structuredClone(await running);
    const promise = this.call(query);
    this.pending.set(key, promise);
    try {
      const records = await promise;
      if (this.cache.size >= 200) this.cache.delete(this.cache.keys().next().value!);
      if (records.length && this.config.cacheTtlMs > 0) this.cache.set(key, { records, expires: Date.now() + this.config.cacheTtlMs });
      return structuredClone(records);
    } finally { this.pending.delete(key); }
  }

  private async call(query: GenealogyQuery): Promise<GenealogyRecord[]> {
    const config = this.config;
    const operation = config.authenticated ? "PesquisarGenealogia" : query.mode === "sui" ? "PesquisarAnimalSUI_GEN" : "PesquisarAnimalRGD_GEN";
    const fields: Record<string, string | number> = config.authenticated ? {
      criador_codigo: config.creatorCode!, login: config.username!, senha: config.password!,
      seriealfa: query.mode === "sui" ? query.serieAlfa : "", rgn: query.mode === "sui" ? query.rgn : "",
      raca_sigla: query.mode === "rgd" ? query.race : "", graudesangue_sigla: query.mode === "rgd" ? query.bloodGrade : "",
      sexo: query.mode === "rgd" ? query.sex : "", rgd: query.mode === "rgd" ? query.rgd : "", software: config.softwareId,
    } : query.mode === "sui" ? { seriealfa: query.serieAlfa, rgn: query.rgn, software: config.softwareId } :
      { raca_sigla: query.race, graudesangue_sigla: query.bloodGrade, sexo: query.sex, rgd: query.rgd, software: config.softwareId };
    const body = `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><${operation} xmlns="${namespace}">${Object.entries(fields).map(([key, value]) => `<${key}>${escapeXml(value)}</${key}>`).join("")}</${operation}></soap:Body></soap:Envelope>`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
    try {
      const response = await this.transport(config.url, { method: "POST", headers: { "Content-Type": "text/xml; charset=utf-8", SOAPAction: `"${namespace}${operation}"` }, body, signal: controller.signal, cache: "no-store", redirect: "error" });
      if (response.status === 401 || response.status === 403) throw new ABCZError("ABCZ_AUTH", "A ABCZ recusou a autorização da integração.");
      const reader = response.body?.getReader();
      if (!reader) throw new ABCZError("INVALID_XML", "A ABCZ retornou uma resposta vazia.");
      let size = 0;
      let xml = "";
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxResponseBytes) { await reader.cancel(); throw new ABCZError("INVALID_XML", "Resposta da ABCZ acima do limite permitido."); }
        xml += decoder.decode(value, { stream: true });
      }
      xml += decoder.decode();
      const records = parseGenealogy(xml, operation, query);
      if (!response.ok) throw new ABCZError("UNAVAILABLE", "A ABCZ está indisponível. Tente novamente mais tarde.");
      return records;
    } catch (error) {
      if (error instanceof ABCZError) throw error;
      if (controller.signal.aborted) throw new ABCZError("TIMEOUT", "A consulta à ABCZ demorou além do esperado. Tente novamente.", 504);
      throw new ABCZError("UNAVAILABLE", "Não foi possível conectar à ABCZ. Tente novamente.");
    } finally { clearTimeout(timeout); }
  }
}

let service: ABCZGenealogyService | undefined;
export function getABCZService() { return service ??= new ABCZGenealogyService(getABCZConfig()); }
