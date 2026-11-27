import {
  INITIAL_ACTIVITY,
  INITIAL_COMMITMENTS,
  INITIAL_ENERGY,
  INITIAL_EVOLUTION,
  INITIAL_FINANCE_ACCOUNTS,
  INITIAL_FINANCE_DEBTS,
  INITIAL_FINANCE_MOVEMENTS,
  INITIAL_INTENTIONS,
  INITIAL_LIBRARY,
  INITIAL_PREFERENCES,
  INITIAL_SPACES,
} from '../../data/mockData';
import {
  PrivacyMemoryPreferences,
  SheetsConnectionMetadata,
  UserPreferences,
} from '../../types/balance';
import { formatCurrentDateMeta } from '../../utils/moodAnalytics';
import { DEFAULT_RELATIONSHIP_CATEGORIES } from '../../utils/relationalIntelligence';
import {
  BalanceDataState,
  BalanceEntityKey,
  BalanceStorageAdapter,
  StorageHealthInfo,
} from './types';

export const STORAGE_SCHEMA_VERSION = 3;
export const MASTER_STORAGE_KEY = 'balance_os_store_v3';
const LAST_SAVED_KEY = 'balance_os_store_v3_last_saved';
export const LEGACY_SHEETS_CONNECTION_KEY = 'balance_os_v2_sheets_db_connection';

export const DEFAULT_PRIVACY_PREFERENCES: PrivacyMemoryPreferences = {
  allowAiMemory: true,
  allowAutoDiary: true,
  allowRelationalMemory: true,
  allowFinancialCapture: true,
  includeWellbeingContext: true,
};

export const DEFAULT_PAYMENT_METHODS = [
  'Bancolombia',
  'Nequi',
  'Daviplata',
  'Nu',
  'Efectivo',
  'Tarjeta de crédito',
  'Caja Magia Pastelera',
];

function hasLocalStorage(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.localStorage !== 'undefined'
  );
}

function safeReadJson<T>(key: string, fallback: T): T {
  if (!hasLocalStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function createDefaultBalanceState(): BalanceDataState {
  const defaultPrefs: UserPreferences = {
    ...INITIAL_PREFERENCES,
    privacy: { ...DEFAULT_PRIVACY_PREFERENCES },
  };

  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    preferences: defaultPrefs,
    energy: { ...INITIAL_ENERGY },
    hasWellbeingCheckIn: false,
    lastCheckInDateKey: null,
    spaces: INITIAL_SPACES.map((s) => ({ ...s, objectives: [...s.objectives] })),
    intentions: INITIAL_INTENTIONS.map((i) => ({ ...i })),
    commitments: [...INITIAL_COMMITMENTS],
    evolution: [...INITIAL_EVOLUTION],
    diary: [],
    goals: [],
    conversations: [],
    aiMemories: [],
    movements: [...INITIAL_FINANCE_MOVEMENTS],
    financeAccounts: INITIAL_FINANCE_ACCOUNTS.map((a) => ({ ...a })),
    financeDebts: INITIAL_FINANCE_DEBTS.map((d) => ({ ...d })),
    customFinanceCategories: [],
    categorySpaceOverrides: {},
    paymentMethods: [...DEFAULT_PAYMENT_METHODS],
    sheetsConnection: null,
    library: INITIAL_LIBRARY.map((l) => ({ ...l, origin: l.origin ?? 'ia' })),
    activity: [...INITIAL_ACTIVITY],
    relationshipPeople: [],
    relationshipInteractions: [],
    relationshipCategories: [...DEFAULT_RELATIONSHIP_CATEGORIES],
  };
}

/**
 * Lee y unifica datos existentes de claves dispersas v1/v2/v3 hacia el almacén unificado
 * sin eliminar las claves originales.
 */
function migrateFromLegacyKeys(): BalanceDataState {
  const base = createDefaultBalanceState();
  const legacyPrefs = safeReadJson<UserPreferences>(
    'balance_os_v2_preferences',
    base.preferences
  );

  return {
    ...base,
    preferences: {
      ...base.preferences,
      ...legacyPrefs,
      privacy: {
        ...DEFAULT_PRIVACY_PREFERENCES,
        ...(legacyPrefs.privacy ?? {}),
      },
    },
    spaces: safeReadJson('balance_os_v2_spaces', base.spaces),
    intentions: safeReadJson('balance_os_v2_intentions', base.intentions),
    activity: safeReadJson('balance_os_v2_activity', base.activity),
    commitments: safeReadJson('balance_os_v2_commitments', base.commitments),
    evolution: safeReadJson('balance_os_evolution_v1', base.evolution),
    movements: safeReadJson('balance_os_v2_movements', base.movements),
    library: safeReadJson('balance_os_v2_library', base.library),
    diary: safeReadJson('balance_os_v2_diary', base.diary),
    relationshipPeople: safeReadJson('balance_os_v2_rel_people', base.relationshipPeople),
    relationshipInteractions: safeReadJson(
      'balance_os_v2_rel_interactions',
      base.relationshipInteractions
    ),
    relationshipCategories: safeReadJson(
      'balance_os_v2_rel_categories',
      base.relationshipCategories
    ),
    financeAccounts: safeReadJson('balance_os_v3_finance_accounts', base.financeAccounts),
    financeDebts: safeReadJson('balance_os_v3_finance_debts', base.financeDebts),
    customFinanceCategories: safeReadJson(
      'balance_os_v3_custom_finance_categories',
      base.customFinanceCategories
    ),
    categorySpaceOverrides: safeReadJson(
      'balance_os_v3_category_space_map',
      base.categorySpaceOverrides
    ),
    paymentMethods: safeReadJson(
      'balance_os_v2_finance_payment_methods',
      base.paymentMethods
    ),
    sheetsConnection: safeReadJson<SheetsConnectionMetadata | null>(
      LEGACY_SHEETS_CONNECTION_KEY,
      null
    ),
  };
}

export class LocalStorageBalanceAdapter implements BalanceStorageAdapter {
  readonly providerName = 'localStorage' as const;

  hasPersistedSnapshot(): boolean {
    if (!hasLocalStorage()) return false;
    try {
      return Boolean(window.localStorage.getItem(MASTER_STORAGE_KEY));
    } catch {
      return false;
    }
  }

  /**
   * Lee el snapshot local actual sin escribir ni modificar LocalStorage.
   * Útil para inspección y migración segura hacia Supabase.
   */
  readSnapshotReadOnly(): BalanceDataState {
    const defaults = createDefaultBalanceState();
    if (!hasLocalStorage()) return defaults;
    try {
      const raw = window.localStorage.getItem(MASTER_STORAGE_KEY);
      if (!raw) {
        return migrateFromLegacyKeys();
      }
      const parsed = JSON.parse(raw) as Partial<BalanceDataState>;
      const todayKey = formatCurrentDateMeta().dateKey;
      const sameDayCheckIn =
        Boolean(parsed.hasWellbeingCheckIn) && parsed.lastCheckInDateKey === todayKey;
      const fallbackSheets =
        parsed.sheetsConnection !== undefined
          ? parsed.sheetsConnection
          : safeReadJson<SheetsConnectionMetadata | null>(LEGACY_SHEETS_CONNECTION_KEY, null);

      return {
        ...defaults,
        ...parsed,
        schemaVersion: STORAGE_SCHEMA_VERSION,
        preferences: {
          ...defaults.preferences,
          ...(parsed.preferences ?? {}),
          privacy: {
            ...DEFAULT_PRIVACY_PREFERENCES,
            ...(parsed.preferences?.privacy ?? {}),
          },
        },
        sheetsConnection: fallbackSheets ?? null,
        energy: sameDayCheckIn && parsed.energy ? parsed.energy : defaults.energy,
        hasWellbeingCheckIn: sameDayCheckIn,
        lastCheckInDateKey: sameDayCheckIn ? todayKey : parsed.lastCheckInDateKey ?? null,
      };
    } catch {
      return defaults;
    }
  }

  loadState(): BalanceDataState {
    const defaults = createDefaultBalanceState();
    if (!hasLocalStorage()) return defaults;
    try {
      const raw = window.localStorage.getItem(MASTER_STORAGE_KEY);
      if (!raw) {
        const migrated = migrateFromLegacyKeys();
        this.saveState(migrated);
        return migrated;
      }

      return this.readSnapshotReadOnly();
    } catch {
      return defaults;
    }
  }

  saveState(state: BalanceDataState): void {
    if (!hasLocalStorage()) return;
    try {
      const payload: BalanceDataState = {
        ...state,
        schemaVersion: STORAGE_SCHEMA_VERSION,
      };
      window.localStorage.setItem(MASTER_STORAGE_KEY, JSON.stringify(payload));
      window.localStorage.setItem(LAST_SAVED_KEY, new Date().toISOString());
    } catch {
      // Ignore storage quota/privacy mode errors safely
    }
  }

  saveEntity<K extends BalanceEntityKey>(key: K, value: BalanceDataState[K]): void {
    const current = this.loadState();
    this.saveState({
      ...current,
      [key]: value,
    });
  }

  exportBackupJson(state: BalanceDataState): string {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'BALANCE OS',
        schemaVersion: STORAGE_SCHEMA_VERSION,
        data: state,
      },
      null,
      2
    );
  }

  clearAll(): BalanceDataState {
    const legacyKeys = [
      MASTER_STORAGE_KEY,
      LAST_SAVED_KEY,
      LEGACY_SHEETS_CONNECTION_KEY,
      'balance_os_v2_preferences',
      'balance_os_v2_spaces',
      'balance_os_v2_intentions',
      'balance_os_v2_activity',
      'balance_os_v2_commitments',
      'balance_os_evolution_v1',
      'balance_os_v2_movements',
      'balance_os_v2_library',
      'balance_os_v2_diary',
      'balance_os_v2_rel_people',
      'balance_os_v2_rel_interactions',
      'balance_os_v2_rel_categories',
      'balance_os_v3_finance_accounts',
      'balance_os_v3_finance_debts',
      'balance_os_v3_custom_finance_categories',
      'balance_os_v3_category_space_map',
      'balance_os_v2_finance_payment_methods',
      'balance_os_v2_authorized_accounts',
    ];
    if (hasLocalStorage()) {
      try {
        legacyKeys.forEach((k) => window.localStorage.removeItem(k));
      } catch {
        // Ignore
      }
    }
    const fresh = createDefaultBalanceState();
    this.saveState(fresh);
    return fresh;
  }

  getHealthInfo(): StorageHealthInfo {
    if (!hasLocalStorage()) {
      return {
        provider: 'localStorage',
        schemaVersion: STORAGE_SCHEMA_VERSION,
        approxBytes: 0,
        lastSavedAt: null,
      };
    }
    try {
      const raw = window.localStorage.getItem(MASTER_STORAGE_KEY) ?? '';
      const lastSavedAt = window.localStorage.getItem(LAST_SAVED_KEY);
      return {
        provider: 'localStorage',
        schemaVersion: STORAGE_SCHEMA_VERSION,
        approxBytes: new Blob([raw]).size,
        lastSavedAt,
      };
    } catch {
      return {
        provider: 'localStorage',
        schemaVersion: STORAGE_SCHEMA_VERSION,
        approxBytes: 0,
        lastSavedAt: null,
      };
    }
  }
}
