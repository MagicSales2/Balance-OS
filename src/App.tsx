import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AiAssistantDrawer } from './components/ai/AiAssistantDrawer';
import { MigrationModal } from './components/auth/MigrationModal';
import { AuthModalMode, SupabaseAuthModal } from './components/auth/SupabaseAuthModal';
import { AdaptivePlanningModal } from './components/dashboard/AdaptivePlanningModal';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { ChatHomeView } from './components/views/ChatHomeView';
import { DiaryView } from './components/views/DiaryView';
import { EvolutionView } from './components/views/EvolutionView';
import { FinancesView } from './components/views/FinancesView';
import { HomeView } from './components/views/HomeView';
import { LibraryView } from './components/views/LibraryView';
import { PlanningTab, PlanningView } from './components/views/PlanningView';
import { SettingsView } from './components/views/SettingsView';
import { SpacesView } from './components/views/SpacesView';
import { INITIAL_FINANCE_CATEGORIES } from './data/mockData';
import { signOutSupabase, subscribeSupabaseAuth } from './services/auth/supabaseAuth';
import { balanceRepository } from './services/storage/balanceRepository';
import { STORAGE_SCHEMA_VERSION } from './services/storage/localStorageAdapter';
import {
  getMigrationMarker,
  inspectLocalData,
  StoredMigrationMarker,
} from './services/storage/localToSupabaseMigration';
import { BalanceDataState } from './services/storage/types';
import {
  ActivityEntry,
  AiMemoryRecord,
  CloudSyncState,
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
  NavSection,
  PersonalGoal,
  RelationshipInteraction,
  RelationshipPerson,
  SheetsConnectionMetadata,
  StoredConversationTurn,
  SupabaseAuthUser,
  UserPreferences,
} from './types/balance';
import {
  AdaptiveScope,
  buildAdaptiveContextSnapshot,
  ReorganizationSuggestion,
} from './utils/adaptivePlanning';
import {
  buildCompactUserMemory,
  synthesizeTodayDiaryEntry,
} from './utils/aiMemoryEngine';
import {
  formatCurrentDateMeta,
  getMoodDisplayLabel,
  getMoodScore,
} from './utils/moodAnalytics';
import { RelationalExtractionResult } from './utils/relationalIntelligence';

export default function App() {
  const initialSnapshot = useMemo(() => balanceRepository.loadAll(), []);

  const [activeSection, setActiveSection] = useState<NavSection>('inicio');
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
  const [planningInitialTab, setPlanningInitialTab] = useState<PlanningTab>('semanal');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);

  const [adaptiveOpen, setAdaptiveOpen] = useState(false);
  const [adaptiveScope, setAdaptiveScope] = useState<AdaptiveScope>('day');
  const [adaptiveInitialMessage, setAdaptiveInitialMessage] = useState<string | null>(null);
  const [reorganizationNotice, setReorganizationNotice] = useState(false);

  // Domain state hydrated cleanly from decoupled BalanceRepository
  const [preferences, setPreferences] = useState<UserPreferences>(initialSnapshot.preferences);
  const [energy, setEnergy] = useState<EnergyState>(initialSnapshot.energy);
  const [hasWellbeingCheckIn, setHasWellbeingCheckIn] = useState<boolean>(
    initialSnapshot.hasWellbeingCheckIn
  );
  const [lastCheckInDateKey, setLastCheckInDateKey] = useState<string | null>(
    initialSnapshot.lastCheckInDateKey
  );
  const [spaces, setSpaces] = useState<LifeSpace[]>(initialSnapshot.spaces);
  const [intentions, setIntentions] = useState<DailyIntention[]>(initialSnapshot.intentions);
  const [activity, setActivity] = useState<ActivityEntry[]>(initialSnapshot.activity);
  const [commitments, setCommitments] = useState<Commitment[]>(initialSnapshot.commitments);
  const [evolution, setEvolution] = useState<EvolutionPoint[]>(initialSnapshot.evolution);
  const [diary, setDiary] = useState<DiaryEntry[]>(initialSnapshot.diary);
  const [goals, setGoals] = useState<PersonalGoal[]>(initialSnapshot.goals);
  const [conversations, setConversations] = useState<StoredConversationTurn[]>(
    initialSnapshot.conversations
  );
  const [aiMemories, setAiMemories] = useState<AiMemoryRecord[]>(initialSnapshot.aiMemories);
  const [movements, setMovements] = useState<FinanceMovement[]>(initialSnapshot.movements);
  const [financeAccounts, setFinanceAccounts] = useState<FinanceAccount[]>(
    initialSnapshot.financeAccounts
  );
  const [financeDebts, setFinanceDebts] = useState<FinanceDebt[]>(initialSnapshot.financeDebts);
  const [customFinanceCategories, setCustomFinanceCategories] = useState<
    CustomFinanceCategoryConfig[]
  >(initialSnapshot.customFinanceCategories);
  const [categorySpaceOverrides, setCategorySpaceOverrides] = useState<Record<string, string>>(
    initialSnapshot.categorySpaceOverrides
  );
  const [paymentMethods, setPaymentMethods] = useState<string[]>(initialSnapshot.paymentMethods);
  const [sheetsConnection, setSheetsConnection] = useState<SheetsConnectionMetadata | null>(
    initialSnapshot.sheetsConnection ?? null
  );
  const [library, setLibrary] = useState<LibraryEntry[]>(initialSnapshot.library);
  const [relationshipPeople, setRelationshipPeople] = useState<RelationshipPerson[]>(
    initialSnapshot.relationshipPeople
  );
  const [relationshipInteractions, setRelationshipInteractions] = useState<
    RelationshipInteraction[]
  >(initialSnapshot.relationshipInteractions);
  const [relationshipCategories, setRelationshipCategories] = useState<string[]>(
    initialSnapshot.relationshipCategories
  );

  // Supabase Auth, Cloud Sync & Migration state
  const [authUser, setAuthUser] = useState<SupabaseAuthUser | null>(null);
  const [syncState, setSyncState] = useState<CloudSyncState>(() =>
    balanceRepository.getSyncState()
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [migrationModalOpen, setMigrationModalOpen] = useState(false);
  const [migrationSnapshot, setMigrationSnapshot] = useState<BalanceDataState>(initialSnapshot);
  const [hasRemoteDataForMigration, setHasRemoteDataForMigration] = useState(false);
  const [migrationMarker, setMigrationMarker] = useState<StoredMigrationMarker | null>(null);

  const cloudHydratedUserRef = useRef<string | null>(null);
  const prevSyncedSnapshotRef = useRef<BalanceDataState | null>(null);
  const skipNextCloudSyncRef = useRef(false);

  const applyDomainSnapshot = useCallback((snap: BalanceDataState) => {
    setPreferences(snap.preferences);
    setEnergy(snap.energy);
    setHasWellbeingCheckIn(snap.hasWellbeingCheckIn);
    setLastCheckInDateKey(snap.lastCheckInDateKey);
    setSpaces(snap.spaces);
    setIntentions(snap.intentions);
    setActivity(snap.activity);
    setCommitments(snap.commitments);
    setEvolution(snap.evolution);
    setDiary(snap.diary);
    setGoals(snap.goals);
    setConversations(snap.conversations);
    setAiMemories(snap.aiMemories);
    setMovements(snap.movements);
    setFinanceAccounts(snap.financeAccounts);
    setFinanceDebts(snap.financeDebts);
    setCustomFinanceCategories(snap.customFinanceCategories);
    setCategorySpaceOverrides(snap.categorySpaceOverrides);
    setPaymentMethods(snap.paymentMethods);
    setSheetsConnection(snap.sheetsConnection ?? null);
    setLibrary(snap.library);
    setRelationshipPeople(snap.relationshipPeople);
    setRelationshipInteractions(snap.relationshipInteractions);
    setRelationshipCategories(snap.relationshipCategories);
  }, []);

  const currentStateSnapshot = useMemo<BalanceDataState>(
    () => ({
      schemaVersion: STORAGE_SCHEMA_VERSION,
      preferences,
      energy,
      hasWellbeingCheckIn,
      lastCheckInDateKey,
      spaces,
      intentions,
      commitments,
      evolution,
      diary,
      goals,
      conversations,
      aiMemories,
      movements,
      financeAccounts,
      financeDebts,
      customFinanceCategories,
      categorySpaceOverrides,
      paymentMethods,
      sheetsConnection,
      library,
      activity,
      relationshipPeople,
      relationshipInteractions,
      relationshipCategories,
    }),
    [
      preferences,
      energy,
      hasWellbeingCheckIn,
      lastCheckInDateKey,
      spaces,
      intentions,
      commitments,
      evolution,
      diary,
      goals,
      conversations,
      aiMemories,
      movements,
      financeAccounts,
      financeDebts,
      customFinanceCategories,
      categorySpaceOverrides,
      paymentMethods,
      sheetsConnection,
      library,
      activity,
      relationshipPeople,
      relationshipInteractions,
      relationshipCategories,
    ]
  );

  // Suscripción al estado de sincronización del repositorio
  useEffect(() => {
    return balanceRepository.subscribeSyncState(setSyncState);
  }, []);

  // Suscripción a Supabase Auth (correo y contraseña) — independiente de Google Sheets OAuth
  useEffect(() => {
    const unsubscribe = subscribeSupabaseAuth((user) => {
      setAuthUser(user);
      if (!user) {
        cloudHydratedUserRef.current = null;
        prevSyncedSnapshotRef.current = null;
        setMigrationMarker(null);
        balanceRepository.setActiveUser(null);
        return;
      }

      balanceRepository.setActiveUser(user.id);
      setMigrationMarker(getMigrationMarker(user.id));

      if (cloudHydratedUserRef.current === user.id) return;
      cloudHydratedUserRef.current = user.id;

      // Inspeccionar respaldo local ANTES de hidratar desde la nube (sin modificar LocalStorage)
      const localInspection = inspectLocalData();
      const preLoginLocal = localInspection.snapshot;
      setMigrationSnapshot(preLoginLocal);

      void balanceRepository.pullFromCloud(user.id).then((res) => {
        if (!res.ok || !res.state) {
          // Respaldo offline intacto; habilitamos diff sync cuando regrese la conexión
          prevSyncedSnapshotRef.current = preLoginLocal;
          return;
        }

        const existingMarker = getMigrationMarker(user.id);
        setHasRemoteDataForMigration(res.hasRemoteData);

        if (res.hasRemoteData) {
          // Supabase es la fuente principal de verdad
          skipNextCloudSyncRef.current = true;
          prevSyncedSnapshotRef.current = res.state;
          applyDomainSnapshot(res.state);
        } else {
          // Cuenta nueva en Supabase: conservar vista local actual y ofrecer migración verificable
          prevSyncedSnapshotRef.current = preLoginLocal;
          if (localInspection.hasMeaningfulData && !existingMarker) {
            setMigrationModalOpen(true);
          }
        }
      });
    });

    return unsubscribe;
  }, [applyDomainSnapshot]);

  // Persistencia unificada: LocalStorage como caché/respaldo + diff sync incremental a Supabase
  useEffect(() => {
    balanceRepository.saveAll(currentStateSnapshot);

    if (!authUser) return;
    if (skipNextCloudSyncRef.current) {
      skipNextCloudSyncRef.current = false;
      prevSyncedSnapshotRef.current = currentStateSnapshot;
      return;
    }

    if (prevSyncedSnapshotRef.current) {
      balanceRepository.scheduleDiffSync(
        authUser.id,
        prevSyncedSnapshotRef.current,
        currentStateSnapshot
      );
    }
    prevSyncedSnapshotRef.current = currentStateSnapshot;
  }, [currentStateSnapshot, authUser]);

  // Al recuperar conectividad tras modo offline, sincronizar cambios pendientes automáticamente
  useEffect(() => {
    if (!authUser) return;
    const handleOnline = () => {
      if (balanceRepository.getSyncState().pendingChanges) {
        void balanceRepository.forceFullSyncToCloud(authUser.id, currentStateSnapshot);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [authUser, currentStateSnapshot]);

  const compactMemory = useMemo(
    () =>
      buildCompactUserMemory({
        preferences,
        energy,
        hasWellbeingCheckIn,
        spaces,
        intentions,
        commitments,
        evolution,
        movements,
        library,
        diary,
        goals,
        aiMemories,
        relationshipPeople,
        relationshipInteractions,
      }),
    [
      preferences,
      energy,
      hasWellbeingCheckIn,
      spaces,
      intentions,
      commitments,
      evolution,
      movements,
      library,
      diary,
      goals,
      aiMemories,
      relationshipPeople,
      relationshipInteractions,
    ]
  );

  const adaptiveContext = useMemo(
    () =>
      buildAdaptiveContextSnapshot({
        preferences,
        energy,
        hasWellbeingCheckIn,
        evolution,
        intentions,
        commitments,
        spaces,
      }),
    [preferences, energy, hasWellbeingCheckIn, evolution, intentions, commitments, spaces]
  );

  const balanceInput = useMemo(
    () => ({
      energy,
      hasWellbeingCheckIn,
      spaces,
      intentions,
      commitments,
      evolution,
      movements,
      library,
      relationshipInteractions,
    }),
    [
      energy,
      hasWellbeingCheckIn,
      spaces,
      intentions,
      commitments,
      evolution,
      movements,
      library,
      relationshipInteractions,
    ]
  );

  const logActivity = (description: string, spaceName: string) => {
    setActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        description,
        spaceName,
        timeLabel: 'Ahora',
      },
      ...prev.slice(0, 7),
    ]);
  };

  const handleUpdateEnergy = (next: EnergyState) => {
    const meta = formatCurrentDateMeta();
    setEnergy(next);
    setHasWellbeingCheckIn(true);
    setLastCheckInDateKey(meta.dateKey);
    setReorganizationNotice(false);

    const physical10 = next.physical > 0 ? next.physical * 2 : 6;
    const mental10 = next.mental > 0 ? next.mental * 2 : 6;
    const moodScore = getMoodScore(next.emotionalLabel, next.customMoodText);
    const calm10 = Math.max(1, Math.min(10, Math.round(moodScore)));
    const moodDisplay = getMoodDisplayLabel(next.emotionalLabel, next.customMoodText);
    const completedSnapshot = intentions.filter((i) => i.completed).length;

    setEvolution((prev) => {
      const last = prev[prev.length - 1];
      const isRecentSameSessionCheckIn =
        Boolean(last) &&
        last.source === 'checkin_inicio' &&
        last.dateKey === meta.dateKey &&
        Boolean(last.timestamp) &&
        Date.now() - new Date(last.timestamp!).getTime() < 30 * 60 * 1000;

      const updatedPoint: EvolutionPoint = {
        id: isRecentSameSessionCheckIn ? last.id : `ev-checkin-${Date.now()}`,
        dateKey: meta.dateKey,
        dateLabel: meta.dateLabel,
        fullDate: meta.fullDate,
        timestamp: meta.timestamp,
        physical: physical10,
        mental: mental10,
        calm: calm10,
        mood: next.emotionalLabel,
        customMoodText:
          next.emotionalLabel === 'Otro' ? next.customMoodText.trim() : undefined,
        moodScore,
        reflection: `Check-in registrado · Estado de ánimo: ${moodDisplay}.`,
        completedTasksSnapshot: completedSnapshot,
        source: 'checkin_inicio',
      };

      if (isRecentSameSessionCheckIn) {
        return [...prev.slice(0, -1), updatedPoint];
      }
      return [...prev, updatedPoint];
    });
  };

  const openAdaptiveModal = (scope: AdaptiveScope, initialMessage?: string) => {
    setAdaptiveScope(scope);
    setAdaptiveInitialMessage(initialMessage ?? null);
    setAdaptiveOpen(true);
  };

  const handleApplyReorganization = (
    accepted: ReorganizationSuggestion[],
    scope: AdaptiveScope
  ) => {
    setIntentions((prev) => {
      let updated = [...prev];

      accepted.forEach((sug) => {
        if (sug.targetType === 'intention' && sug.targetId) {
          updated = updated.map((item) => {
            if (item.id !== sug.targetId) return item;
            if (sug.actionType === 'aplazar') {
              return {
                ...item,
                postponedTo: sug.proposedTimeWindow,
              };
            }
            return {
              ...item,
              title: sug.proposedTitle,
              timeWindow: sug.proposedTimeWindow,
              steps: sug.steps,
              postponedTo: undefined,
            };
          });
        } else if (sug.targetType === 'new_rest' && scope === 'day') {
          const alreadyExists = updated.some(
            (i) => i.isRest && i.title === sug.proposedTitle
          );
          if (!alreadyExists) {
            updated.push({
              id: `rest-${Date.now()}`,
              title: sug.proposedTitle,
              spaceId: sug.spaceId,
              spaceName: sug.spaceName,
              timeWindow: sug.proposedTimeWindow,
              completed: false,
              isRest: true,
              origin: 'ia',
            });
          }
        }
      });

      return updated;
    });

    setCommitments((prev) => {
      let updated = prev.map((com) => {
        const match = accepted.find(
          (s) => s.targetType === 'commitment' && s.targetId === com.id
        );
        if (!match) return com;
        return {
          ...com,
          title: match.proposedTitle,
          startTime: match.proposedTimeWindow,
          dayIndex: match.proposedDayIndex ?? com.dayIndex,
          dateLabel: match.proposedDateLabel ?? com.dateLabel,
        };
      });

      if (scope === 'week') {
        accepted
          .filter((s) => s.targetType === 'new_rest')
          .forEach((rest) => {
            updated = [
              ...updated,
              {
                id: `com-rest-${Date.now()}`,
                title: rest.proposedTitle,
                spaceId: rest.spaceId,
                spaceName: rest.spaceName,
                dayIndex: rest.proposedTimeWindow.includes('Domingo') ? 6 : 3,
                dateLabel: rest.proposedTimeWindow.includes('Domingo')
                  ? 'Domingo'
                  : 'Jueves',
                startTime: rest.proposedTimeWindow.includes('17:00') ? '17:00' : '10:00',
                duration: '60 min',
                kind: 'Bienestar',
                completed: false,
              },
            ];
          });
      }

      return updated;
    });

    logActivity(
      scope === 'week'
        ? `Reorganizaste tu semana con ${accepted.length} ajuste${accepted.length > 1 ? 's' : ''}.`
        : `Adaptaste tu día con ${accepted.length} ajuste${accepted.length > 1 ? 's' : ''}.`,
      'Bienestar'
    );
    setAdaptiveOpen(false);
    setReorganizationNotice(true);
  };

  const handleToggleIntention = (id: string) => {
    const target = intentions.find((i) => i.id === id);
    const willComplete = target ? !target.completed : false;
    setIntentions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
    if (target && willComplete && preferences.privacy?.allowAutoDiary !== false) {
      handleSyncTodayDiary({ highlight: `Completado: ${target.title}` });
    }
  };

  const handleCompleteIntention = (id: string) => {
    setIntentions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: true } : item))
    );
  };

  const handleSyncTodayDiary = (params: {
    highlight?: string;
    chatTopic?: string;
  }) => {
    const todayKey = formatCurrentDateMeta().dateKey;
    setDiary((prev) => {
      const existing = prev.find((d) => d.dateKey === todayKey && d.aiGenerated);
      const nextEntry = synthesizeTodayDiaryEntry({
        existingEntry: existing,
        memory: compactMemory,
        newHighlight: params.highlight,
        newChatTopic: params.chatTopic,
      });
      if (existing) {
        return prev.map((d) => (d.id === existing.id ? nextEntry : d));
      }
      return [nextEntry, ...prev];
    });
  };

  const handleAddDiaryEntry = (entry: DiaryEntry) => {
    setDiary((prev) => [entry, ...prev]);
    logActivity(`Nueva entrada en Mi diario (${entry.dateLabel}).`, 'Bienestar');
  };

  const handleUpdateDiaryEntry = (updated: DiaryEntry) => {
    setDiary((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  };

  const handleDeleteDiaryEntry = (id: string) => {
    setDiary((prev) => prev.filter((d) => d.id !== id));
  };

  const handleAddIntention = (title: string, spaceId: string, timeWindow = 'Hoy') => {
    const space = spaces.find((s) => s.id === spaceId);
    const created: DailyIntention = {
      id: `int-${Date.now()}`,
      title,
      spaceId,
      spaceName: space?.name ?? 'Bienestar',
      timeWindow,
      completed: false,
      origin: 'manual',
    };
    setIntentions((prev) => [...prev, created]);
    logActivity(`Añadiste "${title}".`, created.spaceName);
  };

  const handleUpdateIntention = (updated: DailyIntention) => {
    setIntentions((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleDeleteIntention = (id: string) => {
    setIntentions((prev) => prev.filter((item) => item.id !== id));
  };

  // --- Personal Goals CRUD ---
  const handleAddGoal = (goal: PersonalGoal) => {
    setGoals((prev) => [goal, ...prev]);
    logActivity(`Creaste el objetivo "${goal.title}".`, goal.spaceName);
  };

  const handleUpdateGoal = (updated: PersonalGoal) => {
    setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
  };

  const handleDeleteGoal = (id: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  // --- AI Memories CRUD ---
  const handleAddMemory = (record: AiMemoryRecord) => {
    setAiMemories((prev) => [record, ...prev]);
    logActivity(`Guardaste memoria "${record.title}".`, record.spaceName);
  };

  const handleUpdateMemory = (updated: AiMemoryRecord) => {
    setAiMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleDeleteMemory = (id: string) => {
    setAiMemories((prev) => prev.filter((m) => m.id !== id));
  };

  // --- Spaces CRUD ---
  const handleUpdateSpace = (updated: LifeSpace, previousName?: string) => {
    setSpaces((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    if (previousName && previousName !== updated.name) {
      setIntentions((prev) =>
        prev.map((i) =>
          i.spaceId === updated.id || i.spaceName === previousName
            ? { ...i, spaceName: updated.name }
            : i
        )
      );
      setCommitments((prev) =>
        prev.map((c) =>
          c.spaceId === updated.id || c.spaceName === previousName
            ? { ...c, spaceName: updated.name }
            : c
        )
      );
      setGoals((prev) =>
        prev.map((g) =>
          g.spaceId === updated.id || g.spaceName === previousName
            ? { ...g, spaceName: updated.name }
            : g
        )
      );
      setLibrary((prev) =>
        prev.map((n) => (n.spaceName === previousName ? { ...n, spaceName: updated.name } : n))
      );
      setAiMemories((prev) =>
        prev.map((m) => (m.spaceName === previousName ? { ...m, spaceName: updated.name } : m))
      );
      setMovements((prev) =>
        prev.map((m) => (m.spaceName === previousName ? { ...m, spaceName: updated.name } : m))
      );
    }
    logActivity(`Actualizaste "${updated.name}".`, updated.name);
  };

  const handleAddSpace = (space: LifeSpace) => {
    setSpaces((prev) => [...prev, space]);
    logActivity(`Creaste el espacio "${space.name}".`, space.name);
  };

  const handleArchiveSpace = (id: string, archived: boolean) => {
    const target = spaces.find((s) => s.id === id);
    setSpaces((prev) =>
      prev.map((s) => (s.id === id ? { ...s, archived, visible: !archived } : s))
    );
    if (target) {
      logActivity(
        archived
          ? `Archivaste "${target.name}".`
          : `Restauraste "${target.name}".`,
        target.name
      );
    }
  };

  const handleDeleteSpace = (id: string) => {
    const target = spaces.find((s) => s.id === id);
    setSpaces((prev) => prev.filter((s) => s.id !== id));
    if (selectedSpaceId === id) {
      setSelectedSpaceId(null);
    }
    if (target) {
      logActivity(`Eliminaste "${target.name}".`, 'Mis espacios');
    }
  };

  const handleMoveSpace = (id: string, direction: 'prev' | 'next') => {
    setSpaces((prev) => {
      const target = prev.find((s) => s.id === id);
      if (!target) return prev;
      const sameGroup = prev
        .filter((s) => s.archived === target.archived)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = sameGroup.findIndex((s) => s.id === id);
      const swapIdx = direction === 'prev' ? idx - 1 : idx + 1;
      if (idx === -1 || swapIdx < 0 || swapIdx >= sameGroup.length) return prev;

      const current = sameGroup[idx];
      const neighbor = sameGroup[swapIdx];
      return prev.map((s) => {
        if (s.id === current.id) return { ...s, sortOrder: neighbor.sortOrder };
        if (s.id === neighbor.id) return { ...s, sortOrder: current.sortOrder };
        return s;
      });
    });
  };

  // --- Commitments CRUD ---
  const handleToggleCommitment = (id: string) => {
    setCommitments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, completed: !c.completed } : c))
    );
  };

  const handleAddCommitment = (commitment: Commitment) => {
    setCommitments((prev) => [...prev, commitment]);
    logActivity(`Agendaste "${commitment.title}".`, commitment.spaceName);
  };

  const handleUpdateCommitment = (updated: Commitment) => {
    setCommitments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleDeleteCommitment = (id: string) => {
    setCommitments((prev) => prev.filter((c) => c.id !== id));
  };

  // --- Evolution CRUD ---
  const handleAddEvolutionPoint = (point: EvolutionPoint) => {
    setEvolution((prev) => [...prev, point]);
    logActivity(
      point.mood
        ? `Registraste tu estado de ánimo (${getMoodDisplayLabel(point.mood, point.customMoodText)}).`
        : 'Registraste un nuevo momento en Mi evolución.',
      'Bienestar'
    );
  };

  const handleDeleteEvolutionPoint = (id: string) => {
    setEvolution((prev) => prev.filter((p) => p.id !== id));
  };

  // --- Finances CRUD ---
  const handleAddMovement = (movement: FinanceMovement) => {
    setMovements((prev) => [movement, ...prev]);
    logActivity(`Registraste "${movement.concept}".`, movement.spaceName);
  };

  const handleUpdateMovement = (updated: FinanceMovement) => {
    setMovements((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleReplaceMovements = (next: FinanceMovement[]) => {
    setMovements(next);
  };

  const handleDeleteMovement = (id: string) => {
    setMovements((prev) => prev.filter((m) => m.id !== id));
  };

  // --- Library CRUD ---
  const handleAddLibraryEntry = (entry: LibraryEntry) => {
    setLibrary((prev) => [entry, ...prev]);
    logActivity(`Guardaste "${entry.title}".`, entry.spaceName);
  };

  const handleUpdateLibraryEntry = (updated: LibraryEntry) => {
    setLibrary((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleDeleteLibraryEntry = (id: string) => {
    setLibrary((prev) => prev.filter((item) => item.id !== id));
  };

  // --- Relationships CRUD ---
  const handleRecordRelationalInteraction = (extraction: RelationalExtractionResult) => {
    const todayLabel = formatCurrentDateMeta().dateLabel;
    if (extraction.newPersonDraft) {
      setRelationshipPeople((prev) => [extraction.newPersonDraft!, ...prev]);
    } else if (extraction.matchedExistingPerson) {
      const targetId = extraction.matchedExistingPerson.id;
      setRelationshipPeople((prev) =>
        prev.map((p) => {
          if (p.id !== targetId) return p;
          const nextNotes =
            extraction.newImportantNote &&
            !p.importantNotes.includes(extraction.newImportantNote)
              ? [...p.importantNotes, extraction.newImportantNote]
              : p.importantNotes;
          return {
            ...p,
            importantNotes: nextNotes,
            updatedAt: todayLabel,
          };
        })
      );
    }

    setRelationshipInteractions((prev) => [extraction.interaction, ...prev]);
    logActivity(
      `Interacción registrada con ${extraction.personName}.`,
      'Relaciones y conexiones'
    );
  };

  const handleAddRelationshipPerson = (person: RelationshipPerson) => {
    setRelationshipPeople((prev) => [person, ...prev]);
    logActivity(`Agregaste a ${person.name}.`, 'Relaciones y conexiones');
  };

  const handleUpdateRelationshipPerson = (updated: RelationshipPerson) => {
    setRelationshipPeople((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
  };

  const handleDeleteRelationshipPerson = (id: string) => {
    setRelationshipPeople((prev) => prev.filter((p) => p.id !== id));
    setRelationshipInteractions((prev) => prev.filter((i) => i.personId !== id));
  };

  const handleUpdateRelationshipInteraction = (updated: RelationshipInteraction) => {
    setRelationshipInteractions((prev) =>
      prev.map((i) => (i.id === updated.id ? updated : i))
    );
  };

  const handleDeleteRelationshipInteraction = (id: string) => {
    setRelationshipInteractions((prev) => prev.filter((i) => i.id !== id));
  };

  const handleAddRelationshipCategory = (category: string) => {
    const clean = category.trim();
    if (!clean) return;
    setRelationshipCategories((prev) => {
      if (prev.some((c) => c.toLowerCase() === clean.toLowerCase())) return prev;
      return [...prev, clean];
    });
  };

  const handleDeleteRelationshipCategory = (category: string) => {
    setRelationshipCategories((prev) =>
      prev.length > 1 ? prev.filter((c) => c !== category) : prev
    );
  };

  // --- Backup & Privacy Management ---
  const handleExportBackup = () => {
    const json = balanceRepository.exportBackupJson(currentStateSnapshot);
    const meta = formatCurrentDateMeta();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `balance-os-respaldo-${meta.dateKey}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleClearConversations = () => {
    setConversations([]);
  };

  const handleResetAllData = () => {
    const fresh = balanceRepository.resetAll();
    applyDomainSnapshot(fresh);
  };

  const handleOpenAuthModal = (mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleSignOutSupabase = async () => {
    await signOutSupabase();
    cloudHydratedUserRef.current = null;
    prevSyncedSnapshotRef.current = null;
    balanceRepository.setActiveUser(null);
    setAuthUser(null);
    setMigrationMarker(null);
  };

  const handleForceSyncCloud = async () => {
    if (!authUser) {
      return { ok: false, error: 'Inicia sesión en Supabase para sincronizar.' };
    }
    return balanceRepository.forceFullSyncToCloud(authUser.id, currentStateSnapshot);
  };

  const handleOpenMigrationModal = () => {
    const localInspection = inspectLocalData();
    setMigrationSnapshot(localInspection.snapshot);
    setMigrationModalOpen(true);
  };

  const handleAskAi = (prompt: string) => {
    setAiInitialPrompt(prompt);
    setAiOpen(true);
  };

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    setSelectedSpaceId(null);
    if (section === 'planificacion') {
      setPlanningInitialTab('semanal');
    }
  };

  const handleOpenSpaceFromAnywhere = (spaceId: string) => {
    setSelectedSpaceId(spaceId);
    setActiveSection('espacios');
  };

  const handleOpenGoalsFromDashboard = () => {
    setPlanningInitialTab('objetivos');
    setSelectedSpaceId(null);
    setActiveSection('planificacion');
  };

  const activeSpaceName =
    activeSection === 'espacios' && selectedSpaceId
      ? spaces.find((s) => s.id === selectedSpaceId)?.name ?? null
      : null;

  const storageHealth = useMemo(
    () => balanceRepository.getHealthInfo(),
    [currentStateSnapshot, authUser, syncState]
  );

  return (
    <div className="min-h-screen flex bg-[#F7F8F7] text-[#172121]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userName={preferences.name}
        userCity={preferences.city}
        personalMotto={preferences.personalMotto}
        authUser={authUser}
        syncState={syncState}
        onOpenAuth={() => handleOpenAuthModal('login')}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          activeSection={activeSection}
          activeSpaceName={activeSpaceName}
          onClearActiveSpace={() => setSelectedSpaceId(null)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAi={() => setAiOpen(true)}
          onSelectSection={handleSelectSection}
        />

        <main
          className={`flex-1 px-4 sm:px-8 w-full mx-auto ${
            activeSection === 'inicio'
              ? 'py-5 sm:py-6 max-w-[960px] pb-6'
              : 'py-7 sm:py-8 max-w-[1260px] pb-24'
          }`}
        >
          {activeSection === 'inicio' && (
            <ChatHomeView
              preferences={preferences}
              energy={energy}
              hasWellbeingCheckIn={hasWellbeingCheckIn}
              onUpdateEnergy={handleUpdateEnergy}
              evolution={evolution}
              intentions={intentions}
              commitments={commitments}
              movements={movements}
              spaces={spaces}
              relationshipPeople={relationshipPeople}
              relationshipInteractions={relationshipInteractions}
              relationshipCategories={relationshipCategories}
              storedConversations={conversations}
              onPersistConversations={setConversations}
              adaptiveContext={adaptiveContext}
              memory={compactMemory}
              onToggleIntention={handleToggleIntention}
              onCompleteIntention={handleCompleteIntention}
              onAddIntention={handleAddIntention}
              onAddCommitment={handleAddCommitment}
              onAddMovement={handleAddMovement}
              onAddLibraryEntry={handleAddLibraryEntry}
              onRecordRelationalInteraction={handleRecordRelationalInteraction}
              onSyncTodayDiary={handleSyncTodayDiary}
              onApplyReorganization={handleApplyReorganization}
              onNavigate={handleSelectSection}
              onOpenSpace={handleOpenSpaceFromAnywhere}
            />
          )}

          {activeSection === 'resumen' && (
            <HomeView
              preferences={preferences}
              energy={energy}
              onUpdateEnergy={handleUpdateEnergy}
              hasWellbeingCheckIn={hasWellbeingCheckIn}
              evolution={evolution}
              onOpenAdaptivePlanning={(msg) => openAdaptiveModal('day', msg)}
              reorganizationNotice={reorganizationNotice}
              intentions={intentions}
              onToggleIntention={handleToggleIntention}
              onAddIntention={handleAddIntention}
              onDeleteIntention={handleDeleteIntention}
              spaces={spaces}
              commitments={commitments}
              goals={goals}
              diary={diary}
              movements={movements}
              relationshipPeople={relationshipPeople}
              relationshipInteractions={relationshipInteractions}
              recentActivity={activity}
              balanceInput={balanceInput}
              onNavigate={handleSelectSection}
              onOpenSpace={handleOpenSpaceFromAnywhere}
              onOpenGoals={handleOpenGoalsFromDashboard}
              onAskAi={handleAskAi}
            />
          )}

          {activeSection === 'espacios' && (
            <SpacesView
              spaces={spaces}
              selectedSpaceId={selectedSpaceId}
              onSelectSpace={setSelectedSpaceId}
              intentions={intentions}
              commitments={commitments}
              library={library}
              movements={movements}
              evolution={evolution}
              relationshipPeople={relationshipPeople}
              relationshipInteractions={relationshipInteractions}
              relationshipCategories={relationshipCategories}
              currency={preferences.currency}
              onUpdateSpace={handleUpdateSpace}
              onAddSpace={handleAddSpace}
              onArchiveSpace={handleArchiveSpace}
              onDeleteSpace={handleDeleteSpace}
              onMoveSpace={handleMoveSpace}
              onToggleIntention={handleToggleIntention}
              onAddIntention={handleAddIntention}
              onUpdateIntention={handleUpdateIntention}
              onDeleteIntention={handleDeleteIntention}
              onToggleCommitment={handleToggleCommitment}
              onAddCommitment={handleAddCommitment}
              onUpdateCommitment={handleUpdateCommitment}
              onDeleteCommitment={handleDeleteCommitment}
              onAddNote={handleAddLibraryEntry}
              onUpdateNote={handleUpdateLibraryEntry}
              onDeleteNote={handleDeleteLibraryEntry}
              onAddMovement={handleAddMovement}
              onDeleteMovement={handleDeleteMovement}
              onAddRelationshipPerson={handleAddRelationshipPerson}
              onUpdateRelationshipPerson={handleUpdateRelationshipPerson}
              onDeleteRelationshipPerson={handleDeleteRelationshipPerson}
              onUpdateRelationshipInteraction={handleUpdateRelationshipInteraction}
              onDeleteRelationshipInteraction={handleDeleteRelationshipInteraction}
              onAddRelationshipCategory={handleAddRelationshipCategory}
              onDeleteRelationshipCategory={handleDeleteRelationshipCategory}
              onNavigate={handleSelectSection}
              onAskAi={handleAskAi}
            />
          )}

          {activeSection === 'planificacion' && (
            <PlanningView
              commitments={commitments}
              spaces={spaces}
              goals={goals}
              initialTab={planningInitialTab}
              onToggleCommitment={handleToggleCommitment}
              onAddCommitment={handleAddCommitment}
              onUpdateCommitment={handleUpdateCommitment}
              onDeleteCommitment={handleDeleteCommitment}
              onAddGoal={handleAddGoal}
              onUpdateGoal={handleUpdateGoal}
              onDeleteGoal={handleDeleteGoal}
              onOpenAdaptiveWeek={() => openAdaptiveModal('week')}
              onOpenAdaptiveDay={() => openAdaptiveModal('day')}
            />
          )}

          {activeSection === 'evolucion' && (
            <EvolutionView
              points={evolution}
              preferences={preferences}
              spaces={spaces}
              intentions={intentions}
              onAddPoint={handleAddEvolutionPoint}
              onDeletePoint={handleDeleteEvolutionPoint}
              onAskAi={handleAskAi}
            />
          )}

          {activeSection === 'diario' && (
            <DiaryView
              entries={diary}
              memory={compactMemory}
              onRefreshTodayDiary={() => handleSyncTodayDiary({})}
              onAddEntry={handleAddDiaryEntry}
              onUpdateEntry={handleUpdateDiaryEntry}
              onDeleteEntry={handleDeleteDiaryEntry}
              onAskAi={handleAskAi}
            />
          )}

          {activeSection === 'finanzas' && (
            <FinancesView
              categories={INITIAL_FINANCE_CATEGORIES}
              movements={movements}
              accounts={financeAccounts}
              debts={financeDebts}
              customCategories={customFinanceCategories}
              categorySpaceOverrides={categorySpaceOverrides}
              paymentMethods={paymentMethods}
              spaces={spaces}
              currency={preferences.currency}
              sheetsConnection={sheetsConnection}
              onUpdateSheetsConnection={setSheetsConnection}
              onAddMovement={handleAddMovement}
              onUpdateMovement={handleUpdateMovement}
              onDeleteMovement={handleDeleteMovement}
              onReplaceMovements={handleReplaceMovements}
              onUpdateAccounts={setFinanceAccounts}
              onUpdateDebts={setFinanceDebts}
              onUpdateCustomCategories={setCustomFinanceCategories}
              onUpdateCategorySpaceOverrides={setCategorySpaceOverrides}
              onUpdatePaymentMethods={setPaymentMethods}
            />
          )}

          {activeSection === 'biblioteca' && (
            <LibraryView
              entries={library}
              aiMemories={aiMemories}
              spaces={spaces}
              onAddEntry={handleAddLibraryEntry}
              onUpdateEntry={handleUpdateLibraryEntry}
              onDeleteEntry={handleDeleteLibraryEntry}
              onAddMemory={handleAddMemory}
              onUpdateMemory={handleUpdateMemory}
              onDeleteMemory={handleDeleteMemory}
            />
          )}

          {activeSection === 'configuracion' && (
            <SettingsView
              preferences={preferences}
              storageHealth={storageHealth}
              dataSummary={{
                diaryCount: diary.length,
                movementsCount: movements.length,
                goalsCount: goals.length,
                peopleCount: relationshipPeople.length,
                interactionsCount: relationshipInteractions.length,
                conversationsCount: conversations.length,
                memoriesCount: aiMemories.length,
                libraryCount: library.length,
              }}
              authUser={authUser}
              syncState={syncState}
              migrationMarker={migrationMarker}
              onSavePreferences={setPreferences}
              onExportBackup={handleExportBackup}
              onClearConversations={handleClearConversations}
              onResetAllData={handleResetAllData}
              onOpenAuthModal={handleOpenAuthModal}
              onSignOutSupabase={handleSignOutSupabase}
              onForceSyncCloud={handleForceSyncCloud}
              onOpenMigrationModal={handleOpenMigrationModal}
            />
          )}
        </main>
      </div>

      <AiAssistantDrawer
        open={aiOpen}
        onToggle={() => setAiOpen((prev) => !prev)}
        onClose={() => setAiOpen(false)}
        activeSection={activeSection}
        preferences={preferences}
        energy={energy}
        hasWellbeingCheckIn={hasWellbeingCheckIn}
        evolution={evolution}
        intentions={intentions}
        movements={movements}
        spaces={spaces}
        relationshipPeople={relationshipPeople}
        relationshipInteractions={relationshipInteractions}
        memory={compactMemory}
        initialPrompt={aiInitialPrompt}
        onClearInitialPrompt={() => setAiInitialPrompt(null)}
        onOpenAdaptivePlanning={openAdaptiveModal}
        onQuickAddIntention={handleAddIntention}
        onNavigate={handleSelectSection}
        onOpenSpace={handleOpenSpaceFromAnywhere}
      />

      <AdaptivePlanningModal
        open={adaptiveOpen}
        scope={adaptiveScope}
        initialMessage={adaptiveInitialMessage}
        onClose={() => {
          setAdaptiveOpen(false);
          setAdaptiveInitialMessage(null);
        }}
        context={adaptiveContext}
        onApplyReorganization={handleApplyReorganization}
      />

      <SupabaseAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialMode={authModalMode}
        defaultName={preferences.name}
      />

      {authUser && (
        <MigrationModal
          open={migrationModalOpen}
          onClose={() => setMigrationModalOpen(false)}
          userId={authUser.id}
          userEmail={authUser.email}
          localSnapshot={migrationSnapshot}
          hasExistingRemoteData={hasRemoteDataForMigration}
          onMigrationVerified={async () => {
            setMigrationMarker(getMigrationMarker(authUser.id));
            const refreshed = await balanceRepository.pullFromCloud(authUser.id);
            if (refreshed.ok && refreshed.state) {
              skipNextCloudSyncRef.current = true;
              prevSyncedSnapshotRef.current = refreshed.state;
              applyDomainSnapshot(refreshed.state);
            }
          }}
        />
      )}
    </div>
  );
}
