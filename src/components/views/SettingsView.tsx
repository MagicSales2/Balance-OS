import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Cloud,
  CloudOff,
  CloudUpload,
  Database,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
} from 'lucide-react';
import { StoredMigrationMarker } from '../../services/storage/localToSupabaseMigration';
import { StorageHealthInfo } from '../../services/storage/types';
import { DEFAULT_PRIVACY_PREFERENCES } from '../../services/storage/localStorageAdapter';
import { getSupabaseConfigInfo } from '../../services/supabaseClient';
import {
  CloudSyncState,
  PrivacyMemoryPreferences,
  SupabaseAuthUser,
  UserPreferences,
} from '../../types/balance';

export interface StoredDataSummary {
  diaryCount: number;
  movementsCount: number;
  goalsCount: number;
  peopleCount: number;
  interactionsCount: number;
  conversationsCount: number;
  memoriesCount: number;
  libraryCount: number;
}

interface SettingsViewProps {
  preferences: UserPreferences;
  storageHealth: StorageHealthInfo;
  dataSummary: StoredDataSummary;
  authUser: SupabaseAuthUser | null;
  syncState: CloudSyncState;
  migrationMarker: StoredMigrationMarker | null;
  onSavePreferences: (next: UserPreferences) => void;
  onExportBackup: () => void;
  onClearConversations: () => void;
  onResetAllData: () => void;
  onOpenAuthModal: (mode: 'login' | 'signup') => void;
  onSignOutSupabase: () => Promise<void>;
  onForceSyncCloud: () => Promise<{ ok: boolean; error?: string }>;
  onOpenMigrationModal: () => void;
}

export function SettingsView({
  preferences,
  storageHealth,
  dataSummary,
  authUser,
  syncState,
  migrationMarker,
  onSavePreferences,
  onExportBackup,
  onClearConversations,
  onResetAllData,
  onOpenAuthModal,
  onSignOutSupabase,
  onForceSyncCloud,
  onOpenMigrationModal,
}: SettingsViewProps) {
  const [form, setForm] = useState<UserPreferences>({
    ...preferences,
    privacy: {
      ...DEFAULT_PRIVACY_PREFERENCES,
      ...(preferences.privacy ?? {}),
    },
  });
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [manualSyncBusy, setManualSyncBusy] = useState(false);
  const supabaseInfo = getSupabaseConfigInfo();
  const supabaseConfigured = supabaseInfo.configured;
  const supabaseHost = supabaseInfo.urlOrigin?.replace(/^https?:\/\//, '') ?? null;

  useEffect(() => {
    setForm({
      ...preferences,
      privacy: {
        ...DEFAULT_PRIVACY_PREFERENCES,
        ...(preferences.privacy ?? {}),
      },
    });
  }, [preferences]);

  const privacy: PrivacyMemoryPreferences = {
    ...DEFAULT_PRIVACY_PREFERENCES,
    ...(form.privacy ?? {}),
  };

  const updatePrivacy = (patch: Partial<PrivacyMemoryPreferences>) => {
    setForm((prev) => ({
      ...prev,
      privacy: {
        ...DEFAULT_PRIVACY_PREFERENCES,
        ...(prev.privacy ?? {}),
        ...patch,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePreferences({
      ...form,
      name: form.name.trim(),
      privacy,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const showTempActionMessage = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 3500);
  };

  const sizeKb = (storageHealth.approxBytes / 1024).toFixed(1);

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="pb-5 border-b border-[#E5EAE8]">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172121]">
          Configuración y privacidad
        </h1>
        <p className="text-sm text-[#52605E] mt-1">
          Perfil, permisos de memoria, respaldo y control total sobre tus datos
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Perfil personal */}
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#172121]">Perfil</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pref-name" className="block text-xs font-medium text-[#4E5D5B]">
                Nombre (opcional)
              </label>
              <input
                id="pref-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="¿Cómo quieres que te llame?"
                className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-email" className="block text-xs font-medium text-[#4E5D5B]">
                Correo
              </label>
              <input
                id="pref-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pref-city" className="block text-xs font-medium text-[#4E5D5B]">
                Ciudad
              </label>
              <input
                id="pref-city"
                type="text"
                value={form.city ?? ''}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-role" className="block text-xs font-medium text-[#4E5D5B]">
                Perfil profesional
              </label>
              <input
                id="pref-role"
                type="text"
                value={form.role ?? ''}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="pref-motto" className="block text-xs font-medium text-[#4E5D5B]">
              Frase guía
            </label>
            <textarea
              id="pref-motto"
              rows={2}
              value={form.personalMotto}
              onChange={(e) => setForm({ ...form, personalMotto: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>
        </section>

        {/* Preferencias de ritmo */}
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#172121]">Avisos suaves</h2>

          <div className="divide-y divide-[#EFF2F1]">
            <label className="py-2.5 first:pt-0 flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm text-[#172121]">Registro matutino breve</span>
              <input
                type="checkbox"
                checked={form.morningCheckIn}
                onChange={(e) => setForm({ ...form, morningCheckIn: e.target.checked })}
                className="w-4 h-4 accent-[#135D66] rounded cursor-pointer"
              />
            </label>

            <label className="py-2.5 flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm text-[#172121]">Resumen semanal sereno</span>
              <input
                type="checkbox"
                checked={form.weeklyDigest}
                onChange={(e) => setForm({ ...form, weeklyDigest: e.target.checked })}
                className="w-4 h-4 accent-[#135D66] rounded cursor-pointer"
              />
            </label>

            <label className="py-2.5 last:pb-0 flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm text-[#172121]">Recordatorios de pausa</span>
              <input
                type="checkbox"
                checked={form.gentleReminders}
                onChange={(e) => setForm({ ...form, gentleReminders: e.target.checked })}
                className="w-4 h-4 accent-[#135D66] rounded cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* Permisos de memoria e IA */}
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#135D66]" />
            <h2 className="text-base font-semibold text-[#172121]">
              Permisos de memoria e inteligencia
            </h2>
          </div>
          <p className="text-xs text-[#52605E] leading-relaxed">
            Controla qué información puede registrar automáticamente Balance OS a partir de tus conversaciones y qué contexto se compartirá con la IA cuando se conecte el backend.
          </p>

          <div className="divide-y divide-[#EFF2F1]">
            <label className="py-2.5 first:pt-0 flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm text-[#172121]">Guardar memoria e insights entre sesiones</p>
                <p className="text-xs text-[#768482]">
                  Conserva patrones y preferencias editables en Mi biblioteca.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowAiMemory}
                onChange={(e) => updatePrivacy({ allowAiMemory: e.target.checked })}
                className="mt-1 w-4 h-4 accent-[#135D66] rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="py-2.5 flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm text-[#172121]">Resumir automáticamente en Mi diario</p>
                <p className="text-xs text-[#768482]">
                  Actualiza el resumen del día con avances y temas conversados.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowAutoDiary}
                onChange={(e) => updatePrivacy({ allowAutoDiary: e.target.checked })}
                className="mt-1 w-4 h-4 accent-[#135D66] rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="py-2.5 flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm text-[#172121]">Captura automática en Relaciones</p>
                <p className="text-xs text-[#768482]">
                  Detecta encuentros o conversaciones mencionados en Inicio.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowRelationalMemory}
                onChange={(e) => updatePrivacy({ allowRelationalMemory: e.target.checked })}
                className="mt-1 w-4 h-4 accent-[#135D66] rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="py-2.5 flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm text-[#172121]">Captura automática de gastos e ingresos</p>
                <p className="text-xs text-[#768482]">
                  Registra en Finanzas los montos que menciones por chat.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.allowFinancialCapture}
                onChange={(e) => updatePrivacy({ allowFinancialCapture: e.target.checked })}
                className="mt-1 w-4 h-4 accent-[#135D66] rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="py-2.5 last:pb-0 flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm text-[#172121]">Usar energía y ánimo como contexto</p>
                <p className="text-xs text-[#768482]">
                  Permite adaptar sugerencias y reorganizaciones a tu bienestar real.
                </p>
              </div>
              <input
                type="checkbox"
                checked={privacy.includeWellbeingContext}
                onChange={(e) => updatePrivacy({ includeWellbeingContext: e.target.checked })}
                className="mt-1 w-4 h-4 accent-[#135D66] rounded cursor-pointer shrink-0"
              />
            </label>
          </div>
        </section>

        {/* Preferencias generales y asistente */}
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#172121]">Formato y asistente</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pref-ai-tone" className="block text-xs font-medium text-[#4E5D5B]">
                Tono del asistente
              </label>
              <select
                id="pref-ai-tone"
                value={form.aiTone}
                onChange={(e) =>
                  setForm({ ...form, aiTone: e.target.value as UserPreferences['aiTone'] })
                }
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                <option value="Cercano y reflexivo">Cercano y reflexivo</option>
                <option value="Directo y sereno">Directo y sereno</option>
                <option value="Estructurado y breve">Estructurado y breve</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-currency" className="block text-xs font-medium text-[#4E5D5B]">
                Moneda en Finanzas
              </label>
              <select
                id="pref-currency"
                value={form.currency}
                onChange={(e) =>
                  setForm({ ...form, currency: e.target.value as UserPreferences['currency'] })
                }
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                <option value="COP">COP ($)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-week" className="block text-xs font-medium text-[#4E5D5B]">
                Inicio de semana
              </label>
              <select
                id="pref-week"
                value={form.weekStart}
                onChange={(e) =>
                  setForm({ ...form, weekStart: e.target.value as UserPreferences['weekStart'] })
                }
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                <option value="Lunes">Lunes</option>
                <option value="Domingo">Domingo</option>
              </select>
            </div>
          </div>
        </section>

        <div className="flex items-center justify-between gap-4">
          <div className="min-h-[24px]">
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E8371]">
                <Check className="w-4 h-4" />
                Preferencias guardadas correctamente
              </span>
            )}
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#135D66] text-white text-sm font-medium hover:bg-[#0E4950] transition-colors cursor-pointer"
          >
            Guardar preferencias
          </button>
        </div>
      </form>

      {/* Cuenta y sincronización en Supabase */}
      <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {authUser ? (
              syncState.status === 'offline' || syncState.status === 'error' ? (
                <CloudOff className="w-4 h-4 text-[#B08A54]" />
              ) : (
                <Cloud className="w-4 h-4 text-[#135D66]" />
              )
            ) : (
              <Cloud className="w-4 h-4 text-[#135D66]" />
            )}
            <h2 className="text-base font-semibold text-[#172121]">
              Cuenta y sincronización (Supabase)
            </h2>
          </div>

          <span
            className={`text-[11px] font-medium px-2.5 py-1 rounded-lg w-fit ${
              !supabaseConfigured
                ? 'bg-[#FAF8F2] text-[#8A6D3B]'
                : !authUser
                ? 'bg-[#ECF4F5] text-[#135D66]'
                : syncState.status === 'error'
                ? 'bg-[#FDF2F2] text-[#9F4A4A]'
                : syncState.status === 'offline'
                ? 'bg-[#FAF8F2] text-[#8A6D3B]'
                : 'bg-[#EEF4F0] text-[#2E4D3E]'
            }`}
          >
            {!supabaseConfigured
              ? 'Entorno local (sin variables de Supabase)'
              : !authUser
              ? 'Supabase conectado · Inicia sesión'
              : syncState.status === 'syncing'
              ? 'Sincronizando cambios...'
              : syncState.status === 'hydrating'
              ? 'Cargando desde Supabase...'
              : syncState.status === 'offline'
              ? 'Modo offline (respaldo local activo)'
              : syncState.status === 'error'
              ? 'Error de sincronización'
              : 'Sincronizado con Supabase'}
          </span>
        </div>

        {!authUser ? (
          <div className="space-y-3">
            <p className="text-xs text-[#52605E] leading-relaxed">
              {supabaseConfigured && supabaseHost
                ? `Proyecto conectado (${supabaseHost}). Inicia sesión o crea una cuenta con correo y contraseña para usar Supabase como almacenamiento principal protegido por RLS, conservando LocalStorage como caché offline.`
                : 'Inicia sesión con correo y contraseña para usar Supabase como almacenamiento principal protegido por políticas RLS, conservando LocalStorage como caché y respaldo offline. Google Sheets sigue funcionando de forma independiente.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenAuthModal('login')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Iniciar sesión</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuthModal('signup')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium hover:bg-[#DFEEF0] transition-colors cursor-pointer"
              >
                <span>Crear cuenta</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3.5 rounded-xl bg-[#F7F8F7] border border-[#EFF2F1] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#172121] truncate">{authUser.email}</p>
                <p className="text-[11px] text-[#768482]">
                  {syncState.lastSyncedAt
                    ? `Última sincronización: ${new Date(syncState.lastSyncedAt).toLocaleTimeString('es-CO', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Supabase activo como fuente principal · Caché local conservado'}
                </p>
              </div>
              {migrationMarker?.allVerified && (
                <span className="text-[11px] font-medium text-[#5E8371] shrink-0">
                  Migración local verificada ({migrationMarker.totalMigrated} registros)
                </span>
              )}
            </div>

            {syncState.lastError && (
              <div className="p-3 rounded-xl bg-[#FDF2F2] border border-[#F2DCDC] flex items-start gap-2 text-xs text-[#9F4A4A]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{syncState.lastError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={manualSyncBusy || syncState.status === 'syncing'}
                onClick={async () => {
                  setManualSyncBusy(true);
                  const res = await onForceSyncCloud();
                  setManualSyncBusy(false);
                  if (res.ok) {
                    showTempActionMessage('Sincronización completa con Supabase verificada.');
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${manualSyncBusy ? 'animate-spin' : ''}`}
                />
                <span>{manualSyncBusy ? 'Sincronizando...' : 'Sincronizar ahora'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenMigrationModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium hover:bg-[#DFEEF0] transition-colors cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Migrar datos locales a Supabase</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  await onSignOutSupabase();
                  showTempActionMessage(
                    'Sesión cerrada. Tu respaldo local continúa disponible en este navegador.'
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#52605E] hover:text-[#172121] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Información almacenada y gestión de datos */}
      <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#135D66]" />
            <h2 className="text-base font-semibold text-[#172121]">
              Información almacenada
            </h2>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#F2F5F4] text-[#4E5D5B] w-fit">
            {storageHealth.provider === 'supabase' ? 'Supabase + caché local' : 'Almacenamiento local'} · Esquema v{storageHealth.schemaVersion} · {sizeKb} KB
          </span>
        </div>

        <p className="text-xs text-[#52605E] leading-relaxed">
          {authUser
            ? 'Supabase actúa como fuente principal de tus datos con aislamiento privado por usuario (RLS), mientras LocalStorage conserva una copia local para lectura rápida y respaldo offline. Nunca se guardan claves privadas ni tokens OAuth.'
            : 'Tus datos permanecen en este navegador a través de una capa desacoplada lista para sincronizar con Supabase en cuanto inicies sesión. Nunca se guardan claves privadas ni tokens OAuth.'}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Diario', value: dataSummary.diaryCount },
            { label: 'Finanzas', value: dataSummary.movementsCount },
            { label: 'Objetivos', value: dataSummary.goalsCount },
            { label: 'Relaciones', value: `${dataSummary.peopleCount} / ${dataSummary.interactionsCount}` },
            { label: 'Conversaciones', value: dataSummary.conversationsCount },
            { label: 'Memorias IA', value: dataSummary.memoriesCount },
            { label: 'Biblioteca', value: dataSummary.libraryCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3 rounded-xl bg-[#F7F8F7] border border-[#EFF2F1]"
            >
              <p className="text-[11px] text-[#768482]">{stat.label}</p>
              <p className="text-sm font-semibold font-mono text-[#172121] tabular-nums mt-0.5">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {actionMessage && (
          <div className="px-3.5 py-2.5 rounded-xl bg-[#EEF4F0] text-xs font-medium text-[#2E4D3E]">
            {actionMessage}
          </div>
        )}

        <div className="pt-2 border-t border-[#EFF2F1] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onExportBackup();
              showTempActionMessage('Respaldo JSON descargado.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium hover:bg-[#DFEEF0] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar respaldo (JSON)</span>
          </button>

          {confirmClearChat ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FDF2F2] border border-[#F2DCDC]">
              <span className="text-xs text-[#9F4A4A]">¿Borrar historial del chat?</span>
              <button
                type="button"
                onClick={() => {
                  onClearConversations();
                  setConfirmClearChat(false);
                  showTempActionMessage('Historial de conversaciones limpiado.');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#9F4A4A] text-white text-[11px] font-medium cursor-pointer"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearChat(false)}
                className="text-[11px] text-[#52605E] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearChat(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#52605E] hover:text-[#172121] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpiar conversaciones</span>
            </button>
          )}

          {confirmResetStep ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FDF2F2] border border-[#F2DCDC]">
              <span className="text-xs text-[#9F4A4A]">
                ¿Restablecer todos los datos locales?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmResetStep(false);
                  showTempActionMessage('Datos locales restablecidos al estado inicial.');
                }}
                className="px-2.5 py-1 rounded-lg bg-[#9F4A4A] text-white text-[11px] font-medium cursor-pointer"
              >
                Sí, restablecer
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetStep(false)}
                className="text-[11px] text-[#52605E] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetStep(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#9F4A4A] hover:bg-[#FDF2F2] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer datos locales</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
