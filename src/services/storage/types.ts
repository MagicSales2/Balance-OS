import {
  ActivityEntry,
  AiMemoryRecord,
  Commitment,
  CustomFinanceCategoryConfig,
  DailyIntention,
  DiaryEntry,
  EnergyState,
  EvolutionPoint,
  FinanceAccount,
  FinanceDebt,
  FinanceMovement,
  LibraryEntry,
  LifeSpace,
  PersonalGoal,
  RelationshipInteraction,
  RelationshipPerson,
  SheetsConnectionMetadata,
  StoredConversationTurn,
  UserPreferences,
} from '../../types/balance';

/**
 * Snapshot canónico de todas las entidades de dominio de Balance OS.
 * Diseñado para desacoplar la interfaz del mecanismo de persistencia
 * (Supabase como fuente principal + LocalStorage como caché y respaldo offline).
 */
export interface BalanceDataState {
  schemaVersion: number;
  preferences: UserPreferences;
  energy: EnergyState;
  hasWellbeingCheckIn: boolean;
  lastCheckInDateKey: string | null;
  spaces: LifeSpace[];
  intentions: DailyIntention[];
  commitments: Commitment[];
  evolution: EvolutionPoint[];
  diary: DiaryEntry[];
  goals: PersonalGoal[];
  conversations: StoredConversationTurn[];
  aiMemories: AiMemoryRecord[];
  movements: FinanceMovement[];
  financeAccounts: FinanceAccount[];
  financeDebts: FinanceDebt[];
  customFinanceCategories: CustomFinanceCategoryConfig[];
  categorySpaceOverrides: Record<string, string>;
  paymentMethods: string[];
  sheetsConnection: SheetsConnectionMetadata | null;
  library: LibraryEntry[];
  activity: ActivityEntry[];
  relationshipPeople: RelationshipPerson[];
  relationshipInteractions: RelationshipInteraction[];
  relationshipCategories: string[];
}

export type BalanceEntityKey = keyof Omit<BalanceDataState, 'schemaVersion'>;

export interface StorageHealthInfo {
  provider: 'localStorage' | 'supabase';
  schemaVersion: number;
  approxBytes: number;
  lastSavedAt: string | null;
}

export interface EntityCountSummary {
  spaces: number;
  intentions: number;
  commitments: number;
  goals: number;
  evolution: number;
  diary: number;
  conversations: number;
  aiMemories: number;
  financeCategories: number;
  financeAccounts: number;
  financeDebts: number;
  movements: number;
  library: number;
  activity: number;
  relationshipPeople: number;
  relationshipInteractions: number;
}

export interface MigrationVerificationItem {
  key: keyof EntityCountSummary;
  label: string;
  localCount: number;
  cloudCount: number;
  verified: boolean;
}

export interface MigrationReport {
  ok: boolean;
  allVerified: boolean;
  userId: string;
  strategy: 'merge' | 'replace_cloud';
  executedAt: string;
  localPreserved: boolean;
  items: MigrationVerificationItem[];
  error?: string;
}

/**
 * Contrato genérico de almacenamiento local síncrono.
 */
export interface BalanceStorageAdapter {
  readonly providerName: 'localStorage' | 'supabase';
  loadState(): BalanceDataState;
  saveState(state: BalanceDataState): void;
  saveEntity<K extends BalanceEntityKey>(key: K, value: BalanceDataState[K]): void;
  exportBackupJson(state: BalanceDataState): string;
  clearAll(): BalanceDataState;
  getHealthInfo(): StorageHealthInfo;
}
