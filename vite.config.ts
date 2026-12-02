import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Writes the `_headers` file read by Cloudflare Pages (and by scripts/serve.mjs).
 * The only origin the browser may talk to besides this site is the configured
 * Supabase project, so the policy is generated from the build's environment.
 */
function securityHeaders(mode: string): Plugin {
  let outDir = 'dist';
  return {
    name: 'samewave-security-headers',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const env = loadEnv(mode, process.cwd(), 'VITE_');
      let api = '';
      try {
        if (mode !== 'demo' && env.VITE_SUPABASE_URL) api = new URL(env.VITE_SUPABASE_URL).origin;
      } catch {
        api = '';
      }
      const csp = [
        "default-src 'none'",
        // WebAssembly is needed by the on-device screenshot reader.
        "script-src 'self' 'wasm-unsafe-eval'",
        "worker-src 'self'",
        "style-src 'self'",
        // A few computed widths and positions are set as style attributes.
        "style-src-attr 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        `connect-src 'self'${api ? ` ${api}` : ''}`,
        "manifest-src 'self'",
        "base-uri 'self'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "object-src 'none'",
      ].join('; ');
      const lines = [
        '/*',
        `  Content-Security-Policy: ${csp}`,
        '  X-Content-Type-Options: nosniff',
        '  X-Frame-Options: DENY',
        '  Referrer-Policy: strict-origin-when-cross-origin',
        '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
        '  Cross-Origin-Opener-Policy: same-origin',
        '  Strict-Transport-Security: max-age=31536000; includeSubDomains',
        '',
        '/assets/*',
        '  Cache-Control: public, max-age=31536000, immutable',
        '',
        '/ocr/*',
        '  Cache-Control: public, max-age=604800',
        '',
        '/index.html',
        '  Cache-Control: no-cache',
        '',
      ];
      writeFileSync(join(outDir, '_headers'), lines.join('\n'));
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), securityHeaders(mode)],
  server: { port: 5273, strictPort: true, host: '127.0.0.1' },
  preview: { port: 4273, strictPort: true, host: '127.0.0.1' },
  build: { sourcemap: false, target: 'es2022' },
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          environment: 'node',
          testTimeout: 60_000,
          hookTimeout: 120_000,
          fileParallelism: false,
        },
      },
    ],
  },
}));
