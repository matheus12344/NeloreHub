import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "NeloreHub — Acervo Genético do Nelore",
    short_name: "NeloreHub",
    description: "O acervo genético da raça Nelore PO, na palma da sua mão. Genealogia em 4 gerações, biometria e o histórico dos grandes exemplares.",
    start_url: "/",
    display: "standalone",
    background_color: "#142131",
    theme_color: "#1D2E42",
    icons: [
      {
        src: "/brand/icon-32.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        src: "/brand/icon-48.png",
        sizes: "48x48",
        type: "image/png",
      },
      {
        src: "/brand/icon-180.png",
        sizes: "180x180",
        type: "image/png",
      },
      {
        src: "/brand/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}

