import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const DEFAULT_DEV_PROXY_TARGET = "http://localhost:5259";

// AI requests can take up to 90 seconds (multiple LLM calls in sequence).
// The Vite dev proxy must wait at least that long before closing the socket,
// otherwise Node's http-proxy drops the connection and the browser sees ECONNRESET.
const AI_PROXY_TIMEOUT_MS = 120_000; // 2 minutes — safely above the 90 s frontend timeout

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const proxyTarget = (
    env.VITE_DEV_PROXY_TARGET ||
    env.VITE_API_BASE_URL ||
    DEFAULT_DEV_PROXY_TARGET
  ).replace(/\/+$/, "");

  return {
    plugins: [react()],
    server: {
      proxy: {
        "/api": {
          target: proxyTarget,
          changeOrigin: true,
          secure: false,
          // FIX: Increase socket + proxy timeout so long-running AI requests
          // (router call + main LLM call, up to ~60 s) are not aborted by the
          // dev proxy before the backend finishes. Without this the browser
          // receives ECONNRESET and the AI spinner never resolves.
          timeout: AI_PROXY_TIMEOUT_MS,
          proxyTimeout: AI_PROXY_TIMEOUT_MS,
          configure: (proxy) => {
            proxy.on("error", (err, _req, res) => {
              console.error("[vite-proxy] /api error:", err.message);
              if (res && !res.headersSent) {
                res.writeHead(502, { "Content-Type": "application/json" });
                res.end(
                  JSON.stringify({
                    error: "Proxy error — backend unavailable or timed out.",
                    detail: err.message,
                  }),
                );
              }
            });
          },
        },
      },
    },
  };
});
