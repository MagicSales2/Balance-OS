import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Cliente singleton de Supabase para BALANCE OS.
 *
 * Seguridad:
 * - Solo utiliza variables públicas autorizadas por Vite:
 *   VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY (o clave pública publishable).
 * - NUNCA se utiliza ni expone SUPABASE_SERVICE_ROLE_KEY en el frontend.
 * - Combina `define` de Vite (__SUPABASE_URL__ / __SUPABASE_ANON_KEY__) con
 *   `import.meta.env.VITE_*` para asegurar disponibilidad tanto en dev como en producción.
 */

// Valores públicos inyectados dinámicamente por vite.config.ts en dev y build
// desde las variables de entorno del servidor (nunca hardcodeados en código fuente).
const VITE_INJECTED_SUPABASE_URL = '';
const VITE_INJECTED_SUPABASE_ANON_KEY = '';

let cachedClient: SupabaseClient | null = null;

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.replace(/[\r\n\t]/g, '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function normalizeSupabaseUrl(raw: string): string {
  const cleaned = cleanEnvValue(raw).replace(/\s+/g, '');
  if (!cleaned) return '';

  // Si alguien pegó la URL del panel (https://supabase.com/dashboard/project/<ref>), convertirla a la URL real de API
  const dashboardMatch = cleaned.match(
    /^https?:\/\/(?:app\.)?supabase\.com\/dashboard\/project\/([a-z0-9]+)/i
  );
  if (dashboardMatch) {
    return `https://${dashboardMatch[1]}.supabase.co`;
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.hostname === 'localhost') {
      return parsed.origin;
    }
  } catch {
    // URL inválida
  }
  return cleaned;
}

function readSupabaseEnv(): { url: string; anonKey: string } {
  let rawUrl = cleanEnvValue(VITE_INJECTED_SUPABASE_URL);
  let rawKey = cleanEnvValue(VITE_INJECTED_SUPABASE_ANON_KEY);

  // Respaldo 1: configuración pública inyectada en index.html por Vite
  if ((!rawUrl || !rawKey) && typeof window !== 'undefined') {
    const winCfg = window.__BALANCE_SUPABASE_CONFIG__;
    if (!rawUrl && winCfg?.url) {
      rawUrl = cleanEnvValue(winCfg.url);
    }
    if (!rawKey && winCfg?.anonKey) {
      rawKey = cleanEnvValue(winCfg.anonKey);
    }
  }

  // Respaldo 2: defines de compilación de Vite
  try {
    if (!rawUrl && typeof __SUPABASE_URL__ !== 'undefined' && __SUPABASE_URL__) {
      rawUrl = cleanEnvValue(__SUPABASE_URL__);
    }
    if (!rawKey && typeof __SUPABASE_ANON_KEY__ !== 'undefined' && __SUPABASE_ANON_KEY__) {
      rawKey = cleanEnvValue(__SUPABASE_ANON_KEY__);
    }
  } catch {
    // Entorno CLI / Node fuera de Vite
  }

  // Respaldo 3: import.meta.env estándar de Vite
  try {
    if (!rawUrl) {
      rawUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);
    }
    if (!rawKey) {
      rawKey = cleanEnvValue(
        import.meta.env.VITE_SUPABASE_ANON_KEY ||
          import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
          import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
          ''
      );
    }
  } catch {
    // Entorno CLI / Node fuera de Vite
  }

  // Guardia de seguridad: nunca aceptar claves privadas sb_secret_ en el navegador
  const cleanKey = rawKey.replace(/\s+/g, '');
  if (cleanKey.startsWith('sb_secret_')) {
    return {
      url: normalizeSupabaseUrl(rawUrl),
      anonKey: '',
    };
  }

  return {
    url: normalizeSupabaseUrl(rawUrl),
    anonKey: cleanKey,
  };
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
