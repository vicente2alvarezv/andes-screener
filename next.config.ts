import type { NextConfig } from "next";
import { INVERSIONES } from "./src/config/mercados";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Mis inversiones se mudó a Cumbre (D41): los enlaces viejos siguen funcionando, con `?guia` incluido.
  async redirects() {
    return [{ source: "/mis-inversiones", destination: INVERSIONES.ruta, permanent: false }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
