import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kibo",
    short_name: "Kibo",
    description: "Gestor personal de gastos",
    start_url: "/?source=pwa",
    scope: "/",
    lang: "es",
    dir: "ltr",
    display: "standalone",
    orientation: "portrait",
    background_color: "#14120d",
    theme_color: "#14120d",
    categories: ["finance"],
    icons: [
      {
        src: "/brand/app-icon-192-v3.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/app-icon-512-v3.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand/app-icon-maskable-512-v3.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // Atajos al mantener presionado el ícono (Android y escritorio; iOS no los muestra).
    shortcuts: [
      {
        name: "Registrar un gasto",
        short_name: "Registrar",
        url: "/transactions/new",
      },
      {
        name: "Movimientos",
        short_name: "Movimientos",
        url: "/transactions",
      },
      {
        name: "Amigos y gastos compartidos",
        short_name: "Amigos",
        url: "/friends",
      },
    ],
  };
}
