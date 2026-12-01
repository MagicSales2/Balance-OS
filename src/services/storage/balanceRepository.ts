import { CloudSyncState } from '../../types/balance';
import { isSupabaseConfigured } from '../supabaseClient';
import { LocalStorageBalanceAdapter } from './localStorageAdapter';
import { sanitizeSupabaseError, SupabaseBalanceAdapter } from './supabaseAdapter';
import {
  BalanceDataState,
  BalanceEntityKey,
  EntityCountSummary,
  StorageHealthInfo,
} from './types';

type SyncListener = (state: CloudSyncState) => void;

/**
 * Repositorio central de datos de Balance OS.
 *
 * Arquitectura dual:
 * - Con sesión de Supabase activa: Supabase es la fuente principal de verdad y
 *   LocalStorage funciona como caché inmediato y respaldo offline.
 * - Sin sesión o sin variables de entorno: LocalStorage mantiene la app 100% operativa.
 * - Cola secuencial de sincronización con debounce para prevenir carreras y duplicados.
 */
class BalanceRepository {
  private localAdapter: LocalStorageBalanceAdapter;
  private supabaseAdapter: SupabaseBalanceAdapter;
  private activeUserId: string | null = null;
  private syncState: CloudSyncState = {
    status: 'local',
    lastSyncedAt: null,
    lastError: null,
    pendingChanges: false,
  };
  private listeners = new Set<SyncListener>();
  private syncQueue: Promise<void> = Promise.resolve();
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingBaseState: BalanceDataState | null = null;
  private pendingLatestState: BalanceDataState | null = null;

  constructor(
    localAdapter: LocalStorageBalanceAdapter,
    supabaseAdapter: SupabaseBalanceAdapter
  ) {
    this.localAdapter = localAdapter;
    this.supabaseAdapter = supabaseAdapter;
  }

  get providerName(): 'localStorage' | 'supabase' {
    return this.activeUserId && isSupabaseConfigured() ? 'supabase' : 'localStorage';
  }

  getActiveUserId(): string | null {
    return this.activeUserId;
  }

  setActiveUser(userId: string | null): void {
    this.activeUserId = userId;
    if (!userId) {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = null;
      }
      this.pendingBaseState = null;
      this.pendingLatestState = null;
      this.updateSyncState({
        status: 'local',
        lastError: null,
        pendingChanges: false,
      });
    }
  }

  getSyncState(): CloudSyncState {
    return { ...this.syncState };
  }

  subscribeSyncState(listener: SyncListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.syncState });
    return () => {
      this.listeners.delete(listener);
    };
  }

  private updateSyncState(patch: Partial<CloudSyncState>): void {
    this.syncState = {
      ...this.syncState,
      ...patch,
    };
    const snapshot = { ...this.syncState };
    this.listeners.forEach((listener) => listener(snapshot));
  }

  // --- Operaciones locales síncronas (caché + respaldo offline) ---

  loadAll(): BalanceDataState {
    return this.localAdapter.loadState();
  }

  readLocalSnapshotReadOnly(): BalanceDataState {
    return this.localAdapter.readSnapshotReadOnly();
  }

  saveAll(state: BalanceDataState): void {
    this.localAdapter.saveState(state);
  }

  saveEntity<K extends BalanceEntityKey>(key: K, value: BalanceDataState[K]): void {
    this.localAdapter.saveEntity(key, value);
  }

  exportBackupJson(state: BalanceDataState): string {
    return this.localAdapter.exportBackupJson(state);
  }

  resetAll(): BalanceDataState {
    return this.localAdapter.clearAll();
  }

  getHealthInfo(): StorageHealthInfo {
    const localInfo = this.localAdapter.getHealthInfo();
    return {
      ...localInfo,
      provider: this.providerName,
      lastSavedAt:
        this.providerName === 'supabase' && this.syncState.lastSyncedAt
          ? this.syncState.lastSyncedAt
          : localInfo.lastSavedAt,
    };
  }

  // --- Operaciones con Supabase (fuente principal cuando hay sesión) ---

  async pullFromCloud(userId: string): Promise<{
    ok: boolean;
    state: BalanceDataState | null;
    hasRemoteData: boolean;
    counts: EntityCountSummary | null;
    error?: string;
  }> {
    this.activeUserId = userId;
    this.updateSyncState({
      status: 'hydrating',
      lastError: null,
    });

    try {
      const result = await this.supabaseAdapter.loadState(userId);
      if (result.hasRemoteData) {
        // Actualiza caché local como respaldo offline con la fuente principal de Supabase
        this.localAdapter.saveState(result.state);
      }
      this.updateSyncState({
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
        pendingChanges: false,
      });
      return {
        ok: true,
        state: result.state,
        hasRemoteData: result.hasRemoteData,
        counts: result.counts,
      };
    } catch (err) {
      const isOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      const message = sanitizeSupabaseError(err, 'No se pudo cargar desde Supabase');
      this.updateSyncState({
        status: isOffline ? 'offline' : 'error',
        lastError: message,
      });
      return {
        ok: false,
        state: null,
        hasRemoteData: false,
        counts: null,
        error: message,
      };
    }
  }

  hasPendingSync(): boolean {
    return Boolean(this.debounceTimer || this.pendingLatestState || this.syncState.pendingChanges);
  }

  /**
   * Encola una sincronización diferencial con debounce corto (250ms) para guardar
   * automáticamente en tiempo real sin bloquear la interfaz y manteniendo orden secuencial.
   */
  scheduleDiffSync(userId: string, prev: BalanceDataState, next: BalanceDataState): void {
    if (!userId || !isSupabaseConfigured()) return;

    if (!this.pendingBaseState) {
      this.pendingBaseState = prev;
    }
    this.pendingLatestState = next;
    this.updateSyncState({
      pendingChanges: true,
      status:
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'offline'
          : 'syncing',
    });

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      void this.flushPendingSync(userId);
    }, 250);
  }

  /**
   * Ejecuta de inmediato cualquier cambio pendiente en cola (al cambiar de pestaña o salir).
   */
  async flushPendingSync(userId: string): Promise<void> {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    const base = this.pendingBaseState;
    const latest = this.pendingLatestState;
    this.pendingBaseState = null;
    this.pendingLatestState = null;

    if (!base || !latest || this.activeUserId !== userId) return;

    const run = this.syncQueue.then(async () => {
      await this.executeDiffSync(userId, base, latest);
    });
    this.syncQueue = run;
    await run;
  }

  private async executeDiffSync(
    userId: string,
    prev: BalanceDataState,
    next: BalanceDataState
  ): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.updateSyncState({
        status: 'offline',
        lastError: 'Sin conexión. Tus cambios permanecen guardados localmente.',
        pendingChanges: true,
      });
      return false;
    }

    this.updateSyncState({
      status: 'syncing',
      lastError: null,
    });

    try {
      await this.supabaseAdapter.syncStateDiff(userId, prev, next);
      this.updateSyncState({
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
        pendingChanges: false,
      });
      return true;
    } catch (err) {
      const isOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      this.updateSyncState({
        status: isOffline ? 'offline' : 'error',
        lastError: sanitizeSupabaseError(err, 'Error al sincronizar con Supabase'),
        pendingChanges: true,
      });
      return false;
    }
  }

  /**
   * Sincronización manual completa (idempotente) — útil tras reconectarse offline
   * o al pulsar "Sincronizar ahora" en Configuración.
   */
  async forceFullSyncToCloud(
    userId: string,
    state: BalanceDataState
  ): Promise<{ ok: boolean; error?: string }> {
    if (!userId || !isSupabaseConfigured()) {
      return { ok: false, error: 'Inicia sesión en Supabase para sincronizar.' };
    }

    this.updateSyncState({
      status: 'syncing',
      lastError: null,
    });

    try {
      await this.supabaseAdapter.saveFullState(userId, state);
      this.localAdapter.saveState(state);
      this.updateSyncState({
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
        pendingChanges: false,
      });
      return { ok: true };
    } catch (err) {
      const message = sanitizeSupabaseError(err, 'No se pudo sincronizar con Supabase');
      const isOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      this.updateSyncState({
        status: isOffline ? 'offline' : 'error',
        lastError: message,
        pendingChanges: true,
      });
      return { ok: false, error: message };
    }
  }
}

export const balanceRepository = new BalanceRepository(
  new LocalStorageBalanceAdapter(),
  new SupabaseBalanceAdapter()
);
