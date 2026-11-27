import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Landmark,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AccentTone,
  CustomFinanceCategoryConfig,
  FinanceAccount,
  FinanceCategory,
  FinanceDebt,
  FinanceMovement,
  LifeSpace,
  SheetsConnectionMetadata,
  UserPreferences,
} from '../../types/balance';
import {
  clearCachedAccessToken,
  getAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleWorkspaceAuth,
} from '../../services/googleWorkspaceAuth';
import {
  mergeMovementsWithoutDuplicates,
  pullAccountsFromSheet,
  pullDebtsFromSheet,
  pullMovementsFromSheetDatabase,
  pushAccountsToSheet,
  pushDebtsToSheet,
  pushMovementsToSheetDatabase,
  reconcilePulledSheetMovements,
  SheetsAuthExpiredError,
} from '../../utils/googleSheetsFinance';
import { Modal } from '../ui/Modal';
import { TONE_STYLES } from '../ui/SpaceIcon';
import {
  GoogleSheetsSyncModal,
  SheetDatabaseConnection,
} from './GoogleSheetsFinancePanel';

interface FinancesViewProps {
  categories: FinanceCategory[];
  movements: FinanceMovement[];
  accounts: FinanceAccount[];
  debts: FinanceDebt[];
  customCategories: CustomFinanceCategoryConfig[];
  categorySpaceOverrides: Record<string, string>;
  paymentMethods: string[];
  spaces: LifeSpace[];
  currency: UserPreferences['currency'];
  onAddMovement: (movement: FinanceMovement) => void;
  onUpdateMovement: (movement: FinanceMovement) => void;
  onDeleteMovement: (id: string) => void;
  onReplaceMovements: (movements: FinanceMovement[]) => void;
  onUpdateAccounts: (accounts: FinanceAccount[]) => void;
  onUpdateDebts: (debts: FinanceDebt[]) => void;
  onUpdateCustomCategories: (cats: CustomFinanceCategoryConfig[]) => void;
  onUpdateCategorySpaceOverrides: (overrides: Record<string, string>) => void;
  onUpdatePaymentMethods: (methods: string[]) => void;
  sheetsConnection?: SheetsConnectionMetadata | null;
  onUpdateSheetsConnection?: (conn: SheetsConnectionMetadata | null) => void;
}

const SHEET_DB_CONNECTION_KEY = 'balance_os_v2_sheets_db_connection';

const TONE_HEX: Record<AccentTone, string> = {
  petrol: '#135D66',
  sage: '#5E8371',
  lavender: '#6C648B',
  slate: '#52605E',
  sand: '#B08A54',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson<T>(key: string, value: T | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage errors
  }
}

function formatMoney(amount: number, currency: UserPreferences['currency']): string {
  if (currency === 'EUR') {
    return `${amount.toLocaleString('es-ES')} €`;
  }
  if (currency === 'COP') {
    return `$${amount.toLocaleString('es-CO')} COP`;
  }
  return `$${amount.toLocaleString('es-ES')}`;
}

function todayFormatted(): string {
  return new Date().toLocaleDateString('es-CO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function inferSpaceForCategoryName(catName: string, spaces: LifeSpace[]): string {
  const norm = catName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (
    /(materia prima|magia|pastel|empaque|insumo|domicilio|logistica|pauta|meta|publicidad|nomina|negocio|trabajo)/.test(
      norm
    )
  ) {
    return spaces.find((s) => s.id === 'trabajo')?.name ?? 'Trabajo y negocio';
  }
  if (/(proyecto|software|ia|ai|hosting|app|herramienta|automatiz)/.test(norm)) {
    return spaces.find((s) => s.id === 'proyectos')?.name ?? 'Proyectos';
  }
  if (/(mercado|aliment|salud|gym|bienestar|transporte|medico|cuidado)/.test(norm)) {
    return spaces.find((s) => s.id === 'bienestar')?.name ?? 'Bienestar';
  }
  if (/(educacion|curso|libro|icetex|universidad|formacion)/.test(norm)) {
    return spaces.find((s) => s.id === 'desarrollo')?.name ?? 'Desarrollo personal';
  }
  if (/(salida|disfrute|viaje|cine|restaurante|entretenimiento|ocio)/.test(norm)) {
    return spaces.find((s) => s.id === 'vida-disfrute')?.name ?? 'Vida y disfrute';
  }
  if (/(regalo|social|amigo|pareja|relacion)/.test(norm)) {
    return spaces.find((s) => s.id === 'relaciones')?.name ?? 'Relaciones y conexiones';
  }
  return spaces.find((s) => s.id === 'finanzas')?.name ?? 'Finanzas';
}

function currentMonthYearLabel(): string {
  const raw = new Date().toLocaleDateString('es-CO', {
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function FinancesView({
  categories,
  movements,
  accounts,
  debts,
  customCategories,
  categorySpaceOverrides,
  paymentMethods: extraPaymentMethods,
  spaces,
  currency,
  onAddMovement,
  onUpdateMovement,
  onDeleteMovement,
  onReplaceMovements,
  onUpdateAccounts,
  onUpdateDebts,
  onUpdateCustomCategories,
  onUpdateCategorySpaceOverrides,
  onUpdatePaymentMethods,
  sheetsConnection,
  onUpdateSheetsConnection,
}: FinancesViewProps) {
  const [filterType, setFilterType] = useState<'todos' | 'ingreso' | 'gasto'>('todos');
  const [breakdownView, setBreakdownView] = useState<'espacio' | 'categoria'>('espacio');

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMovementId, setEditingMovementId] = useState<string | null>(null);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);

  // Account Modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [accName, setAccName] = useState('');
  const [accBalance, setAccBalance] = useState('');
  const [accSavingsStart, setAccSavingsStart] = useState('');
  const [accKind, setAccKind] = useState<FinanceAccount['kind']>('banco');

  // Debt Modal & Abono Modal
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebtId, setEditingDebtId] = useState<string | null>(null);
  const [debtName, setDebtName] = useState('');
  const [debtOwed, setDebtOwed] = useState('');
  const [debtMonthly, setDebtMonthly] = useState('');
  const [debtDueDay, setDebtDueDay] = useState('');
  const [debtSpace, setDebtSpace] = useState('Finanzas');

  const [abonoDebt, setAbonoDebt] = useState<FinanceDebt | null>(null);
  const [abonoAmount, setAbonoAmount] = useState('');
  const [abonoMethod, setAbonoMethod] = useState('Bancolombia');

  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategorySpace, setNewCategorySpace] = useState(
    spaces[0]?.name ?? 'Trabajo y negocio'
  );

  const [addingMethod, setAddingMethod] = useState(false);
  const [newMethodName, setNewMethodName] = useState('');

  const allPaymentMethods = useMemo(() => {
    const set = new Set<string>();
    accounts.forEach((a) => set.add(a.name));
    extraPaymentMethods.forEach((m) => set.add(m));
    return Array.from(set);
  }, [accounts, extraPaymentMethods]);

  // Movement form fields
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'ingreso' | 'gasto'>('gasto');
  const [dateInput, setDateInput] = useState(todayFormatted);
  const [category, setCategory] = useState(
    categories[0]?.name ?? 'Materia prima (Magia Pastelera)'
  );
  const [paymentMethod, setPaymentMethod] = useState('Bancolombia');
  const [spaceName, setSpaceName] = useState('Trabajo y negocio');
  const [autoAdjustAccount, setAutoAdjustAccount] = useState(true);

  // Google Sheets 2-way database sync state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [connection, setConnection] = useState<SheetDatabaseConnection | null>(() =>
    sheetsConnection !== undefined
      ? sheetsConnection
      : loadJson<SheetDatabaseConnection | null>(SHEET_DB_CONNECTION_KEY, null)
  );
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);

  const isSyncingRef = useRef(false);

  useEffect(() => {
    if (sheetsConnection !== undefined) {
      setConnection(sheetsConnection);
    }
  }, [sheetsConnection]);

  useEffect(() => {
    const unsubscribe = initGoogleWorkspaceAuth((user, tokenReady) => {
      setGoogleUser(user);
      setHasToken(tokenReady);
    });
    return unsubscribe;
  }, []);

  const persistAccounts = useCallback(
    (next: FinanceAccount[]) => {
      onUpdateAccounts(next);
    },
    [onUpdateAccounts]
  );

  const persistDebts = useCallback(
    (next: FinanceDebt[]) => {
      onUpdateDebts(next);
    },
    [onUpdateDebts]
  );

  const persistConnection = useCallback(
    (next: SheetDatabaseConnection | null) => {
      setConnection(next);
      saveJson(SHEET_DB_CONNECTION_KEY, next);
      onUpdateSheetsConnection?.(next);
    },
    [onUpdateSheetsConnection]
  );

  // Push movements (+ Cuentas & Deudas if those tabs exist in the connected spreadsheet)
  const syncPushAllToSheet = useCallback(
    async (
      payload: {
        nextMovements?: FinanceMovement[];
        nextAccounts?: FinanceAccount[];
        nextDebts?: FinanceDebt[];
      },
      activeConn = connection
    ) => {
      if (!activeConn?.authorizedLiveSync) return;
      const token = getAccessToken();
      if (!token) return;

      isSyncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        if (payload.nextMovements) {
          await pushMovementsToSheetDatabase(
            activeConn.spreadsheetId,
            activeConn.sheetName,
            token,
            payload.nextMovements
          );
        }
        if (payload.nextAccounts && activeConn.sheetNames.includes('Cuentas')) {
          await pushAccountsToSheet(
            activeConn.spreadsheetId,
            'Cuentas',
            token,
            payload.nextAccounts
          );
        }
        if (payload.nextDebts && activeConn.sheetNames.includes('Deudas')) {
          await pushDebtsToSheet(
            activeConn.spreadsheetId,
            'Deudas',
            token,
            payload.nextDebts
          );
        }
        persistConnection({
          ...activeConn,
          lastSyncedAt: nowTimeLabel(),
        });
        setSyncStatus('idle');
      } catch (err) {
        if (err instanceof SheetsAuthExpiredError) {
          clearCachedAccessToken();
          setHasToken(false);
        }
        setSyncStatus('error');
        setSyncError(
          err instanceof Error ? err.message : 'No se pudo actualizar Google Sheets.'
        );
      } finally {
        isSyncingRef.current = false;
      }
    },
    [connection, persistConnection]
  );

  const syncPullAllFromSheet = useCallback(
    async (activeConn = connection) => {
      if (!activeConn?.authorizedLiveSync || isSyncingRef.current) return;
      const token = getAccessToken();
      if (!token) return;

      isSyncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const pulled = await pullMovementsFromSheetDatabase(
          activeConn.spreadsheetId,
          activeConn.sheetName,
          token
        );
        const reconciled = reconcilePulledSheetMovements(movements, pulled.movements);
        onReplaceMovements(reconciled);

        if (activeConn.sheetNames.includes('Cuentas')) {
          const pulledAccounts = await pullAccountsFromSheet(
            activeConn.spreadsheetId,
            'Cuentas',
            token
          );
          if (pulledAccounts) {
            persistAccounts(pulledAccounts);
          }
        }

        if (activeConn.sheetNames.includes('Deudas')) {
          const pulledDebts = await pullDebtsFromSheet(
            activeConn.spreadsheetId,
            'Deudas',
            token
          );
          if (pulledDebts) {
            persistDebts(pulledDebts);
          }
        }

        persistConnection({
          ...activeConn,
          lastSyncedAt: nowTimeLabel(),
        });
        setSyncStatus('idle');
      } catch (err) {
        if (err instanceof SheetsAuthExpiredError) {
          clearCachedAccessToken();
          setHasToken(false);
        }
        setSyncStatus('error');
        setSyncError(
          err instanceof Error ? err.message : 'No se pudo leer desde Google Sheets.'
        );
      } finally {
        isSyncingRef.current = false;
      }
    },
    [connection, movements, onReplaceMovements, persistAccounts, persistDebts, persistConnection]
  );

  useEffect(() => {
    if (!connection?.authorizedLiveSync || !hasToken) return;
    const handleFocus = () => {
      void syncPullAllFromSheet();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [connection?.authorizedLiveSync, hasToken, syncPullAllFromSheet]);

  const handleSignIn = async (): Promise<string | null> => {
    setAuthLoading(true);
    setSyncError(null);
    try {
      const { user, accessToken } = await googleSignIn();
      setGoogleUser(user);
      setHasToken(Boolean(accessToken));
      if (connection?.authorizedLiveSync) {
        await syncPullAllFromSheet(connection);
      }
      return accessToken;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo conectar con Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setSyncError(msg);
      }
      return null;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await googleSignOut();
    setGoogleUser(null);
    setHasToken(false);
  };

  const handleAuthorizeConnection = async (
    conn: SheetDatabaseConnection,
    sheetMovements: FinanceMovement[],
    strategy: 'use_sheet' | 'push_local' | 'merge'
  ) => {
    const stamped: SheetDatabaseConnection = {
      ...conn,
      authorizedLiveSync: true,
      lastSyncedAt: nowTimeLabel(),
    };
    persistConnection(stamped);

    if (strategy === 'use_sheet') {
      const reconciled = reconcilePulledSheetMovements(movements, sheetMovements);
      onReplaceMovements(reconciled);
      return;
    }

    if (strategy === 'push_local') {
      await syncPushAllToSheet(
        { nextMovements: movements, nextAccounts: accounts, nextDebts: debts },
        stamped
      );
      return;
    }

    const merged = mergeMovementsWithoutDuplicates(movements, sheetMovements);
    onReplaceMovements(merged);
    await syncPushAllToSheet(
      { nextMovements: merged, nextAccounts: accounts, nextDebts: debts },
      stamped
    );
  };

  const handleDisconnectSheet = () => {
    persistConnection(null);
    setSyncError(null);
    setSyncStatus('idle');
  };

  // --- Financial KPIs ---
  const totalIncome = movements
    .filter((m) => m.type === 'ingreso')
    .reduce((acc, m) => acc + m.amount, 0);
  const totalExpenses = movements
    .filter((m) => m.type === 'gasto')
    .reduce((acc, m) => acc + m.amount, 0);
  const monthlyBalance = totalIncome - totalExpenses;

  const totalAccountsBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const totalAccountsStart = accounts.reduce((s, a) => s + a.savingsStart, 0);
  const totalDebtsOwed = debts.reduce((s, d) => s + d.totalOwed, 0);
  const totalMonthlyDebtQuota = debts.reduce((s, d) => s + d.monthlyPayment, 0);

  // --- Categories with Space Linking & Investment % ---
  const categoryCatalog = useMemo(() => {
    const tones: AccentTone[] = ['petrol', 'sage', 'lavender', 'sand', 'slate'];
    const map = new Map<
      string,
      { id: string; name: string; linkedSpaceName: string; tone: AccentTone; isCustom: boolean }
    >();

    categories.forEach((c) => {
      const overrideSpace = categorySpaceOverrides[c.name];
      const linked =
        overrideSpace || c.linkedSpaceName || inferSpaceForCategoryName(c.name, spaces);
      const matchedSpace = spaces.find((s) => s.name === linked);
      map.set(c.name.toLowerCase(), {
        id: c.id,
        name: c.name,
        linkedSpaceName: linked,
        tone: matchedSpace?.tone ?? c.tone,
        isCustom: false,
      });
    });

    customCategories.forEach((c, idx) => {
      if (map.has(c.name.toLowerCase())) return;
      const overrideSpace = categorySpaceOverrides[c.name];
      const linked = overrideSpace || c.linkedSpaceName;
      const matchedSpace = spaces.find((s) => s.name === linked);
      map.set(c.name.toLowerCase(), {
        id: `custom-cat-${idx}-${c.name}`,
        name: c.name,
        linkedSpaceName: linked,
        tone: matchedSpace?.tone ?? c.tone ?? tones[idx % tones.length],
        isCustom: true,
      });
    });

    // Learn any category coming from imported/synced movements
    movements.forEach((m, idx) => {
      if (m.type !== 'gasto' || !m.category.trim()) return;
      const key = m.category.trim().toLowerCase();
      if (map.has(key)) return;
      const linked =
        categorySpaceOverrides[m.category.trim()] ||
        m.spaceName ||
        inferSpaceForCategoryName(m.category.trim(), spaces);
      const matchedSpace = spaces.find((s) => s.name === linked);
      map.set(key, {
        id: `mov-cat-${idx}-${m.category}`,
        name: m.category.trim(),
        linkedSpaceName: linked,
        tone: matchedSpace?.tone ?? tones[idx % tones.length],
        isCustom: true,
      });
    });

    return Array.from(map.values());
  }, [categories, customCategories, categorySpaceOverrides, movements, spaces]);

  const categoryStats = useMemo(() => {
    const items = categoryCatalog.map((cat) => {
      const spent = movements
        .filter(
          (m) =>
            m.type === 'gasto' && m.category.toLowerCase() === cat.name.toLowerCase()
        )
        .reduce((sum, m) => sum + m.amount, 0);
      const pct = totalExpenses > 0 ? Math.round((spent / totalExpenses) * 100) : 0;
      return {
        ...cat,
        spent,
        pct,
      };
    });

    return items.sort((a, b) => b.spent - a.spent);
  }, [categoryCatalog, movements, totalExpenses]);

  const spaceInvestmentStats = useMemo(() => {
    const catSpaceLookup = new Map(
      categoryCatalog.map((c) => [c.name.toLowerCase(), c.linkedSpaceName])
    );

    const bySpace = new Map<
      string,
      {
        spaceName: string;
        tone: AccentTone;
        spent: number;
        categories: Map<string, number>;
      }
    >();

    spaces.forEach((sp) => {
      bySpace.set(sp.name, {
        spaceName: sp.name,
        tone: sp.tone,
        spent: 0,
        categories: new Map(),
      });
    });

    movements
      .filter((m) => m.type === 'gasto')
      .forEach((m) => {
        const mappedSpace =
          catSpaceLookup.get(m.category.toLowerCase()) ||
          m.spaceName ||
          inferSpaceForCategoryName(m.category, spaces);
        if (!bySpace.has(mappedSpace)) {
          bySpace.set(mappedSpace, {
            spaceName: mappedSpace,
            tone: 'slate',
            spent: 0,
            categories: new Map(),
          });
        }
        const entry = bySpace.get(mappedSpace)!;
        entry.spent += m.amount;
        entry.categories.set(
          m.category,
          (entry.categories.get(m.category) ?? 0) + m.amount
        );
      });

    return Array.from(bySpace.values())
      .map((item) => ({
        ...item,
        pct: totalExpenses > 0 ? Math.round((item.spent / totalExpenses) * 100) : 0,
        topCategories: Array.from(item.categories.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([name, val]) => ({ name, val })),
      }))
      .sort((a, b) => b.spent - a.spent);
  }, [categoryCatalog, movements, spaces, totalExpenses]);

  const filteredMovements =
    filterType === 'todos' ? movements : movements.filter((m) => m.type === filterType);

  // --- Category Handlers ---
  const handleAddCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    if (!categoryCatalog.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      const matchedSpace = spaces.find((s) => s.name === newCategorySpace);
      const next: CustomFinanceCategoryConfig[] = [
        ...customCategories,
        {
          name: clean,
          linkedSpaceName: newCategorySpace,
          tone: matchedSpace?.tone ?? 'petrol',
        },
      ];
      onUpdateCustomCategories(next);
    }
    setNewCategoryName('');
    setAddingCategory(false);
  };

  const handleUpdateCategorySpace = (catName: string, nextSpace: string) => {
    const nextOverrides = { ...categorySpaceOverrides, [catName]: nextSpace };
    onUpdateCategorySpaceOverrides(nextOverrides);
  };

  const handleRemoveCustomCategory = (name: string) => {
    const next = customCategories.filter((c) => c.name !== name);
    onUpdateCustomCategories(next);
  };

  // --- Account CRUD ---
  const openNewAccountModal = () => {
    setEditingAccountId(null);
    setAccName('');
    setAccBalance('0');
    setAccSavingsStart('0');
    setAccKind('banco');
    setAccountModalOpen(true);
  };

  const openEditAccountModal = (acc: FinanceAccount) => {
    setEditingAccountId(acc.id);
    setAccName(acc.name);
    setAccBalance(String(acc.balance));
    setAccSavingsStart(String(acc.savingsStart));
    setAccKind(acc.kind);
    setAccountModalOpen(true);
  };

  const handleSubmitAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const balanceNum = Math.round(Number(accBalance) || 0);
    const startNum = Math.round(Number(accSavingsStart) || 0);

    const built: FinanceAccount = {
      id: editingAccountId ?? `acc-${Date.now()}`,
      name: accName.trim(),
      balance: balanceNum,
      savingsStart: startNum,
      kind: accKind,
    };

    const next = editingAccountId
      ? accounts.map((a) => (a.id === built.id ? built : a))
      : [...accounts, built];

    persistAccounts(next);
    setAccountModalOpen(false);
    if (connection?.authorizedLiveSync && hasToken) {
      void syncPushAllToSheet({ nextAccounts: next });
    }
  };

  const handleDeleteAccount = (id: string) => {
    const next = accounts.filter((a) => a.id !== id);
    persistAccounts(next);
    if (connection?.authorizedLiveSync && hasToken) {
      void syncPushAllToSheet({ nextAccounts: next });
    }
  };

  // --- Debt CRUD & Abono ---
  const openNewDebtModal = () => {
    setEditingDebtId(null);
    setDebtName('');
    setDebtOwed('0');
    setDebtMonthly('0');
    setDebtDueDay('');
    setDebtSpace('Finanzas');
    setDebtModalOpen(true);
  };

  const openEditDebtModal = (debt: FinanceDebt) => {
    setEditingDebtId(debt.id);
    setDebtName(debt.name);
    setDebtOwed(String(debt.totalOwed));
    setDebtMonthly(String(debt.monthlyPayment));
    setDebtDueDay(debt.dueDay ?? '');
    setDebtSpace(debt.linkedSpaceName || 'Finanzas');
    setDebtModalOpen(true);
  };

  const handleSubmitDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtName.trim()) return;
    const built: FinanceDebt = {
      id: editingDebtId ?? `debt-${Date.now()}`,
      name: debtName.trim(),
      totalOwed: Math.max(0, Math.round(Number(debtOwed) || 0)),
      monthlyPayment: Math.max(0, Math.round(Number(debtMonthly) || 0)),
      dueDay: debtDueDay.trim(),
      linkedSpaceName: debtSpace,
    };

    const next = editingDebtId
      ? debts.map((d) => (d.id === built.id ? built : d))
      : [...debts, built];

    persistDebts(next);
    setDebtModalOpen(false);
    if (connection?.authorizedLiveSync && hasToken) {
      void syncPushAllToSheet({ nextDebts: next });
    }
  };

  const handleDeleteDebt = (id: string) => {
    const next = debts.filter((d) => d.id !== id);
    persistDebts(next);
    if (connection?.authorizedLiveSync && hasToken) {
      void syncPushAllToSheet({ nextDebts: next });
    }
  };

  const openAbonoModal = (debt: FinanceDebt) => {
    setAbonoDebt(debt);
    setAbonoAmount(debt.monthlyPayment > 0 ? String(debt.monthlyPayment) : '');
    setAbonoMethod(accounts[0]?.name ?? 'Bancolombia');
  };

  const handleConfirmAbono = (e: React.FormEvent) => {
    e.preventDefault();
    if (!abonoDebt) return;
    const payVal = Math.round(Number(abonoAmount));
    if (Number.isNaN(payVal) || payVal <= 0) return;

    // 1. Reduce debt balance
    const nextDebts = debts.map((d) =>
      d.id === abonoDebt.id
        ? { ...d, totalOwed: Math.max(0, d.totalOwed - payVal) }
        : d
    );
    persistDebts(nextDebts);

    // 2. Reduce account balance if method matches an active account
    let nextAccounts = accounts;
    const matchedAcc = accounts.find(
      (a) => a.name.toLowerCase() === abonoMethod.toLowerCase()
    );
    if (matchedAcc) {
      nextAccounts = accounts.map((a) =>
        a.id === matchedAcc.id ? { ...a, balance: a.balance - payVal } : a
      );
      persistAccounts(nextAccounts);
    }

    // 3. Create movement
    const movement: FinanceMovement = {
      id: `fm-debt-${Date.now()}`,
      concept: `Abono ${abonoDebt.name}`,
      category: 'Pago de deudas y créditos',
      date: todayFormatted(),
      amount: payVal,
      type: 'gasto',
      spaceName: abonoDebt.linkedSpaceName || 'Finanzas',
      paymentMethod: abonoMethod,
      origin: 'manual',
      createdAt: new Date().toISOString(),
    };
    onAddMovement(movement);
    const nextMovements = [movement, ...movements];

    setAbonoDebt(null);
    setAbonoAmount('');

    if (connection?.authorizedLiveSync && hasToken) {
      void syncPushAllToSheet({
        nextMovements,
        nextAccounts,
        nextDebts,
      });
    }
  };

  // --- Movement Form Handlers ---
  const handleAddPaymentMethod = () => {
    const clean = newMethodName.trim();
    if (!clean) return;
    if (!allPaymentMethods.some((m) => m.toLowerCase() === clean.toLowerCase())) {
      const next = [...extraPaymentMethods, clean];
      onUpdatePaymentMethods(next);
    }
    setPaymentMethod(clean);
    setNewMethodName('');
    setAddingMethod(false);
  };

  const handleCategorySelectionChange = (nextCat: string) => {
    setCategory(nextCat);
    const found = categoryCatalog.find(
      (c) => c.name.toLowerCase() === nextCat.toLowerCase()
    );
    if (found?.linkedSpaceName) {
      setSpaceName(found.linkedSpaceName);
    }
  };

  const openNewMovementModal = () => {
    const defaultCat = categoryCatalog[0]?.name ?? 'Materia prima (Magia Pastelera)';
    const defaultLinkedSpace =
      categoryCatalog[0]?.linkedSpaceName ?? 'Trabajo y negocio';
    setEditingMovementId(null);
    setConcept('');
    setAmount('');
    setType('gasto');
    setDateInput(todayFormatted());
    setCategory(defaultCat);
    setPaymentMethod(allPaymentMethods[0] ?? 'Bancolombia');
    setSpaceName(defaultLinkedSpace);
    setAutoAdjustAccount(true);
    setAddingMethod(false);
    setModalOpen(true);
  };

  const openEditMovementModal = (mov: FinanceMovement) => {
    setEditingMovementId(mov.id);
    setConcept(mov.concept);
    setAmount(String(mov.amount));
    setType(mov.type);
    setDateInput(mov.date);
    setCategory(mov.category);
    setPaymentMethod(mov.paymentMethod || allPaymentMethods[0] || 'Bancolombia');
    setSpaceName(mov.spaceName);
    setAutoAdjustAccount(false);
    setAddingMethod(false);
    setModalOpen(true);
  };

  const handleSubmitMovement = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!concept.trim() || Number.isNaN(numeric) || numeric <= 0) return;

    const rounded = Math.round(numeric);
    const existingMov = editingMovementId
      ? movements.find((m) => m.id === editingMovementId)
      : undefined;
    const built: FinanceMovement = {
      id: editingMovementId ?? `fm-${Date.now()}`,
      concept: concept.trim(),
      category: type === 'ingreso' ? 'Ingresos' : category,
      date: dateInput.trim() || todayFormatted(),
      amount: rounded,
      type,
      spaceName,
      paymentMethod: paymentMethod || 'Sin definir',
      origin: existingMov?.origin ?? 'manual',
      createdAt: existingMov?.createdAt ?? new Date().toISOString(),
    };

    let nextMovements: FinanceMovement[];
    if (editingMovementId) {
      onUpdateMovement(built);
      nextMovements = movements.map((m) => (m.id === built.id ? built : m));
    } else {
      onAddMovement(built);
      nextMovements = [built, ...movements];
    }

    let nextAccounts: FinanceAccount[] | undefined;
    if (!editingMovementId && autoAdjustAccount) {
      const matched = accounts.find(
        (a) => a.name.toLowerCase() === paymentMethod.toLowerCase()
      );
      if (matched) {
        const delta = type === 'ingreso' ? rounded : -rounded;
        nextAccounts = accounts.map((a) =>
          a.id === matched.id ? { ...a, balance: a.balance + delta } : a
        );
        persistAccounts(nextAccounts);
      }
    }

    setModalOpen(false);
    setEditingMovementId(null);

    if (connection?.authorizedLiveSync && hasToken) {
      void syncPushAllToSheet({
        nextMovements,
        nextAccounts,
      });
    }
  };

  const handleDeleteAndSync = (id: string) => {
    onDeleteMovement(id);
    const nextMovements = movements.filter((m) => m.id !== id);
    if (connection?.authorizedLiveSync && hasToken) {
      void syncPushAllToSheet({ nextMovements });
    }
  };

  const isLiveConnected = Boolean(connection?.authorizedLiveSync && hasToken);
  const matchedPaymentAccount = accounts.find(
    (a) => a.name.toLowerCase() === paymentMethod.toLowerCase()
  );

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E5EAE8]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172121]">
            Finanzas
          </h1>
          <p className="text-sm text-[#52605E] mt-1">
            {currentMonthYearLabel()} · Moneda {currency}
            {isLiveConnected && connection && (
              <span className="text-[#135D66]">
                {' '}
                · Sincronizado con {connection.title}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLiveConnected ? (
            <div className="inline-flex items-center rounded-xl border border-[#DCEAE2] bg-[#F3F8F5] overflow-hidden">
              <button
                type="button"
                onClick={() => setSheetsModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#135D66] hover:bg-[#E7F3EC] transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#5E8371]" />
                <span>
                  {syncStatus === 'syncing' ? 'Sincronizando...' : 'Sheets activo'}
                </span>
              </button>
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void syncPullAllFromSheet()}
                title="Sincronizar cambios desde Google Sheets"
                className="px-2.5 py-2 border-l border-[#DCEAE2] text-[#135D66] hover:bg-[#E7F3EC] transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSheetsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#52605E] hover:text-[#135D66] hover:border-[#CFE3E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#135D66]" />
              <span>
                {connection ? 'Reconectar Google Sheets' : 'Conectar Google Sheets'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={openNewMovementModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar movimiento</span>
          </button>
        </div>
      </div>

      {/* Row 1: Core Summary Cards (Ingresos · Gastos · Balance) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5">
          <p className="text-xs text-[#768482]">Ingresos</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#5E8371] tabular-nums font-mono">
            {formatMoney(totalIncome, currency)}
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5">
          <p className="text-xs text-[#768482]">Gastos e inversión</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#172121] tabular-nums font-mono">
            {formatMoney(totalExpenses, currency)}
          </p>
        </div>

        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5">
          <p className="text-xs text-[#768482]">Balance</p>
          <p
            className={`mt-1.5 text-2xl font-semibold tabular-nums font-mono ${
              monthlyBalance >= 0 ? 'text-[#135D66]' : 'text-[#9F4A4A]'
            }`}
          >
            {monthlyBalance > 0 ? '+' : ''}
            {formatMoney(monthlyBalance, currency)}
          </p>
        </div>
      </section>

      {/* Row 2: Cuentas Activas & Deudas */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Cuentas activas */}
        <div className="xl:col-span-6 bg-white border border-[#E5EAE8] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center">
                <Landmark className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#172121]">Cuentas activas</h2>
                <p className="text-[11px] text-[#768482]">
                  Disponible total:{' '}
                  <strong className="font-mono text-[#135D66] tabular-nums">
                    {formatMoney(totalAccountsBalance, currency)}
                  </strong>
                  {totalAccountsStart > 0 && (
                    <span>
                      {' '}
                      · Inicio semana: {formatMoney(totalAccountsStart, currency)}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openNewAccountModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7F8F7] border border-[#E5EAE8] text-xs font-medium text-[#135D66] hover:bg-[#ECF4F5] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cuenta</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {accounts.map((acc) => {
              const delta = acc.balance - acc.savingsStart;
              return (
                <div
                  key={acc.id}
                  className="p-3.5 rounded-xl bg-[#F7F8F7] border border-[#E5EAE8] hover:border-[#CFE3E6] transition-colors group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#52605E] truncate">
                        {acc.name}
                      </p>
                      <p className="text-base font-semibold font-mono text-[#172121] tabular-nums mt-0.5">
                        {formatMoney(acc.balance, currency)}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => openEditAccountModal(acc)}
                        title="Editar saldo"
                        className="p-1 rounded-md text-[#768482] hover:text-[#135D66] hover:bg-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAccount(acc.id)}
                        title="Eliminar cuenta"
                        className="p-1 rounded-md text-[#768482] hover:text-[#9F4A4A] hover:bg-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {acc.savingsStart > 0 && (
                    <div className="flex items-center justify-between text-[11px] mt-2 pt-1.5 border-t border-[#E5EAE8]">
                      <span className="text-[#768482]">
                        Inicio: {formatMoney(acc.savingsStart, currency)}
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          delta >= 0 ? 'text-[#5E8371]' : 'text-[#9F4A4A]'
                        }`}
                      >
                        {delta >= 0 ? '+' : '−'}
                        {formatMoney(Math.abs(delta), currency)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Deudas y créditos */}
        <div className="xl:col-span-6 bg-white border border-[#E5EAE8] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#FDF2F2] text-[#9F4A4A] flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#172121]">Deudas y créditos</h2>
                <p className="text-[11px] text-[#768482]">
                  Saldo pendiente:{' '}
                  <strong className="font-mono text-[#9F4A4A] tabular-nums">
                    {formatMoney(totalDebtsOwed, currency)}
                  </strong>
                  {totalMonthlyDebtQuota > 0 && (
                    <span>
                      {' '}
                      · Cuotas mes: {formatMoney(totalMonthlyDebtQuota, currency)}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openNewDebtModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7F8F7] border border-[#E5EAE8] text-xs font-medium text-[#135D66] hover:bg-[#ECF4F5] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Deuda</span>
            </button>
          </div>

          <div className="divide-y divide-[#EFF2F1]">
            {debts.map((debt) => (
              <div
                key={debt.id}
                className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-xs font-semibold text-[#172121] truncate">
                      {debt.name}
                    </p>
                    <span className="px-2 py-0.5 rounded-md bg-[#F2F5F4] text-[10px] font-medium text-[#52605E]">
                      {debt.linkedSpaceName}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#768482] mt-0.5">
                    {debt.monthlyPayment > 0
                      ? `Cuota: ${formatMoney(debt.monthlyPayment, currency)}`
                      : 'Sin cuota configurada'}
                    {debt.dueDay ? ` · ${debt.dueDay}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-sm font-semibold text-[#172121] tabular-nums">
                    {formatMoney(debt.totalOwed, currency)}
                  </span>

                  <button
                    type="button"
                    onClick={() => openAbonoModal(debt)}
                    className="px-2.5 py-1 rounded-lg bg-[#ECF4F5] text-[#135D66] text-[11px] font-medium hover:bg-[#DFEEF0] transition-colors cursor-pointer"
                  >
                    Abonar
                  </button>

                  <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => openEditDebtModal(debt)}
                      title="Editar deuda"
                      className="p-1 rounded-md text-[#768482] hover:text-[#135D66] hover:bg-[#F7F8F7] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDebt(debt.id)}
                      title="Eliminar deuda"
                      className="p-1 rounded-md text-[#768482] hover:text-[#9F4A4A] hover:bg-[#FDF2F2] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Row 3: Investment Percentages (by Space & Category) + Recent Movements */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Porcentajes de inversión por Espacio y Categoría */}
        <section className="xl:col-span-5 bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PieChart className="w-4 h-4 text-[#135D66]" />
              <h2 className="text-base font-semibold text-[#172121]">
                Porcentaje de inversión
              </h2>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-[#F7F8F7] border border-[#E5EAE8] rounded-lg">
              <button
                type="button"
                onClick={() => setBreakdownView('espacio')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  breakdownView === 'espacio'
                    ? 'bg-white text-[#135D66] shadow-2xs'
                    : 'text-[#52605E] hover:text-[#172121]'
                }`}
              >
                Por espacio
              </button>
              <button
                type="button"
                onClick={() => setBreakdownView('categoria')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer transition-colors ${
                  breakdownView === 'categoria'
                    ? 'bg-white text-[#135D66] shadow-2xs'
                    : 'text-[#52605E] hover:text-[#172121]'
                }`}
              >
                Por categoría
              </button>
            </div>
          </div>

          {/* Stacked visual bar when there are expenses */}
          {totalExpenses > 0 && (
            <div className="space-y-1.5">
              <div className="h-2.5 w-full rounded-full bg-[#F2F5F4] overflow-hidden flex">
                {spaceInvestmentStats
                  .filter((s) => s.spent > 0)
                  .map((sp) => (
                    <div
                      key={sp.spaceName}
                      style={{
                        width: `${Math.max((sp.spent / totalExpenses) * 100, 2)}%`,
                        backgroundColor: TONE_HEX[sp.tone],
                      }}
                      title={`${sp.spaceName}: ${sp.pct}% (${formatMoney(sp.spent, currency)})`}
                    />
                  ))}
              </div>
              <p className="text-[11px] text-[#768482]">
                Distribución sobre {formatMoney(totalExpenses, currency)} en gastos e inversión
              </p>
            </div>
          )}

          {breakdownView === 'espacio' ? (
            <div className="space-y-3.5">
              {spaceInvestmentStats.map((sp) => {
                const tone = TONE_STYLES[sp.tone];
                return (
                  <div key={sp.spaceName} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-medium text-[#172121]">
                        <span
                          className={`w-2 h-2 rounded-full ${tone.bar}`}
                          aria-hidden="true"
                        />
                        <span>{sp.spaceName}</span>
                      </span>
                      <span className="font-mono text-[#52605E] tabular-nums">
                        <strong className="text-[#135D66]">{sp.pct}%</strong> ·{' '}
                        {formatMoney(sp.spent, currency)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F2F5F4] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${tone.bar}`}
                        style={{ width: `${sp.pct}%` }}
                      />
                    </div>
                    {sp.topCategories.length > 0 && (
                      <p className="text-[11px] text-[#768482] truncate">
                        Incluye:{' '}
                        {sp.topCategories.map((c) => c.name).join(', ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-[#768482]">
                  Cada categoría se vincula automáticamente a un espacio de tu vida.
                </p>
                <button
                  type="button"
                  onClick={() => setAddingCategory((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#135D66] hover:underline shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Categoría</span>
                </button>
              </div>

              {addingCategory && (
                <form
                  onSubmit={handleAddCustomCategory}
                  className="p-3 rounded-xl bg-[#F7F8F7] border border-[#E5EAE8] space-y-2"
                >
                  <input
                    type="text"
                    autoFocus
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Nombre (ej. Materia prima, Empaques, Gimnasio...)"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-lg text-[#172121] focus:outline-none focus:border-[#135D66]"
                  />
                  <div className="flex items-center gap-2">
                    <select
                      value={newCategorySpace}
                      onChange={(e) => setNewCategorySpace(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-lg text-[#172121] focus:outline-none focus:border-[#135D66]"
                    >
                      {spaces.map((s) => (
                        <option key={s.id} value={s.name}>
                          Espacio: {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#135D66] text-white hover:bg-[#0E4950] cursor-pointer"
                    >
                      Agregar
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                {categoryStats.map((cat) => {
                  const tone = TONE_STYLES[cat.tone];
                  return (
                    <div key={cat.id} className="space-y-1.5 group">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${tone.bar}`}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[#172121] truncate">
                            {cat.name}
                          </span>
                          <select
                            value={cat.linkedSpaceName}
                            onChange={(e) =>
                              handleUpdateCategorySpace(cat.name, e.target.value)
                            }
                            aria-label={`Espacio para ${cat.name}`}
                            className="px-1.5 py-0.5 text-[10px] rounded bg-[#F2F5F4] text-[#52605E] border border-transparent hover:border-[#DCE5E3] focus:outline-none focus:border-[#135D66] cursor-pointer"
                          >
                            {spaces.map((s) => (
                              <option key={s.id} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                          {cat.isCustom && cat.spent === 0 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveCustomCategory(cat.name)}
                              className="opacity-0 group-hover:opacity-100 text-[#9AA5A3] hover:text-[#9F4A4A] cursor-pointer"
                              title="Quitar categoría"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <span className="font-mono text-[#52605E] tabular-nums shrink-0">
                          {totalExpenses > 0 && (
                            <strong className="text-[#135D66] mr-1">{cat.pct}%</strong>
                          )}
                          {formatMoney(cat.spent, currency)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#F2F5F4] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${tone.bar}`}
                          style={{ width: `${cat.pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right: Movimientos recientes */}
        <section className="xl:col-span-7 bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#172121]">Movimientos recientes</h2>

            <div className="flex items-center gap-1 p-1 bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl w-fit">
              {(['todos', 'ingreso', 'gasto'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterType(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                    filterType === tab
                      ? 'bg-white text-[#135D66] shadow-xs'
                      : 'text-[#52605E] hover:text-[#172121]'
                  }`}
                >
                  {tab === 'todos' ? 'Todos' : tab === 'ingreso' ? 'Ingresos' : 'Gastos'}
                </button>
              ))}
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-10 h-10 rounded-2xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center mx-auto">
                <Wallet className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-[#172121]">
                Aún no hay movimientos registrados
              </p>
              <p className="text-xs text-[#768482] max-w-sm mx-auto">
                Registra un ingreso o gasto (ej. Materia prima en Magia Pastelera) y verás automáticamente tus porcentajes de inversión por espacio y categoría.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={openNewMovementModal}
                  className="px-4 py-2 rounded-xl text-xs font-medium bg-[#ECF4F5] text-[#135D66] hover:bg-[#DFEEF0] cursor-pointer"
                >
                  Registrar primer movimiento
                </button>
                {!isLiveConnected && (
                  <button
                    type="button"
                    onClick={() => setSheetsModalOpen(true)}
                    className="px-4 py-2 rounded-xl text-xs font-medium bg-[#F7F8F7] text-[#52605E] hover:text-[#172121] cursor-pointer"
                  >
                    Conectar Google Sheets
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#EFF2F1]">
              {filteredMovements.map((mov) => (
                <div
                  key={mov.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4 group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-[#172121] truncate">
                        {mov.concept}
                      </p>
                      <span className="px-2 py-0.5 rounded-md bg-[#F2F5F4] text-[10px] font-medium text-[#52605E]">
                        {mov.spaceName}
                      </span>
                    </div>
                    <p className="text-xs text-[#768482] mt-0.5 truncate">
                      {mov.category}
                      {mov.paymentMethod && mov.paymentMethod !== 'Sin definir'
                        ? ` · ${mov.paymentMethod}`
                        : ''}
                      {' · '}
                      {mov.date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`font-mono text-sm font-medium tabular-nums ${
                        mov.type === 'ingreso' ? 'text-[#5E8371]' : 'text-[#172121]'
                      }`}
                    >
                      {mov.type === 'ingreso' ? '+' : '−'}
                      {formatMoney(mov.amount, currency)}
                    </span>

                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => openEditMovementModal(mov)}
                        title="Editar movimiento"
                        className="p-1.5 rounded-lg text-[#768482] hover:text-[#135D66] hover:bg-[#ECF4F5] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAndSync(mov.id)}
                        title="Eliminar movimiento"
                        className="p-1.5 rounded-lg text-[#768482] hover:text-[#9F4A4A] hover:bg-[#FDF2F2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Modal 1: Registrar / Editar movimiento */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMovementId ? 'Editar movimiento' : 'Registrar movimiento'}
        subtitle={
          isLiveConnected
            ? 'Este cambio se sincronizará automáticamente con tu Google Sheet.'
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmitMovement} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F7F8F7] rounded-xl border border-[#E5EAE8]">
            <button
              type="button"
              onClick={() => setType('gasto')}
              className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                type === 'gasto' ? 'bg-white text-[#172121] shadow-xs' : 'text-[#52605E]'
              }`}
            >
              Gasto / Inversión
            </button>
            <button
              type="button"
              onClick={() => setType('ingreso')}
              className={`py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                type === 'ingreso' ? 'bg-white text-[#5E8371] shadow-xs' : 'text-[#52605E]'
              }`}
            >
              Ingreso
            </button>
          </div>

          <input
            type="text"
            required
            autoFocus
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="Descripción (ej. Harina y chocolate Magia Pastelera, Venta pedido)"
            className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Monto (${currency})`}
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
            <input
              type="text"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              placeholder="Fecha"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {type === 'gasto' && (
              <div className="space-y-1">
                <label className="text-[11px] text-[#768482]">Categoría</label>
                <select
                  value={category}
                  onChange={(e) => handleCategorySelectionChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
                >
                  {categoryCatalog.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] text-[#768482]">Cuenta / Medio de pago</label>
                <button
                  type="button"
                  onClick={() => setAddingMethod((v) => !v)}
                  className="text-[11px] text-[#135D66] hover:underline cursor-pointer"
                >
                  {addingMethod ? 'Cerrar' : '+ Otro'}
                </button>
              </div>
              {addingMethod ? (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newMethodName}
                    onChange={(e) => setNewMethodName(e.target.value)}
                    placeholder="Ej. Lulo, RappiPay"
                    className="flex-1 px-2.5 py-1.5 text-xs border border-[#E5EAE8] rounded-lg focus:outline-none focus:border-[#135D66]"
                  />
                  <button
                    type="button"
                    onClick={handleAddPaymentMethod}
                    className="px-2.5 py-1.5 text-xs font-medium bg-[#ECF4F5] text-[#135D66] rounded-lg cursor-pointer"
                  >
                    Ok
                  </button>
                </div>
              ) : (
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
                >
                  {allPaymentMethods.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-[#768482]">
              Espacio relacionado (auto-vinculado a la categoría)
            </label>
            <select
              value={spaceName}
              onChange={(e) => setSpaceName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
            >
              {spaces.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {!editingMovementId && matchedPaymentAccount && (
            <label className="flex items-center gap-2 text-xs text-[#52605E] cursor-pointer">
              <input
                type="checkbox"
                checked={autoAdjustAccount}
                onChange={(e) => setAutoAdjustAccount(e.target.checked)}
                className="accent-[#135D66] rounded cursor-pointer"
              />
              <span>
                Actualizar automáticamente saldo en{' '}
                <strong className="text-[#172121]">{matchedPaymentAccount.name}</strong>
              </span>
            </label>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] transition-colors cursor-pointer"
            >
              {editingMovementId ? 'Guardar cambios' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 2: Crear / Editar Cuenta Activa */}
      <Modal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title={editingAccountId ? 'Editar cuenta' : 'Agregar cuenta activa'}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSubmitAccount} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-[#52605E]">Nombre de la cuenta</label>
            <input
              type="text"
              required
              autoFocus
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              placeholder="Ej. Bancolombia, Nequi, Nu, Efectivo"
              className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#52605E]">Saldo actual ({currency})</label>
            <input
              type="number"
              required
              value={accBalance}
              onChange={(e) => setAccBalance(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#52605E]">
              Ahorro / Lo que había al iniciar la semana (opcional)
            </label>
            <input
              type="number"
              value={accSavingsStart}
              onChange={(e) => setAccSavingsStart(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#52605E]">Tipo</label>
            <select
              value={accKind}
              onChange={(e) => setAccKind(e.target.value as FinanceAccount['kind'])}
              className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white focus:outline-none focus:border-[#135D66]"
            >
              <option value="banco">Cuenta bancaria</option>
              <option value="billetera">Billetera digital (Nequi / Daviplata)</option>
              <option value="efectivo">Efectivo</option>
              <option value="ahorro">Ahorro / Caja</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer"
            >
              Guardar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Crear / Editar Deuda */}
      <Modal
        open={debtModalOpen}
        onClose={() => setDebtModalOpen(false)}
        title={editingDebtId ? 'Editar deuda o crédito' : 'Agregar deuda o crédito'}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSubmitDebt} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-[#52605E]">Nombre</label>
            <input
              type="text"
              required
              autoFocus
              value={debtName}
              onChange={(e) => setDebtName(e.target.value)}
              placeholder="Ej. Crédito empresarial, Tarjeta Nu, ICETEX"
              className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#52605E]">Saldo pendiente</label>
              <input
                type="number"
                min={0}
                required
                value={debtOwed}
                onChange={(e) => setDebtOwed(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#52605E]">Cuota mensual</label>
              <input
                type="number"
                min={0}
                value={debtMonthly}
                onChange={(e) => setDebtMonthly(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#52605E]">Día de pago</label>
              <input
                type="text"
                value={debtDueDay}
                onChange={(e) => setDebtDueDay(e.target.value)}
                placeholder="Ej. Día 15"
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#52605E]">Espacio</label>
              <select
                value={debtSpace}
                onChange={(e) => setDebtSpace(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white focus:outline-none focus:border-[#135D66]"
              >
                {spaces.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setDebtModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer"
            >
              Guardar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 4: Abonar a una deuda */}
      <Modal
        open={Boolean(abonoDebt)}
        onClose={() => setAbonoDebt(null)}
        title={abonoDebt ? `Abonar a ${abonoDebt.name}` : 'Registrar abono'}
        subtitle="Descuenta el saldo de la deuda, registra el gasto y actualiza la cuenta elegida."
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleConfirmAbono} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-[#52605E]">Monto del abono ({currency})</label>
            <input
              type="number"
              min={1}
              required
              autoFocus
              value={abonoAmount}
              onChange={(e) => setAbonoAmount(e.target.value)}
              placeholder="Ej. 350000"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#52605E]">Pagado desde</label>
            <select
              value={abonoMethod}
              onChange={(e) => setAbonoMethod(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white focus:outline-none focus:border-[#135D66]"
            >
              {allPaymentMethods.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setAbonoDebt(null)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer"
            >
              Registrar abono
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal 5: Google Sheets 2-way Database Sync */}
      <GoogleSheetsSyncModal
        open={sheetsModalOpen}
        onClose={() => setSheetsModalOpen(false)}
        googleUser={googleUser}
        hasToken={hasToken}
        authLoading={authLoading}
        connection={connection}
        localMovements={movements}
        localAccounts={accounts}
        localDebts={debts}
        syncStatus={syncStatus}
        syncError={syncError}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onTokenExpired={() => {
          clearCachedAccessToken();
          setHasToken(false);
        }}
        getToken={getAccessToken}
        onAuthorizeConnection={handleAuthorizeConnection}
        onManualSyncPull={() => syncPullAllFromSheet()}
        onDisconnectSheet={handleDisconnectSheet}
      />
    </div>
  );
}
