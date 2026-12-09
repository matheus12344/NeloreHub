"use client";

import { useEffect, useRef, useState } from "react";

export function UserDeleteDialog({ user, onClose, onDeleted }: {
  user: { id: string; name: string; email: string };
  onClose: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement as HTMLElement | null;
    element?.showModal();
    cancel.current?.focus();
    return () => {
      element?.close();
      trigger?.focus();
    };
  }, []);

  async function remove() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/users/${encodeURIComponent(user.id)}`, { method: "DELETE" });
      if (response.status === 204 || response.status === 404) {
        onDeleted();
        return;
      }
      const failure = await response.json().catch(() => null);
      setError(failure?.error || "Não foi possível excluir o usuário. Tente novamente.");
    } catch {
      setError("Não foi possível confirmar a exclusão. Verifique a conexão e tente novamente.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="delete-user-title" aria-describedby="delete-user-description"
      onCancel={event => { event.preventDefault(); if (!busy.current) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-[#233D70] bg-[#0B1B3D] p-6 text-white backdrop:bg-black/65">
      <h2 id="delete-user-title" className="text-lg font-semibold">Excluir usuário?</h2>
      <p className="mt-2 wrap-anywhere text-sm text-gray-300"><strong className="text-white">{user.name}</strong> · {user.email}</p>
      <p id="delete-user-description" className="mt-3 text-sm text-gray-300">
        A conta e o acesso ao aplicativo serão removidos. Esta ação é permanente.
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button ref={cancel} type="button" disabled={pending} onClick={onClose} className="rounded-lg border border-[#233D70] px-4 py-2 text-sm hover:bg-[#162B5B] disabled:opacity-50">Cancelar</button>
        <button type="button" disabled={pending} onClick={() => void remove()} className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold hover:bg-red-600 disabled:opacity-50">
          {pending ? "Excluindo…" : "Excluir usuário"}
        </button>
      </div>
    </dialog>
  );
}
