import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  Link2,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FinanceAccount, FinanceDebt, FinanceMovement } from '../../types/balance';
import {
  createFinanceDatabaseSpreadsheet,
  DATABASE_HEADERS,
  extractSpreadsheetId,
  fetchSpreadsheetMetadata,
  pullMovementsFromSheetDatabase,
  SheetsAuthExpiredError,
  SpreadsheetMetadata,
} from '../../utils/googleSheetsFinance';
import { Modal } from '../ui/Modal';

export interface SheetDatabaseConnection {
  spreadsheetId: string;
  title: string;
  sheetName: string;
  sheetNames: string[];
  authorizedLiveSync: boolean;
  lastSyncedAt?: string;
}

interface GoogleSheetsSyncModalProps {
  open: boolean;
  onClose: () => void;
  googleUser: User | null;
  hasToken: boolean;
  authLoading: boolean;
  connection: SheetDatabaseConnection | null;
  localMovements: FinanceMovement[];
  localAccounts: FinanceAccount[];
  localDebts: FinanceDebt[];
  syncStatus: 'idle' | 'syncing' | 'error';
  syncError: string | null;
  onSignIn: () => Promise<string | null>;
  onSignOut: () => Promise<void>;
  onTokenExpired: () => void;
  getToken: () => string | null;
  onAuthorizeConnection: (
    conn: SheetDatabaseConnection,
    initialSheetMovements: FinanceMovement[],
    strategy: 'use_sheet' | 'push_local' | 'merge'
  ) => Promise<void>;
  onManualSyncPull: () => Promise<void>;
  onDisconnectSheet: () => void;
}

function GoogleLogoSvg() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

export function GoogleSheetsSyncModal({
  open,
  onClose,
  googleUser,
  hasToken,
  authLoading,
  connection,
  localMovements,
  localAccounts,
  localDebts,
  syncStatus,
  syncError,
  onSignIn,
  onSignOut,
  onTokenExpired,
  getToken,
  onAuthorizeConnection,
  onManualSyncPull,
  onDisconnectSheet,
}: GoogleSheetsSyncModalProps) {
  const [mode, setMode] = useState<'create' | 'existing'>('create');
  const [newSheetTitle, setNewSheetTitle] = useState('BALANCE OS · Base de Finanzas');
  const [sheetUrlInput, setSheetUrlInput] = useState('');

  const [pendingMeta, setPendingMeta] = useState<SpreadsheetMetadata | null>(null);
  const [pendingTab, setPendingTab] = useState('');
  const [pendingPull, setPendingPull] = useState<{
    movements: FinanceMovement[];
    isEmptyTab: boolean;
  } | null>(null);

  const [busy, setBusy] = useState<'create' | 'inspect' | 'authorize' | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleCreateNewDatabase = async () => {
    setLocalError(null);
    const token = getToken();
    if (!token) {
      setLocalError('Inicia sesión con Google primero.');
      return;
    }

    setBusy('create');
    try {
      const meta = await createFinanceDatabaseSpreadsheet(
        token,
        newSheetTitle.trim() || 'BALANCE OS · Base de Finanzas',
        localMovements,
        localAccounts,
        localDebts
      );
      await onAuthorizeConnection(
        {
          spreadsheetId: meta.spreadsheetId,
          title: meta.title,
          sheetName: meta.sheetNames[0],
          sheetNames: meta.sheetNames,
          authorizedLiveSync: true,
        },
        localMovements,
        'push_local'
      );
      onClose();
    } catch (err) {
      if (err instanceof SheetsAuthExpiredError) {
        onTokenExpired();
      }
      setLocalError(
        err instanceof Error ? err.message : 'No se pudo crear la hoja en Google Sheets.'
      );
    } finally {
      setBusy(null);
    }
  };

  const inspectExistingSheet = async (
    spreadsheetId: string,
    preferredTab?: string
  ) => {
    const token = getToken();
    if (!token) {
      setLocalError('Inicia sesión con Google primero.');
      return;
    }

    setBusy('inspect');
    setLocalError(null);
    try {
      const meta = await fetchSpreadsheetMetadata(spreadsheetId, token);
      const tab =
        preferredTab && meta.sheetNames.includes(preferredTab)
          ? preferredTab
          : meta.sheetNames[0];
      const pulled = await pullMovementsFromSheetDatabase(spreadsheetId, tab, token);
      setPendingMeta(meta);
      setPendingTab(tab);
      setPendingPull({ movements: pulled.movements, isEmptyTab: pulled.isEmptyTab });
    } catch (err) {
      if (err instanceof SheetsAuthExpiredError) {
        onTokenExpired();
      }
      setLocalError(err instanceof Error ? err.message : 'No se pudo leer la hoja.');
    } finally {
      setBusy(null);
    }
  };

  const handleInspectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(sheetUrlInput);
    if (!id) {
      setLocalError('Pega el enlace completo de Google Sheets o su ID.');
      return;
    }
    await inspectExistingSheet(id);
  };

  const handleConfirmExistingAuthorization = async (
    strategy: 'use_sheet' | 'push_local' | 'merge'
  ) => {
    if (!pendingMeta || !pendingPull) return;
    setBusy('authorize');
    setLocalError(null);
    try {
      await onAuthorizeConnection(
        {
          spreadsheetId: pendingMeta.spreadsheetId,
          title: pendingMeta.title,
          sheetName: pendingTab,
          sheetNames: pendingMeta.sheetNames,
          authorizedLiveSync: true,
        },
        pendingPull.movements,
        strategy
      );
      setPendingMeta(null);
      setPendingPull(null);
      onClose();
    } catch (err) {
      if (err instanceof SheetsAuthExpiredError) {
        onTokenExpired();
      }
      setLocalError(
        err instanceof Error ? err.message : 'Error al sincronizar con la hoja.'
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Base de datos en Google Sheets"
      subtitle="Sincroniza tus finanzas en tiempo real: lo que cambies aquí o en tu hoja se mantiene igual en ambos lados."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* Step 1: Google Sign-In */}
        {!googleUser || !hasToken ? (
          <div className="p-4 rounded-xl bg-[#F7F8F7] border border-[#E5EAE8] space-y-3">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#172121]">
                {googleUser
                  ? `Vuelve a autorizar tu cuenta (${googleUser.email})`
                  : 'Conecta tu cuenta de Google'}
              </p>
              <p className="text-xs text-[#52605E]">
                Usa una hoja de cálculo como tu base de datos de finanzas con tus categorías, medios de pago, descripciones, montos y fechas sincronizados.
              </p>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={async () => {
                setLocalError(null);
                await onSignIn();
              }}
              className="inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-white border border-[#DADCE0] text-xs font-medium text-[#1F1F1F] hover:bg-[#F8F9FA] shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <GoogleLogoSvg />
              <span>{authLoading ? 'Conectando...' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Connected Google User Bar */}
            <div className="flex items-center justify-between gap-2 text-xs pb-2 border-b border-[#EFF2F1]">
              <span className="text-[#52605E]">
                Cuenta:{' '}
                <strong className="font-medium text-[#172121]">{googleUser.email}</strong>
              </span>
              <button
                type="button"
                onClick={async () => {
                  setPendingMeta(null);
                  setPendingPull(null);
                  await onSignOut();
                }}
                className="inline-flex items-center gap-1 text-[#768482] hover:text-[#172121] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar sesión</span>
              </button>
            </div>

            {/* Active Synced Connection View */}
            {connection && connection.authorizedLiveSync ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#F3F8F5] border border-[#DCEAE2] space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white text-[#135D66] flex items-center justify-center shrink-0">
                        <FileSpreadsheet className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#172121] truncate">
                          {connection.title}
                        </p>
                        <p className="text-xs text-[#52605E]">
                          Pestaña: <strong>{connection.sheetName}</strong>
                          {connection.lastSyncedAt && ` · Sync ${connection.lastSyncedAt}`}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white text-[#5E8371] text-[11px] font-medium shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Activa</span>
                    </span>
                  </div>

                  <p className="text-xs text-[#52605E]">
                    Cada movimiento que agregues, edites o elimines en Finanzas se actualiza al instante en esta hoja. Si editas directamente en Google Sheets, presiona <strong>Sincronizar</strong> o vuelve a esta ventana.
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${connection.spreadsheetId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#DCEAE2] text-xs font-medium text-[#135D66] hover:bg-[#ECF4F5] transition-colors"
                    >
                      <span>Abrir en Google Sheets</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      disabled={syncStatus === 'syncing'}
                      onClick={onManualSyncPull}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                      />
                      <span>Sincronizar desde Sheets</span>
                    </button>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F7F8F7] border border-[#E5EAE8] space-y-1.5 text-xs">
                  <p className="font-medium text-[#172121]">Columnas sincronizadas</p>
                  <div className="flex flex-wrap gap-1.5">
                    {DATABASE_HEADERS.map((col) => (
                      <span
                        key={col}
                        className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAE8] text-[11px] text-[#52605E]"
                      >
                        {col}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#EFF2F1]">
                  <button
                    type="button"
                    onClick={onDisconnectSheet}
                    className="text-xs text-[#9F4A4A] hover:underline cursor-pointer"
                  >
                    Desvincular hoja
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl bg-[#F7F8F7] text-xs font-medium text-[#172121] hover:bg-[#EEF1F0] cursor-pointer"
                  >
                    Listo
                  </button>
                </div>
              </div>
            ) : (
              /* Setup Flow: Create New DB Sheet OR Connect Existing Sheet */
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F7F8F7] rounded-xl border border-[#E5EAE8]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('create');
                      setLocalError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      mode === 'create'
                        ? 'bg-white text-[#135D66] shadow-2xs'
                        : 'text-[#52605E] hover:text-[#172121]'
                    }`}
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>Crear hoja nueva</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('existing');
                      setLocalError(null);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      mode === 'existing'
                        ? 'bg-white text-[#135D66] shadow-2xs'
                        : 'text-[#52605E] hover:text-[#172121]'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Conectar existente</span>
                  </button>
                </div>

                {mode === 'create' ? (
                  <div className="space-y-3.5 p-4 rounded-xl bg-[#F7F8F7] border border-[#E5EAE8]">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#172121]">
                        Crear tu base de datos en Google Sheets (1 clic)
                      </p>
                      <p className="text-xs text-[#52605E]">
                        Creamos una hoja limpia con 3 pestañas sincronizadas: <strong>Finanzas</strong> (Fecha, Descripción, Tipo, Monto, Categoría, Medio de pago, Espacio), <strong>Cuentas</strong> y <strong>Deudas</strong>.
                      </p>
                    </div>

                    <input
                      type="text"
                      value={newSheetTitle}
                      onChange={(e) => setNewSheetTitle(e.target.value)}
                      placeholder="Nombre de la hoja en Google Sheets"
                      className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                    />

                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={handleCreateNewDatabase}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>
                        {busy === 'create'
                          ? 'Creando y sincronizando...'
                          : 'Autorizar y crear hoja sincronizada'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    <form onSubmit={handleInspectSubmit} className="flex gap-2">
                      <input
                        type="text"
                        value={sheetUrlInput}
                        onChange={(e) => setSheetUrlInput(e.target.value)}
                        placeholder="Pega el enlace de Google Sheets o su ID"
                        className="flex-1 px-3.5 py-2.5 text-xs border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                      />
                      <button
                        type="submit"
                        disabled={busy !== null}
                        className="px-4 py-2.5 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors shrink-0 cursor-pointer disabled:opacity-60"
                      >
                        {busy === 'inspect' ? 'Leyendo...' : 'Buscar'}
                      </button>
                    </form>

                    {pendingMeta && pendingPull && (
                      <div className="p-4 rounded-xl bg-[#F7F8F7] border border-[#E5EAE8] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[#172121]">
                            {pendingMeta.title}
                          </p>
                          <select
                            value={pendingTab}
                            onChange={(e) =>
                              inspectExistingSheet(pendingMeta.spreadsheetId, e.target.value)
                            }
                            disabled={busy !== null}
                            className="px-2.5 py-1 text-xs bg-white border border-[#E5EAE8] rounded-lg text-[#172121] focus:outline-none focus:border-[#135D66]"
                          >
                            {pendingMeta.sheetNames.map((name) => (
                              <option key={name} value={name}>
                                Pestaña: {name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <p className="text-xs text-[#52605E]">
                          {pendingPull.isEmptyTab
                            ? 'Esta pestaña está vacía. Al autorizar, crearemos las columnas estándar y sincronizaremos tus movimientos.'
                            : `Encontramos ${pendingPull.movements.length} movimientos en "${pendingTab}". Al autorizar, esta pestaña quedará sincronizada en doble vía con Finanzas.`}
                        </p>

                        <div className="flex flex-col gap-2">
                          {pendingPull.isEmptyTab ? (
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => handleConfirmExistingAuthorization('push_local')}
                              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] cursor-pointer disabled:opacity-60"
                            >
                              <ShieldCheck className="w-4 h-4" />
                              <span>
                                {busy === 'authorize'
                                  ? 'Sincronizando...'
                                  : 'Autorizar e inicializar pestaña como base de datos'}
                              </span>
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busy !== null}
                                onClick={() => handleConfirmExistingAuthorization('use_sheet')}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] cursor-pointer disabled:opacity-60"
                              >
                                <ShieldCheck className="w-4 h-4" />
                                <span>
                                  {busy === 'authorize'
                                    ? 'Sincronizando...'
                                    : `Autorizar y usar datos del Sheet (${pendingPull.movements.length})`}
                                </span>
                              </button>
                              {localMovements.length > 0 && (
                                <button
                                  type="button"
                                  disabled={busy !== null}
                                  onClick={() => handleConfirmExistingAuthorization('merge')}
                                  className="w-full px-4 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#135D66] hover:bg-[#ECF4F5] cursor-pointer disabled:opacity-60"
                                >
                                  Combinar ambos (Sheet + {localMovements.length} locales) y sincronizar
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {(localError || syncError) && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FDF2F2] border border-[#F2D6D6] text-xs text-[#9F4A4A]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{localError || syncError}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
