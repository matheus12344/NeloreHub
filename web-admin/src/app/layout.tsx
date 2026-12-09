import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import "./globals.css";
import { Sidebar } from "@/components/Sidebar";
import { Header } from "@/components/Header";
import { getOptionalAuthContext } from "@/lib/auth/server-auth";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "NeloreHub Admin",
  description: "Plataforma administrativa do NeloreHub",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headerList = await headers();
  const pathname = headerList.get("x-pathname") || "";
  const isLoginRoute = pathname.startsWith("/login");

  if (isLoginRoute) {
    return (
      <html lang="pt-BR">
        <body className={`${inter.variable} font-sans antialiased bg-[#07132D] text-[#F8F9FA]`}>
          {children}
        </body>
      </html>
    );
  }

  const authCtx = await getOptionalAuthContext();
  if (!authCtx) {
    redirect("/login");
  }
  if (!authCtx.isAdmin) {
    redirect("/login?error=forbidden");
  }

  return (
    <html lang="pt-BR">
      <body className={`${inter.variable} font-sans antialiased bg-[#0B1B3D] text-[#F8F9FA]`}>
        <div className="flex h-screen overflow-hidden">
          <Sidebar />

          <div className="flex-1 flex flex-col overflow-hidden">
            <Header adminEmail={authCtx.email} />
            <main className="flex-1 overflow-x-hidden overflow-y-auto bg-[#07132D] p-6">
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  );
}
