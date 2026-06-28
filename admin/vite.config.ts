import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import type { IncomingMessage } from 'node:http';

const SENSITIVE_QUERY_PARAM = /(password|token|code)/i;

interface ProxyLogEntry {
  method: string;
  url: string;
  startedAt: number;
}

const proxyRequests = new WeakMap<IncomingMessage, ProxyLogEntry>();

function maskProxyUrl(value = ''): string {
  try {
    const url = new URL(value, 'http://leogid-admin.local');

    url.searchParams.forEach((_, key) => {
      if (SENSITIVE_QUERY_PARAM.test(key)) {
        url.searchParams.set(key, '***');
      }
    });

    return `${url.pathname}${url.search}`;
  } catch {
    return value;
  }
}

function rememberProxyRequest(req: IncomingMessage): ProxyLogEntry {
  const entry = {
    method: req.method || 'GET',
    url: maskProxyUrl(req.url),
    startedAt: Date.now(),
  };

  proxyRequests.set(req, entry);
  console.log(`[LEOGID API] -> ${entry.method} ${entry.url}`);

  return entry;
}

function getProxyRequest(req: IncomingMessage): ProxyLogEntry {
  return proxyRequests.get(req) || rememberProxyRequest(req);
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendUrl = env.VITE_BACKEND_URL || 'http://127.0.0.1:9000';

  return {
    base: mode === 'production' ? '/admin/' : '/',
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 5174,
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
          configure: (proxy) => {
            console.log(`[LEOGID API] proxy logging enabled: /api -> ${backendUrl}`);

            proxy.on('proxyReq', (_proxyReq, req) => {
              rememberProxyRequest(req);
            });

            proxy.on('proxyRes', (proxyRes, req) => {
              const entry = getProxyRequest(req);
              const durationMs = Date.now() - entry.startedAt;

              console.log(
                `[LEOGID API] <- ${entry.method} ${entry.url} ${proxyRes.statusCode} ${durationMs}ms`,
              );
            });

            proxy.on('error', (error, req) => {
              const entry = getProxyRequest(req);
              const durationMs = Date.now() - entry.startedAt;

              console.error(
                `[LEOGID API] <- ${entry.method} ${entry.url} proxy error ${durationMs}ms`,
                error,
              );
            });
          },
        },
      },
    },
  };
});
