import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { SupabaseAuthUser } from '../../types/balance';
import { getSupabaseClient, getSupabaseConfigInfo, isSupabaseConfigured } from '../supabaseClient';

/**
 * Servicio de autenticación con Supabase Auth (correo y contraseña).
 *
 * Independiente al 100% de Google Workspace OAuth (src/services/googleWorkspaceAuth.ts),
 * que permanece exclusivo para la sincronización opcional con Google Sheets.
 */

export interface AuthActionResult {
  ok: boolean;
  user: SupabaseAuthUser | null;
  needsEmailConfirmation?: boolean;
  message?: string;
  error?: string;
}

export function toSupabaseAuthUser(user: User | null | undefined): SupabaseAuthUser | null {
  if (!user) return null;
  const metaName =
    typeof user.user_metadata?.name === 'string'
      ? user.user_metadata.name.trim()
      : undefined;
  return {
    id: user.id,
    email: user.email ?? '',
    name: metaName || undefined,
  };
}

export function translateSupabaseAuthError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Tu cuenta aún requiere confirmar el correo electrónico. Revisa tu bandeja de entrada.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Ya existe una cuenta registrada con este correo. Intenta iniciar sesión.';
  }
  if (msg.includes('password should be at least') || msg.includes('weak password')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (msg.includes('unable to validate email address') || msg.includes('invalid email')) {
    return 'Ingresa un correo electrónico válido.';
  }
  if (msg.includes('rate limit') || msg.includes('too many requests')) {
    return 'Demasiados intentos recientes. Espera un momento antes de volver a intentarlo.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    const host = getSupabaseConfigInfo().urlOrigin?.replace(/^https?:\/\//, '');
    return host
      ? `No fue posible conectar con Supabase (${host}). Verifica que VITE_SUPABASE_URL esté bien escrita en GitHub Secrets y que tu navegador no bloquee la conexión.`
      : 'No fue posible conectar con Supabase. Verifica tu conexión a internet.';
  }
  return rawMessage || 'Ocurrió un error inesperado al autenticar con Supabase.';
}

export async function getSupabaseSession(): Promise<{
  session: Session | null;
  user: SupabaseAuthUser | null;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { session: null, user: null };
  }
  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      return { session: null, user: null };
    }
    return {
      session: data.session,
      user: toSupabaseAuthUser(data.session?.user),
    };
  } catch {
    return { session: null, user: null };
  }
}

export function subscribeSupabaseAuth(
  onChange: (user: SupabaseAuthUser | null, event: AuthChangeEvent | 'INITIAL') => void
): () => void {
  const client = getSupabaseClient();
  if (!client) {
    onChange(null, 'INITIAL');
    return () => {};
  }

  let active = true;
  void client.auth.getSession().then(({ data }) => {
    if (!active) return;
    onChange(toSupabaseAuthUser(data.session?.user), 'INITIAL');
  });

  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (!active) return;
    onChange(toSupabaseAuthUser(session?.user), event);
  });

  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      user: null,
      error: 'Supabase aún no está configurado en las variables de entorno.',
    };
  }
  const client = getSupabaseClient()!;
  const cleanEmail = email.trim().toLowerCase();

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) {
      return {
        ok: false,
        user: null,
        error: translateSupabaseAuthError(error.message),
      };
    }
    return {
      ok: true,
      user: toSupabaseAuthUser(data.user),
      message: 'Sesión iniciada correctamente.',
    };
  } catch (err) {
    return {
      ok: false,
      user: null,
      error: translateSupabaseAuthError(err instanceof Error ? err.message : ''),
    };
  }
}

export async function signUpWithEmail(
  email: string,
  password: string,
  name?: string
): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      user: null,
      error: 'Supabase aún no está configurado en las variables de entorno.',
    };
  }
  const client = getSupabaseClient()!;
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name?.trim() ?? '';

  try {
    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: cleanName ? { name: cleanName } : undefined,
      },
    });
    if (error) {
      return {
        ok: false,
        user: null,
        error: translateSupabaseAuthError(error.message),
      };
    }

    const needsConfirmation = Boolean(data.user && !data.session);
    return {
      ok: true,
      user: data.session ? toSupabaseAuthUser(data.user) : null,
      needsEmailConfirmation: needsConfirmation,
      message: needsConfirmation
        ? 'Cuenta creada. Revisa tu correo electrónico para confirmar tu cuenta antes de iniciar sesión.'
        : 'Cuenta creada e inicio de sesión completado.',
    };
  } catch (err) {
    return {
      ok: false,
      user: null,
      error: translateSupabaseAuthError(err instanceof Error ? err.message : ''),
    };
  }
}

export async function requestPasswordReset(email: string): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      user: null,
      error: 'Supabase aún no está configurado en las variables de entorno.',
    };
  }
  const client = getSupabaseClient()!;
  const cleanEmail = email.trim().toLowerCase();

  try {
    const redirectTo =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : undefined;
    const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo,
    });
    if (error) {
      return {
        ok: false,
        user: null,
        error: translateSupabaseAuthError(error.message),
      };
    }
    return {
      ok: true,
      user: null,
      message:
        'Si existe una cuenta con ese correo, enviamos un enlace para restablecer tu contraseña.',
    };
  } catch (err) {
    return {
      ok: false,
      user: null,
      error: translateSupabaseAuthError(err instanceof Error ? err.message : ''),
    };
  }
}

export async function signOutSupabase(): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };
  try {
    const { error } = await client.auth.signOut();
    if (error) {
      return { ok: false, error: translateSupabaseAuthError(error.message) };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: translateSupabaseAuthError(err instanceof Error ? err.message : ''),
    };
  }
}
