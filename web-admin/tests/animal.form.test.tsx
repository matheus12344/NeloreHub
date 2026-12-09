// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/dynamic", () => ({ default: () => () => <div data-testid="quill" /> }));
vi.mock("@/components/ImageDropzone", () => ({ ImageDropzone: () => <div>Fotos</div> }));
import { AnimalFormModal } from "@/components/AnimalFormModal";
import { sample } from "./helpers";
import { flatGenealogy, readABCZSnapshot } from "@/lib/genealogy/genealogy-provider";
import { prepareGenealogyPersistence } from "@/services/abcz/abcz.import";
import { rgdQuery } from "./helpers";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Cadastro e edição existentes", () => {
  it("cadastro manual continua salvando sem depender da ABCZ", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 201 })); vi.stubGlobal("fetch", fetchMock);
    const onSuccess = vi.fn(); render(<AnimalFormModal isOpen onClose={vi.fn()} onSuccess={onSuccess} />); const user = userEvent.setup();
    await user.type(screen.getByPlaceholderText("Ex: HANOMET ou LUDY DE GARÇA"), "ANIMAL MANUAL");
    await user.click(screen.getByRole("button", { name: /Salvar|Cadastrar/ }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(fetchMock.mock.calls[0][0]).toBe("/api/animais");
    expect(JSON.parse(fetchMock.mock.calls[0][1]!.body as string).abczImportToken).toBeUndefined();
  });
  it("confirmação preenche aba Genealogia e salva pelo fluxo existente", async () => {
    const record = sample();
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async url => {
      const urlStr = String(url);
      if (urlStr === "/api/genealogy") {
        return new Response(JSON.stringify({ candidates: [{ genealogy: record, importToken: "signed.test" }], found: true }));
      }
      if (urlStr.startsWith("/api/animais/check-rgd")) {
        return new Response(JSON.stringify({ available: true }), { status: 200 });
      }
      return new Response("{}", { status: 201 });
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<AnimalFormModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} />); const user = userEvent.setup();
    await user.click(screen.getByLabelText("Consulta automática"));
    await user.type(screen.getByPlaceholderText("Ex: C6740 (deixe em branco se ND)"), "C001");
    await user.type(screen.getByLabelText("Sigla da raça ABCZ"), "NE"); await user.type(screen.getByLabelText("Grau de sangue ABCZ"), "PO"); await user.selectOptions(screen.getByLabelText("Sexo ABCZ"), "M");
    await user.click(screen.getByRole("button", { name: "Consultar genealogia" }));
    await user.click(await screen.findByRole("button", { name: "Confirmar e preservar dados existentes" }));
    expect((screen.getByPlaceholderText(/Nome ou RGD do Pai|Nome do Pai/) as HTMLInputElement).value).toBe("PAI TESTE");
    expect((screen.getByPlaceholderText("RGD da Mãe") as HTMLInputElement).value).toBe("M003");
    await user.click(screen.getByRole("button", { name: /Salvar|Cadastrar/ }));
    await waitFor(() => {
      const postCalls = fetchMock.mock.calls.filter(c => String(c[0]) === "/api/animais");
      expect(postCalls.length).toBe(1);
    });
    const saveCall = fetchMock.mock.calls.find(c => String(c[0]) === "/api/animais")!;
    const payload = JSON.parse(saveCall[1]!.body as string);
    expect(payload.abczImportToken).toBe("signed.test"); expect(payload.genealogy.paternalGrandfatherName).toBe("AVO TESTE");
    expect(payload.name).toBe("ANIMAL DE TESTE & CIA");
  });
  it("reabre cadastro salvo com fontes e bisavós sem consulta externa automática", async () => {
    const record = sample();
    const persisted = prepareGenealogyPersistence({ rgd: "C001", genealogy: flatGenealogy(record) }, {}, { genealogy: record, query: rgdQuery });
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ available: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    render(<AnimalFormModal isOpen onClose={vi.fn()} onSuccess={vi.fn()} initialData={{ id: "animal", name: "EXISTENTE", rgd: "C001", pedigree: JSON.parse(persisted.pedigree), genealogy: { ...flatGenealogy(record), source: "ABCZ" } }} />);
    const user = userEvent.setup(); await user.click(screen.getByRole("button", { name: "Genealogia" }));
    expect((screen.getByPlaceholderText(/Nome ou RGD do Pai|Nome do Pai/) as HTMLInputElement).value).toBe("PAI TESTE");
    expect(screen.getByText(/BISAVO TESTE/)).toBeTruthy();
    const genealogyCalls = fetchMock.mock.calls.filter(c => String(c[0]) === "/api/genealogy");
    expect(genealogyCalls).toHaveLength(0);
    expect(readABCZSnapshot(persisted.pedigree)?.status).toBe("confirmed");
  });
});
