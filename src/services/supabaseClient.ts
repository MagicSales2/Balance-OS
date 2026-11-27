import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Cliente singleton de Supabase para BALANCE OS.
 *
 * Seguridad:
 * - Solo utiliza variables públicas autorizadas por Vite:
 *   VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (o clave pública publishable).
 * - NUNCA se utiliza ni expone SUPABASE_SERVICE_ROLE_KEY en el frontend.
 * - Acceso literal a `import.meta.env.VITE_*` para que Vite inyecte correctamente
 *   las variables tanto en desarrollo como en compilación de producción.
 */

let cachedClient: SupabaseClient | null = null;

function readSupabaseEnv(): { url: string; anonKey: string } {
  const url = String(import.meta.env?.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = String(
    import.meta.env?.VITE_SUPABASE_ANON_KEY ??
      import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ??
      import.meta.env?.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ??
      ''
  ).trim();
  return { url, anonKey };
}

export function getSupabaseConfigInfo(): {
  configured: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  urlOrigin: string | null;
} {
  const { url, anonKey } = readSupabaseEnv();

  let validUrl = false;
  let urlOrigin: string | null = null;
  if (url) {
    try {
      const parsed = new URL(url);
      validUrl = parsed.protocol === 'https:' || parsed.hostname === 'localhost';
      urlOrigin = validUrl ? parsed.origin : null;
    } catch {
      validUrl = false;
    }
  }

  const hasAnonKey = anonKey.length > 20;
  return {
    configured: validUrl && hasAnonKey,
    hasUrl: validUrl,
    hasAnonKey,
    urlOrigin,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfigInfo().configured;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) return cachedClient;
  const info = getSupabaseConfigInfo();
  if (!info.configured) return null;

  const { url, anonKey } = readSupabaseEnv();

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'balance_os_supabase_auth',
    },
  });

  return cachedClient;
}
