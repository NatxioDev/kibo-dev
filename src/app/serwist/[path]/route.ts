import { createSerwistRoute } from "@serwist/turbopack";

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: "src/app/sw.ts",
    useNativeEsbuild: true,
    // Las pantallas de arranque de iOS pesan ~1 MB y solo las pide Safari al instalar.
    globIgnores: ["**/node_modules/**/*", "public/pwa/**/*"],
  });
