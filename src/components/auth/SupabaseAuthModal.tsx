import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Lock,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  requestPasswordReset,
  signInWithEmail,
  signUpWithEmail,
} from '../../services/auth/supabaseAuth';
import { getSupabaseConfigInfo } from '../../services/supabaseClient';
import { SupabaseAuthUser } from '../../types/balance';
import { Modal } from '../ui/Modal';

export type AuthModalMode = 'login' | 'signup' | 'reset';

interface SupabaseAuthModalProps {
  open: boolean;
  onClose: () => void;
  initialMode?: AuthModalMode;
  defaultName?: string;
  onAuthSuccess?: (user: SupabaseAuthUser) => void;
}

export function SupabaseAuthModal({
  open,
  onClose,
  initialMode = 'login',
  defaultName = '',
  onAuthSuccess,
}: SupabaseAuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const configInfo = getSupabaseConfigInfo();
  const configured = configInfo.configured;

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setName(defaultName);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
  }, [open, initialMode, defaultName]);

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMsg('Ingresa un correo electrónico válido.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      const res = await requestPasswordReset(trimmedEmail);
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'No se pudo enviar el enlace de recuperación.');
      } else {
        setSuccessMsg(res.message ?? 'Revisa tu correo electrónico.');
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setErrorMsg('Las contraseñas no coinciden.');
      return;
    }

    setSubmitting(true);
    const res =
      mode === 'login'
        ? await signInWithEmail(trimmedEmail, password)
        : await signUpWithEmail(trimmedEmail, password, name);
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error ?? 'No fue posible completar la operación.');
      return;
    }

    if (res.needsEmailConfirmation) {
      setSuccessMsg(
        res.message ??
          'Cuenta creada. Confirma tu correo electrónico antes de iniciar sesión.'
      );
      return;
    }

    if (res.user) {
      onAuthSuccess?.(res.user);
    }
    onClose();
  };

  const title =
    mode === 'login'
      ? 'Iniciar sesión en Balance OS'
      : mode === 'signup'
      ? 'Crear cuenta personal'
      : 'Recuperar contraseña';

  const subtitle =
    mode === 'login'
      ? 'Accede a tu cuenta para mantener tus espacios, diario, objetivos y finanzas guardados automáticamente.'
      : mode === 'signup'
      ? 'Tu cuenta es privada y todo lo que registres se guarda en tiempo real.'
      : 'Te enviaremos un correo para definir una nueva contraseña.';

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle} maxWidthClass="max-w-md">
      {!configured ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[#FAF8F2] border border-[#E9DFC8] flex items-start gap-3">
            <Cloud className="w-5 h-5 text-[#8A6D3B] shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-xs text-[#5A4826] leading-relaxed">
              <p className="font-semibold text-[#172121]">
                Supabase aún no está configurado en este entorno
              </p>
              <p>
                Balance OS continúa funcionando con respaldo local en tu navegador. Para activar la nube y las cuentas personales, agrega las variables de entorno{' '}
                <code className="px-1 py-0.5 rounded bg-white border border-[#E5EAE8] font-mono text-[11px]">
                  VITE_SUPABASE_URL
                </code>{' '}
                y{' '}
                <code className="px-1 py-0.5 rounded bg-white border border-[#E5EAE8] font-mono text-[11px]">
                  VITE_SUPABASE_ANON_KEY
                </code>{' '}
                y ejecuta <code className="font-mono text-[11px]">supabase/schema.sql</code> en tu proyecto Supabase.
              </p>
              <p className="text-[11px] text-[#7A6234]">
                Estado detectado: URL {configInfo.hasUrl ? 'OK' : 'no detectada'} · Clave pública {configInfo.hasAnonKey ? 'OK' : 'no detectada'}.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors cursor-pointer"
            >
              Continuar en modo local
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F2F5F4] border border-[#E5EAE8]">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-[#172121] shadow-xs'
                    : 'text-[#52605E] hover:text-[#172121]'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#172121] shadow-xs'
                    : 'text-[#52605E] hover:text-[#172121]'
                }`}
              >
                Crear cuenta
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-xs font-medium text-[#4E5D5B]">
                  Nombre (opcional)
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#768482] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="¿Cómo quieres que te llame?"
                    autoComplete="name"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#4E5D5B]">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#768482] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tu@correo.com"
                  autoComplete="email"
                  className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#4E5D5B]">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#768482] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                  />
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password-confirm"
                  className="block text-xs font-medium text-[#4E5D5B]"
                >
                  Confirmar contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#768482] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repite tu contraseña"
                    autoComplete="new-password"
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F2DCDC] flex items-start gap-2 text-xs text-[#9F4A4A]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-[#EEF4F0] border border-[#D4E4DA] flex items-start gap-2 text-xs text-[#2E4D3E]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#135D66] text-white text-sm font-medium hover:bg-[#0E4950] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Procesando...'
                : mode === 'login'
                ? 'Entrar a mi cuenta'
                : mode === 'signup'
                ? 'Crear cuenta'
                : 'Enviar enlace de recuperación'}
            </button>
          </form>

          <div className="flex items-center justify-between pt-1 text-xs">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="text-[#135D66] hover:underline cursor-pointer"
              >
                ¿Olvidaste tu contraseña?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-[#135D66] hover:underline cursor-pointer"
              >
                Volver a iniciar sesión
              </button>
            )}
            <span className="inline-flex items-center gap-1 text-[11px] text-[#768482]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#5E8371]" />
              Cuenta privada
            </span>
          </div>

          <p className="text-[11px] text-[#768482] leading-relaxed pt-2 border-t border-[#EFF2F1]">
            Cualquier registro previo en este dispositivo se conservará automáticamente al entrar.
          </p>
        </div>
      )}
    </Modal>
  );
}
