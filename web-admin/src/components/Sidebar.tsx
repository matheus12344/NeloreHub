"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Image as ImageIcon, Users, MessageSquare, LogOut, Loader2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    async function checkPendingFeedbacks() {
      try {
        const res = await fetch("/api/feedback?countOnly=true");
        if (res.ok) {
          const data = await res.json();
          if (isMounted && typeof data.pendingCount === "number") {
            setPendingCount(data.pendingCount);
          }
        }
      } catch {
        // Silently keep last count
      }
    }

    checkPendingFeedbacks();
    const interval = setInterval(checkPendingFeedbacks, 45000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [pathname]);

  const getLinkClass = (path: string) => {
    const isActive = path === "/" ? pathname === "/" : pathname.startsWith(path);
    return isActive
      ? "flex items-center px-3 py-2.5 rounded-lg bg-[#162B5B]/50 text-[#D4AF37] font-medium transition-colors hover:bg-[#162B5B]"
      : "flex items-center px-3 py-2.5 rounded-lg text-gray-300 font-medium transition-colors hover:bg-[#162B5B] hover:text-white mt-1";
  };

  const getIconClass = (path: string) => {
    const isActive = path === "/" ? pathname === "/" : pathname.startsWith(path);
    return isActive ? "w-5 h-5 mr-3" : "w-5 h-5 mr-3 text-gray-400";
  };

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.replace("/login");
      router.refresh();
      setIsSigningOut(false);
    }
  };

  return (
    <aside className="w-64 bg-[#0B1B3D] border-r border-[#162B5B] flex flex-col h-full transition-all duration-300">
      <div className="h-16 flex items-center px-6 border-b border-[#162B5B]">
        <div className="text-[#D4AF37] font-bold text-xl tracking-wider">
          NELORE<span className="text-white">HUB</span>{" "}
          <span className="text-xs font-light text-[#D4AF37]/70 ml-1">ADMIN</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-4">
        <ul className="space-y-1 px-3">
          <li>
            <Link href="/" className={getLinkClass("/")}>
              <LayoutDashboard className={getIconClass("/")} />
              Dashboard
            </Link>
          </li>
          <li>
            <Link href="/animais" className={getLinkClass("/animais")}>
              <ImageIcon className={getIconClass("/animais")} />
              Animais e Lotes
            </Link>
          </li>
          <li>
            <Link href="/assinantes" className={getLinkClass("/assinantes")}>
              <Users className={getIconClass("/assinantes")} />
              Assinantes
            </Link>
          </li>
          <li>
            <Link href="/feedbacks" className={getLinkClass("/feedbacks")}>
              <MessageSquare className={getIconClass("/feedbacks")} />
              <span className="flex-1">Feedbacks & Bugs</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  {pendingCount}
                </span>
              )}
            </Link>
          </li>
        </ul>
      </nav>

      <div className="p-4 border-t border-[#162B5B]">
        <ul className="space-y-1">
          <li>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className="w-full flex items-center px-3 py-2.5 rounded-lg text-red-400 font-medium transition-colors hover:bg-red-500/10 hover:text-red-300 disabled:opacity-60 cursor-pointer"
            >
              {isSigningOut ? (
                <Loader2 className="w-5 h-5 mr-3 animate-spin" />
              ) : (
                <LogOut className="w-5 h-5 mr-3" />
              )}
              {isSigningOut ? "Encerrando..." : "Sair"}
            </button>
          </li>
        </ul>
      </div>
    </aside>
  );
}
