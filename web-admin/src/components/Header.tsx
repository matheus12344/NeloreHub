import Link from "next/link";
import { Bell, Search } from "lucide-react";

interface HeaderProps {
  adminEmail?: string;
}

export function Header({ adminEmail }: HeaderProps) {
  const initials = adminEmail
    ? adminEmail.slice(0, 2).toUpperCase()
    : "AH";

  return (
    <header className="h-16 bg-[#0B1B3D] border-b border-[#162B5B] flex items-center justify-between px-6 z-10">
      <form action="/busca" method="get" role="search" aria-label="Busca no painel" className="min-w-0 flex-1 max-w-xl">
        <div className="relative">
          <button type="submit" aria-label="Buscar" className="absolute inset-y-0 left-0 flex items-center rounded-l-lg px-3 text-gray-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#D4AF37]">
            <Search className="w-4 h-4" aria-hidden="true" />
          </button>
          <input
            type="search"
            name="q"
            aria-label="Buscar animais, leilões ou usuários"
            placeholder="Buscar animais, leilões ou usuários…"
            required
            minLength={2}
            maxLength={120}
            className="w-full bg-[#07132D] border border-[#162B5B] text-gray-200 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37]"
          />
        </div>
      </form>

      <div className="flex items-center space-x-4 ml-4">
        <Link
          href="/feedbacks"
          aria-label="Feedbacks e Notificações"
          className="p-2 rounded-full hover:bg-[#162B5B] text-gray-300 hover:text-white transition-colors relative"
          title="Ver Feedbacks e Bugs Reportados"
        >
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-amber-400 rounded-full border border-[#0B1B3D] animate-pulse" />
        </Link>

        <div className="h-8 w-px bg-[#162B5B] mx-2" />

        <div className="flex items-center gap-3">
          <div className="flex flex-col items-end">
            <span className="text-sm font-medium text-white truncate max-w-[200px]">
              {adminEmail || "Admin Hub"}
            </span>
            <span className="text-xs text-[#D4AF37]">Sessão Verificada</span>
          </div>
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#F4C430] flex items-center justify-center text-[#0B1B3D] font-bold shadow-lg">
            {initials}
          </div>
        </div>
      </div>
    </header>
  );
}
