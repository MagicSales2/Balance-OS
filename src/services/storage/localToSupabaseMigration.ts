import {
  LocalStorageBalanceAdapter,
  MASTER_STORAGE_KEY,
} from './localStorageAdapter';
import {
  buildDbFinanceCategories,
  sanitizeSupabaseError,
  SupabaseBalanceAdapter,
} from './supabaseAdapter';
import {
  BalanceDataState,
  EntityCountSummary,
  MigrationReport,
  MigrationVerificationItem,
} from './types';

const MIGRATION_MARKER_PREFIX = 'balance_os_supabase_migration_v1_';

const ENTITY_LABELS: { key: keyof EntityCountSummary; label: string }[] = [
  { key: 'spaces', label: 'Espacios de vida' },
  { key: 'intentions', label: 'Intenciones diarias' },
  { key: 'commitments', label: 'Compromisos de agenda' },
  { key: 'goals', label: 'Objetivos personales' },
  { key: 'evolution', label: 'Registros de evolución' },
  { key: 'diary', label: 'Entradas del diario' },
  { key: 'conversations', label: 'Conversaciones' },
  { key: 'aiMemories', label: 'Memorias e insights' },
  { key: 'financeCategories', label: 'Categorías financieras' },
  { key: 'financeAccounts', label: 'Cuentas financieras' },
  { key: 'financeDebts', label: 'Deudas y créditos' },
  { key: 'movements', label: 'Movimientos financieros' },
  { key: 'library', label: 'Biblioteca personal' },
  { key: 'activity', label: 'Actividad reciente' },
  { key: 'relationshipPeople', label: 'Personas (Relaciones)' },
  { key: 'relationshipInteractions', label: 'Interacciones relacionales' },
];

export interface LocalInspectionResult {
  hasLocalSnapshot: boolean;
  hasMeaningfulData: boolean;
  totalRecords: number;
  counts: EntityCountSummary;
  snapshot: BalanceDataState;
}

export interface StoredMigrationMarker {
  userId: string;
  migratedAt: string;
  allVerified: boolean;
  totalMigrated: number;
}

function hasLocalStorage(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined'
  );
}

/**
 * Cuenta de forma determinística los registros únicos que corresponden
 * a cada tabla en Supabase (incluyendo categorías combinadas y deduplicadas).
 */
export function countStateEntities(state: BalanceDataState): EntityCountSummary {
  const validPersonIds = new Set(state.relationshipPeople.map((p) => p.id));
  const uniqueIds = <T extends { id: string }>(arr: T[]) =>
    new Set(arr.map((item) => item.id)).size;

  const financeCategoryRows = buildDbFinanceCategories(
    'count-check',
    state.customFinanceCategories,
    state.categorySpaceOverrides
  );

  const validInteractions = state.relationshipInteractions.filter((i) =>
    validPersonIds.has(i.personId)
  );

  return {
    spaces: uniqueIds(state.spaces),
    intentions: uniqueIds(state.intentions),
    commitments: uniqueIds(state.commitments),
    goals: uniqueIds(state.goals),
    evolution: uniqueIds(state.evolution),
    diary: uniqueIds(state.diary),
    conversations: uniqueIds(state.conversations),
    aiMemories: uniqueIds(state.aiMemories),
    financeCategories: financeCategoryRows.length,
    financeAccounts: uniqueIds(state.financeAccounts),
    financeDebts: uniqueIds(state.financeDebts),
    movements: uniqueIds(state.movements),
    library: uniqueIds(state.library),
    activity: uniqueIds(state.activity),
    relationshipPeople: uniqueIds(state.relationshipPeople),
    relationshipInteractions: uniqueIds(validInteractions),
  };
}

/**
 * Inspecciona los datos locales sin modificar ni eliminar absolutamente nada en LocalStorage.
 */
export function inspectLocalData(
  localAdapter = new LocalStorageBalanceAdapter()
): LocalInspectionResult {
  const hasLocalSnapshot = localAdapter.hasPersistedSnapshot();
  const snapshot = localAdapter.readSnapshotReadOnly();
  const counts = countStateEntities(snapshot);
  const totalRecords = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return {
    hasLocalSnapshot,
    hasMeaningfulData: hasLocalSnapshot && totalRecords > 0,
    totalRecords,
    counts,
    snapshot,
  };
}

export function getMigrationMarker(userId: string): StoredMigrationMarker | null {
  if (!hasLocalStorage() || !userId) return null;
  try {
    const raw = window.localStorage.getItem(`${MIGRATION_MARKER_PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredMigrationMarker;
  } catch {
    return null;
  }
}

export function saveMigrationMarker(report: MigrationReport): void {
  if (!hasLocalStorage() || !report.userId || !report.allVerified) return;
  try {
    const totalMigrated = report.items.reduce((sum, item) => sum + item.localCount, 0);
    const marker: StoredMigrationMarker = {
      userId: report.userId,
      migratedAt: report.executedAt,
      allVerified: report.allVerified,
      totalMigrated,
    };
    window.localStorage.setItem(
      `${MIGRATION_MARKER_PREFIX}${report.userId}`,
      JSON.stringify(marker)
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Ejecuta una migración segura, verificable e idempotente de LocalStorage -> Supabase.
 *
 * Garantías:
 * 1. Usa UPSERT en estricto orden de llaves foráneas (re-ejecutar nunca crea duplicados).
 * 2. NUNCA elimina ni modifica los datos locales originales en LocalStorage.
 * 3. Verifica post-migración leyendo el conteo real en Supabase para cada entidad.
 */
export async function migrateLocalToSupabase(params: {
  userId: string;
  localSnapshot: BalanceDataState;
  strategy?: 'merge' | 'replace_cloud';
  adapter?: SupabaseBalanceAdapter;
}): Promise<MigrationReport> {
  const { userId, localSnapshot, strategy = 'merge' } = params;
  const adapter = params.adapter ?? new SupabaseBalanceAdapter();
  const executedAt = new Date().toISOString();
  const localCounts = countStateEntities(localSnapshot);

  // Captura de verificación: comprobar que MASTER_STORAGE_KEY permanece intacto antes/después
  const beforeRaw = hasLocalStorage()
    ? window.localStorage.getItem(MASTER_STORAGE_KEY)
    : null;

  try {
    await adapter.saveFullState(userId, localSnapshot);
    const cloudCounts = await adapter.getCloudCounts(userId);

    const items: MigrationVerificationItem[] = ENTITY_LABELS.map(({ key, label }) => {
      const localCount = localCounts[key];
      const cloudCount = cloudCounts[key];
      // En modo merge idempotente, la nube puede tener >= registros que local si ya había datos previos
      const verified = cloudCount >= localCount;
      return {
        key,
        label,
        localCount,
        cloudCount,
        verified,
      };
    });

    const allVerified = items.every((item) => item.verified);
    const afterRaw = hasLocalStorage()
      ? window.localStorage.getItem(MASTER_STORAGE_KEY)
      : null;
    const localPreserved = beforeRaw === afterRaw;

    const report: MigrationReport = {
      ok: true,
      allVerified,
      userId,
      strategy,
      executedAt,
      localPreserved,
      items,
    };

    if (allVerified) {
      saveMigrationMarker(report);
    }

    return report;
  } catch (err) {
    const afterRaw = hasLocalStorage()
      ? window.localStorage.getItem(MASTER_STORAGE_KEY)
      : null;
    return {
      ok: false,
      allVerified: false,
      userId,
      strategy,
      executedAt,
      localPreserved: beforeRaw === afterRaw,
      items: ENTITY_LABELS.map(({ key, label }) => ({
        key,
        label,
        localCount: localCounts[key],
        cloudCount: 0,
        verified: false,
      })),
      error: sanitizeSupabaseError(err, 'No se pudo completar la migración'),
    };
  }
}
