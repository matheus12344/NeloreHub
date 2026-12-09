import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { launch } from "@/lib/content";

export const alt = `NeloreHub — Acervo Genético do Nelore | Pré-Lançamento Oficial: ${launch.spots} vagas de Sócio-Fundador`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const [logoBuf, bullBuf, chancelaBuf] = await Promise.all([
    readFile(join(process.cwd(), "public/brand/logo-horizontal.png")),
    readFile(join(process.cwd(), "public/images/nelore-og.jpg")),
    readFile(join(process.cwd(), "public/brand/chancela.png")),
  ]);

  const logoBase64 = `data:image/png;base64,${logoBuf.toString("base64")}`;
  const bullBase64 = `data:image/jpeg;base64,${bullBuf.toString("base64")}`;
  const chancelaBase64 = `data:image/png;base64,${chancelaBuf.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: "#0d1723",
          color: "#faf9f5",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          overflow: "hidden",
        }}
      >
        {/* Right side: bull image */}
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            width: 560,
            height: 630,
            display: "flex",
          }}
        >
          <img
            src={bullBase64}
            width={560}
            height={630}
            style={{
              objectFit: "cover",
              filter: "contrast(1.08) brightness(0.92)",
            }}
            alt="Nelore PO"
          />
          {/* Gradient blend from navy over the image */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(90deg, #0d1723 0%, rgba(13, 23, 35, 0.75) 25%, rgba(13, 23, 35, 0.1) 75%, rgba(13, 23, 35, 0.5) 100%)",
            }}
          />
          {/* Top/bottom vignette */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(13, 23, 35, 0.6) 0%, transparent 35%, transparent 65%, rgba(13, 23, 35, 0.8) 100%)",
            }}
          />
          {/* Chancela watermark bottom right */}
          <div
            style={{
              position: "absolute",
              bottom: 24,
              right: 28,
              display: "flex",
              opacity: 0.85,
            }}
          >
            <img src={chancelaBase64} width={110} height={110} alt="Chancela Oficial" />
          </div>
        </div>

        {/* Left side: copy & branding */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 720,
            height: "100%",
            padding: "56px 64px",
          }}
        >
          {/* Top bar */}
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <img
              src={logoBase64}
              width={220}
              height={84}
              style={{ objectFit: "contain" }}
              alt="NeloreHub"
            />
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "6px 14px",
                borderRadius: 20,
                border: "1px solid rgba(212, 186, 128, 0.4)",
                backgroundColor: "rgba(29, 46, 66, 0.7)",
                color: "#d4ba80",
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: 1.2,
                textTransform: "uppercase",
              }}
            >
              Pré-Lançamento · 20.11.2026
            </div>
          </div>

          {/* Central Title */}
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 24 }}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: 54,
                lineHeight: 1.08,
                fontWeight: 800,
                letterSpacing: -2,
                color: "#ffffff",
              }}
            >
              <span>A tradição da raça.</span>
              <span style={{ color: "#d4ba80" }}>O acervo genético digital.</span>
            </div>
            <p
              style={{
                fontSize: 20,
                lineHeight: 1.45,
                color: "#c2cbd8",
                maxWidth: 580,
                marginTop: 8,
              }}
            >
              Genealogia conectada em 4 gerações, biometria e o histórico dos grandes exemplares Nelore PO.
            </p>
          </div>

          {/* Bottom badge */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: 24,
              borderTop: "1px solid rgba(212, 186, 128, 0.25)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: "#d4ba80",
                }}
              />
              <span
                style={{
                  color: "#d4ba80",
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: 0.5,
                }}
              >
                1º Lote: {launch.spots} Vagas de Sócio-Fundador
              </span>
            </div>
            <span
              style={{
                color: "#ffffff",
                fontSize: 17,
                fontWeight: 500,
              }}
            >
              Acesso VIP Antecipado
            </span>
          </div>
        </div>
      </div>
    ),
    size
  );
}
