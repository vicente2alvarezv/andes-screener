import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    // La lógica pura corre en Node; los tests que tocan el DOM piden jsdom con un comentario.
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
  },
});
