import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { launch, faqs } from "@/lib/content";

const inter = localFont({
  src: [{ path: "../../public/fonts/inter-variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
});
const mono = localFont({
  src: "../../public/fonts/space-mono.ttf",
  variable: "--font-space",
  weight: "400",
  display: "swap",
});

const pageTitle = "NeloreHub — O Acervo Genético do Nelore | Pré-Lançamento Oficial";
const pageDescription = `O acervo genético do Nelore PO na palma da sua mão. Genealogias em 4 gerações, biometria e ficha técnica. Garanta uma das ${launch.spots} vagas de Sócio-Fundador no pré-lançamento oficial de 20/11/2026.`;

export const metadata: Metadata = {
  metadataBase: new URL(launch.site),
  title: {
    default: pageTitle,
    template: "%s | NeloreHub",
  },
  description: pageDescription,
  applicationName: "NeloreHub",
  authors: [{ name: "NeloreHub", url: launch.site }],
  creator: "NeloreHub",
  publisher: "NeloreHub",
  category: "Agropecuária",
  classification: "Pecuária, Genética Bovina e Acervo da Raça Nelore",
  keywords: [
    "Nelore",
    "Nelore PO",
    "NeloreHub",
    "genealogia Nelore",
    "genética bovina",
    "acervo genético",
    "biometria bovina",
    "criatórios Nelore",
    "sócio-fundador",
    "pré-lançamento NeloreHub",
    "pecuária de corte",
    "linhagens Nelore",
    "Karvadi",
    "Golias",
    "Lemgruber",
    "Taj Mahal",
    "reprodutores Nelore",
    "matrizes Nelore",
  ],
  alternates: {
    canonical: launch.site,
    languages: {
      "pt-BR": launch.site,
    },
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: launch.site,
    title: pageTitle,
    description: pageDescription,
    siteName: "NeloreHub",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: `NeloreHub — Pré-Lançamento Oficial em 20 de novembro de 2026. ${launch.spots} vagas no 1º lote de sócios-fundadores.`,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: ["/opengraph-image"],
    creator: "@nelorehub",
    site: "@nelorehub",
  },
  icons: {
    icon: [
      { url: "/brand/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: { url: "/brand/icon-180.png", sizes: "180x180", type: "image/png" },
  },
  manifest: "/manifest.webmanifest",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1D2E42" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1723" },
  ],
  colorScheme: "dark light",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${launch.site}/#organization`,
      name: "NeloreHub",
      url: launch.site,
      logo: {
        "@type": "ImageObject",
        url: `${launch.site}/brand/logo-principal.png`,
        caption: "NeloreHub — O Acervo Genético do Nelore",
      },
      description: "Plataforma e acervo genético digital da raça Nelore PO no Brasil.",
    },
    {
      "@type": "WebSite",
      "@id": `${launch.site}/#website`,
      url: launch.site,
      name: "NeloreHub",
      description: "O acervo genético da raça Nelore, na palma da sua mão.",
      publisher: {
        "@id": `${launch.site}/#organization`,
      },
      inLanguage: "pt-BR",
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${launch.site}/#application`,
      name: "NeloreHub",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web, iOS, Android",
      description: "Plataforma de consulta a genealogias de 4 gerações, biometria zootécnica e acervo oficial protegido da raça Nelore.",
      offers: [
        {
          "@type": "Offer",
          name: "Plano Sócio-Fundador Mensal",
          price: "29.90",
          priceCurrency: "BRL",
          availability: "https://schema.org/LimitedAvailability",
          validFrom: "2026-11-20",
          url: launch.checkout,
          category: "Assinatura Mensal",
        },
        {
          "@type": "Offer",
          name: "Plano Sócio-Fundador Anual",
          price: "299.00",
          priceCurrency: "BRL",
          availability: "https://schema.org/LimitedAvailability",
          validFrom: "2026-11-20",
          url: launch.annual.checkout,
          category: "Assinatura Anual",
        },
      ],
    },
    {
      "@type": "Event",
      "@id": `${launch.site}/#prelaunch-event`,
      name: "Pré-Lançamento Oficial NeloreHub",
      description: `Abertura oficial de ${launch.spots} vagas exclusivas de sócio-fundador para acesso antecipado ao acervo genético NeloreHub.`,
      startDate: launch.date,
      eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
      eventStatus: "https://schema.org/EventScheduled",
      location: {
        "@type": "VirtualLocation",
        url: launch.site,
      },
      organizer: {
        "@id": `${launch.site}/#organization`,
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${launch.site}/#faq`,
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${mono.variable}`}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
