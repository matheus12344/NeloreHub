import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ABCZGenealogyService, getABCZConfig, parseGenealogy, validateQuery } from "@/services/abcz/abcz.service";
import { fixture, rgdQuery, sample } from "./helpers";

const fault = readFileSync(new URL("./fixtures/fault.xml", import.meta.url), "utf8");
const empty = readFileSync(new URL("./fixtures/empty.xml", import.meta.url), "utf8");
const config = () => getABCZConfig({ ABCZ_SOFTWARE_ID: "123", ABCZ_CACHE_TTL_SECONDS: "300" });
const response = (body = fixture, status = 200) => new Response(body, { status });

describe("Contrato e normalização SOAP ABCZ", () => {
  it("normaliza RGD e mantém zeros significativos", () => expect(validateQuery({ ...rgdQuery, rgd: " c 001 " })).toEqual(rgdQuery));
  it.each([{}, { mode: "sui", serieAlfa: "TEST" }, { ...rgdQuery, sex: "" }, { ...rgdQuery, race: "" }, { ...rgdQuery, rgd: "<evil>" }, { mode: "name", name: "TEST" }])("rejeita pesquisa incompleta/inválida %#", query => expect(() => validateQuery(query)).toThrow());
  it("usa vínculos oficiais, sexo e chaves compostas, nunca posição da lista", () => {
    const record = sample();
    expect(record.animal.name).toBe("ANIMAL DE TESTE & CIA");
    expect(record.animal.externalId).toBe("SUI:TEST:0001");
    expect(record.father?.name).toBe("PAI TESTE");
    expect(record.mother?.name).toBe("MAE TESTE");
    expect(record.paternalGrandfather?.father?.name).toBe("BISAVO TESTE");
    expect(record.paternalGrandmother).toBeNull();
    expect(record.maternalGrandfather).toBeNull();
  });
  it("consulta SUI usando Série Alfa + RGN", () => {
    const xml = fixture.replaceAll("PesquisarAnimalRGD_GEN", "PesquisarAnimalSUI_GEN");
    expect(parseGenealogy(xml, "PesquisarAnimalSUI_GEN", { mode: "sui", serieAlfa: "TEST", rgn: "0001" })).toHaveLength(1);
  });
  it("não aceita animal principal diferente da pesquisa", () => expect(parseGenealogy(fixture, "PesquisarAnimalRGD_GEN", { ...rgdQuery, rgd: "OUTRO" })).toEqual([]));
  it("resposta vazia não inventa genealogia", () => expect(parseGenealogy(empty, "PesquisarAnimalRGD_GEN", rgdQuery)).toEqual([]));
  it("aceita mensagem positiva não padronizada com animais confirmados", () => expect(parseGenealogy(fixture.replace("<mensagem>OK</mensagem>", "<mensagem>Pesquisa concluída.</mensagem>"), "PesquisarAnimalRGD_GEN", rgdQuery)).toHaveLength(1));
  it("SOAP Fault é tratado sem expor texto bruto", () => expect(() => parseGenealogy(fault, "PesquisarAnimalRGD_GEN", rgdQuery)).toThrow("A ABCZ não conseguiu processar"));
  it.each(["<bad>", '<!DOCTYPE x [<!ENTITY evil SYSTEM "file:///etc/passwd">]><x>&evil;</x>', '<x>' + '<a>'.repeat(60) + '</a>'.repeat(60) + '</x>', '<Envelope><Body><wrong/></Body></Envelope>'])("rejeita XML malformado/XXE/estrutura inesperada %#", xml => expect(() => parseGenealogy(xml, "PesquisarAnimalRGD_GEN", rgdQuery)).toThrow());
  it("deduplica registros idênticos e não deduz pais por nome", () => {
    const root = fixture.match(/<animaisPesquisados>([\s\S]*?)<\/animaisPesquisados>/)![1];
    expect(parseGenealogy(fixture.replace(root, root + root), "PesquisarAnimalRGD_GEN", rgdQuery)).toHaveLength(1);
    const xml = fixture.replace(root, root + root.replace("ANIMAL DE TESTE &amp; CIA", "OUTRO NOME MESMA CHAVE"));
    expect(parseGenealogy(xml, "PesquisarAnimalRGD_GEN", rgdQuery)).toHaveLength(2);
  });
  it("não resolve pai com chave ambígua", () => {
    const father = fixture.match(/<AnimalParaGenealogia><racasigla>NE<\/racasigla>[\s\S]*?<serie>PAI<\/serie>[\s\S]*?<\/AnimalParaGenealogia>/)![0];
    const xml = fixture.replace("</animaisDaGenealogia>", father.replace("PAI TESTE", "PAI DIVERGENTE") + "</animaisDaGenealogia>");
    expect(parseGenealogy(xml, "PesquisarAnimalRGD_GEN", rgdQuery)[0].father?.name).toBeNull();
  });
  it("interrompe ciclos de ascendência", () => {
    const xml = fixture.replace("<serie>BIS</serie><rgn>0005</rgn></pai>", "<serie>TEST</serie><rgn>0001</rgn></pai>");
    expect(parseGenealogy(xml, "PesquisarAnimalRGD_GEN", rgdQuery)[0].paternalGrandfather?.father).toBeNull();
  });
});

describe("Transporte, configuração e cache", () => {
  it("monta SOAPAction, namespace e parâmetros RGD reais", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(response());
    await new ABCZGenealogyService(config(), transport).search(rgdQuery, "admin");
    const options = transport.mock.calls[0][1]!;
    expect(options.headers).toMatchObject({ SOAPAction: '"https://www.abczstat.com.br/softwareterceiros/PesquisarAnimalRGD_GEN"' });
    expect(options.body).toContain("<raca_sigla>NE</raca_sigla>");
    expect(options.body).toContain("<software>123</software>");
    expect(options.body).not.toContain("senha");
  });
  it("monta consulta SUI", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(response(fixture.replaceAll("PesquisarAnimalRGD_GEN", "PesquisarAnimalSUI_GEN")));
    await new ABCZGenealogyService(config(), transport).search({ mode: "sui", serieAlfa: "TEST", rgn: "0001" }, "admin");
    expect(transport.mock.calls[0][1]?.body).toContain("<seriealfa>TEST</seriealfa><rgn>0001</rgn>");
  });
  it("envia credenciais somente em PesquisarGenealogia e escapa XML", async () => {
    const cfg = getABCZConfig({ ABCZ_SOFTWARE_ID: "123", ABCZ_OPERATION: "PesquisarGenealogia", ABCZ_CREATOR_CODE: "99", ABCZ_USERNAME: "user&x", ABCZ_PASSWORD: "secret<x>" });
    const transport = vi.fn<typeof fetch>().mockResolvedValue(response(fixture.replaceAll("PesquisarAnimalRGD_GEN", "PesquisarGenealogia")));
    const result = await new ABCZGenealogyService(cfg, transport).search(rgdQuery, "admin");
    expect(transport.mock.calls[0][1]?.body).toContain("<senha>secret&lt;x&gt;</senha>");
    expect(JSON.stringify(result)).not.toContain("secret");
  });
  it.each([{}, { ABCZ_SOFTWARE_ID: "-1" }, { ABCZ_SOFTWARE_ID: "1", ABCZ_OPERATION: "PesquisarGenealogia" }, { ABCZ_SOFTWARE_ID: "1", ABCZ_SOAP_URL: "file:///local" }])("integração indisponível sem configuração válida %#", env => expect(() => getABCZConfig(env)).toThrow());
  it("cache por usuário, normalização e atualização que ignora cache", async () => {
    const transport = vi.fn<typeof fetch>().mockImplementation(async () => response());
    const service = new ABCZGenealogyService(config(), transport);
    await service.search(rgdQuery, "a"); await service.search({ ...rgdQuery, rgd: " c 001 " }, "a");
    expect(transport).toHaveBeenCalledTimes(1);
    await service.search(rgdQuery, "b"); await service.search(rgdQuery, "a", true);
    expect(transport).toHaveBeenCalledTimes(3);
  });
  it("compartilha apenas chamadas simultâneas do mesmo usuário", async () => {
    const transport = vi.fn<typeof fetch>().mockImplementation(async () => response());
    const service = new ABCZGenealogyService(config(), transport);
    await Promise.all([service.search(rgdQuery, "a"), service.search(rgdQuery, "a")]);
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it("SOAP Fault com HTTP 500", async () => {
    const service = new ABCZGenealogyService(config(), vi.fn<typeof fetch>().mockResolvedValue(response(fault, 500)));
    await expect(service.search(rgdQuery, "a")).rejects.toMatchObject({ code: "SOAP_FAULT" });
  });
  it("erro de autenticação HTTP", async () => {
    const service = new ABCZGenealogyService(config(), vi.fn<typeof fetch>().mockResolvedValue(response("secret", 403)));
    await expect(service.search(rgdQuery, "a")).rejects.toMatchObject({ code: "ABCZ_AUTH" });
  });
  it("mensagem de autenticação em resposta SOAP", () => expect(() => parseGenealogy(empty.replace("Nenhum animal encontrado", "Senha inválida: secret"), "PesquisarAnimalRGD_GEN", rgdQuery)).toThrow("recusou a autorização"));
  it("timeout cancela transporte", async () => {
    const transport = vi.fn<typeof fetch>().mockImplementation((_url, options) => new Promise((_resolve, reject) => options?.signal?.addEventListener("abort", () => reject(new Error("abort")))));
    await expect(new ABCZGenealogyService({ ...config(), timeoutMs: 10 }, transport).search(rgdQuery, "a")).rejects.toMatchObject({ code: "TIMEOUT" });
  });
  it("erro de rede amigável", async () => {
    await expect(new ABCZGenealogyService(config(), vi.fn<typeof fetch>().mockRejectedValue(new Error("internal-secret"))).search(rgdQuery, "a")).rejects.toMatchObject({ code: "UNAVAILABLE" });
  });
});
