import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv, Plugin} from 'vite';

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isUnsafePrivateKey(key: string): boolean {
  const k = key.trim();
  if (!k) return false;
  if (k.startsWith('sb_secret_')) return true;
  // Detect Supabase JWT with service_role claim
  const parts = k.split('.');
  if (parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
      if (payload?.role === 'service_role') return true;
    } catch {
      // Not a JWT (e.g. sb_publishable_...)
    }
  }
  return false;
}

function resolvePublicSupabaseConfig(mode: string): {url: string; anonKey: string} {
  const env = loadEnv(mode, '.', '');
  const rawUrl = stripQuotes(
    env.VITE_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL ||
      env.SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      ''
  );
  const rawKey = stripQuotes(
    env.VITE_SUPABASE_ANON_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY ||
      env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
      env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      process.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
      env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      ''
  );

  // Security guard: NEVER expose a private/service_role key to the browser bundle.
  const safeKey = isUnsafePrivateKey(rawKey) ? '' : rawKey;
  return {url: rawUrl, anonKey: safeKey};
}

function balanceSupabaseConfigPlugin(url: string, anonKey: string): Plugin {
  return {
    name: 'balance-supabase-public-config',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((_req, res, next) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        next();
      });
    },
    transformIndexHtml() {
      const serialized = JSON.stringify({url, anonKey}).replace(/</g, '\\u003c');
      return [
        {
          tag: 'script',
          injectTo: 'head-prepend',
          children: `window.__BALANCE_SUPABASE_CONFIG__ = ${serialized};`,
        },
      ];
    },
    transform(code, id) {
      const normalizedId = id.split('?')[0].replace(/\\/g, '/');
      if (!normalizedId.endsWith('/src/services/supabaseClient.ts')) {
        return null;
      }
      const nextCode = code
        .replace(
          /const VITE_INJECTED_SUPABASE_URL\s*=\s*['"][^'"]*['"];/,
          `const VITE_INJECTED_SUPABASE_URL = ${JSON.stringify(url)};`
        )
        .replace(
          /const VITE_INJECTED_SUPABASE_ANON_KEY\s*=\s*['"][^'"]*['"];/,
          `const VITE_INJECTED_SUPABASE_ANON_KEY = ${JSON.stringify(anonKey)};`
        );
      return {code: nextCode, map: null};
    },
  };
}

export default defineConfig(({mode}) => {
  const {url: supabaseUrl, anonKey: supabaseAnonKey} = resolvePublicSupabaseConfig(mode);

  return {
    base: process.env.VITE_BASE_PATH || '/',
    define: {
      __SUPABASE_URL__: JSON.stringify(supabaseUrl),
      __SUPABASE_ANON_KEY__: JSON.stringify(supabaseAnonKey),
    },
    plugins: [
      balanceSupabaseConfigPlugin(supabaseUrl, supabaseAnonKey),
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        Pragma: 'no-cache',
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
