// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ABCZGenealogyPanel } from "@/components/ABCZGenealogyPanel";
import { sample } from "./helpers";
const candidate = () => ({ genealogy: sample(), importToken: "signed.test" });
const success = (multiple = false) => new Response(JSON.stringify({ found: true, message: "Confira a identificação", candidates: multiple ? [candidate(), { ...candidate(), genealogy: { ...sample(), animal: { ...sample().animal, name: "ALTERNATIVA" } } }] : [candidate()] }));
let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
beforeEach(() => { fetchMock = vi.fn<typeof fetch>().mockImplementation(async () => success()); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers(); });
const props = () => ({ rgd: "C001", isEditing: true, animalId: "animal", fields: {}, onApply: vi.fn() });
async function qualify() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Sigla da raça ABCZ"), "NE");
  await user.type(screen.getByLabelText("Grau de sangue ABCZ"), "PO");
  await user.selectOptions(screen.getByLabelText("Sexo ABCZ"), "M");
  return user;
}

describe("Consulta no formulário", () => {
  it("não consulta edição nem identificadores incompletos", async () => {
    render(<ABCZGenealogyPanel {...props()} />);
    expect((screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }) as HTMLButtonElement).disabled).toBe(true);
    await qualify();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("consulta manual apresenta loading e exige confirmação antes de preencher", async () => {
    let complete!: (result: Response) => void;
    fetchMock.mockImplementation(() => new Promise(resolve => { complete = resolve; }));
    const data = props(); render(<ABCZGenealogyPanel {...data} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    expect(screen.getByRole("status").textContent).toContain("Consultando informações na ABCZ");
    await act(async () => complete(success()));
    expect(screen.getByText("ANIMAL DE TESTE & CIA")).toBeTruthy(); expect(screen.getByText(/BISAVO TESTE/)).toBeTruthy();
    expect(data.onApply).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirmar e preservar dados existentes" }));
    expect(data.onApply).toHaveBeenCalledWith(expect.objectContaining({ importToken: "signed.test" }), false);
  });
  it("múltiplos resultados exigem seleção", async () => {
    fetchMock.mockImplementation(async () => success(true));
    const data = props(); render(<ABCZGenealogyPanel {...data} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    expect(await screen.findByText("Selecione o registro correto")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Confirmar e preservar dados existentes" })).toBeNull();
    await user.click(screen.getAllByRole("radio")[1]);
    await user.click(screen.getByRole("button", { name: "Confirmar e preservar dados existentes" }));
    expect(data.onApply.mock.calls[0][0].genealogy.animal.name).toBe("ALTERNATIVA");
  });
  it("permite substituir conflitos só pela ação explícita", async () => {
    const data = { ...props(), fields: { fatherName: "PAI MANUAL" } };
    render(<ABCZGenealogyPanel {...data} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    const replace = await screen.findByRole("button", { name: "Confirmar substituição dos parentes apresentados" });
    await user.click(replace); expect(data.onApply.mock.calls[0][1]).toBe(true);
  });
  it("pesquisa Série Alfa + RGN sem consultar por nome", async () => {
    render(<ABCZGenealogyPanel {...props()} />); const user = userEvent.setup();
    await user.selectOptions(screen.getByLabelText("Modalidade ABCZ"), "sui");
    await user.type(screen.getByLabelText("Série Alfa"), "TEST"); await user.type(screen.getByLabelText("RGN"), "0001");
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    expect(JSON.parse(fetchMock.mock.calls[0][1]!.body as string).query).toEqual({ mode: "sui", serieAlfa: "TEST", rgn: "0001" });
  });
  it("sem resultado ou falha externa mantém cadastro utilizável", async () => {
    fetchMock.mockImplementationOnce(async () => new Response(JSON.stringify({ found: false, message: "Não encontramos uma genealogia correspondente na base consultada.", candidates: [] })));
    const data = props(); render(<ABCZGenealogyPanel {...data} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    await screen.findByText("Não encontramos uma genealogia correspondente na base consultada.");
    expect(data.onApply).not.toHaveBeenCalled();
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    await screen.findByText(/cadastro pode continuar normalmente/);
    expect((screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }) as HTMLButtonElement).disabled).toBe(false);
  });
  it("debounce evita consultas a cada tecla e não repete chave já consultada", async () => {
    vi.useFakeTimers();
    const data = { ...props(), isEditing: false };
    const view = render(<ABCZGenealogyPanel {...data} />);
    fireEvent.change(screen.getByLabelText("Sigla da raça ABCZ"), { target: { value: "NE" } });
    fireEvent.change(screen.getByLabelText("Grau de sangue ABCZ"), { target: { value: "PO" } });
    fireEvent.change(screen.getByLabelText("Sexo ABCZ"), { target: { value: "M" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(699); }); expect(fetchMock).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); }); expect(fetchMock).toHaveBeenCalledTimes(1);
    view.rerender(<ABCZGenealogyPanel {...data} rgd="C002" />);
    view.rerender(<ABCZGenealogyPanel {...data} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1000); }); expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("ignora resposta antiga mesmo se transporte ignorar AbortController", async () => {
    const pending: ((value: Response) => void)[] = [];
    fetchMock.mockImplementation(() => new Promise(resolve => { pending.push(resolve); }));
    const data = props(); const view = render(<ABCZGenealogyPanel {...data} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    view.rerender(<ABCZGenealogyPanel {...data} rgd="C002" />);
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    const latest = candidate(); latest.genealogy.animal.name = "RESULTADO ATUAL";
    await act(async () => pending[1](new Response(JSON.stringify({ candidates: [latest] }))));
    await act(async () => pending[0](success()));
    expect(screen.getByText("RESULTADO ATUAL")).toBeTruthy(); expect(screen.queryByText("ANIMAL DE TESTE & CIA")).toBeNull();
  });
  it("cancelamento ao desmontar não aplica resultados", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const view = render(<ABCZGenealogyPanel {...props()} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" })); view.unmount();
    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
  it("voltar à chave de uma consulta cancelada não deixa loading preso", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const data = props(); const view = render(<ABCZGenealogyPanel {...data} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    view.rerender(<ABCZGenealogyPanel {...data} rgd="C002" />);
    view.rerender(<ABCZGenealogyPanel {...data} />);
    expect((screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }) as HTMLButtonElement).disabled).toBe(false);
  });
  it("mostra configuração indisponível e permite nova tentativa", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "Configure ABCZ_SOFTWARE_ID no servidor." }), { status: 503 }));
    render(<ABCZGenealogyPanel {...props()} />); const user = await qualify();
    await user.click(screen.getByRole("button", { name: "Atualizar genealogia ABCZ" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("ABCZ_SOFTWARE_ID"));
  });
});
