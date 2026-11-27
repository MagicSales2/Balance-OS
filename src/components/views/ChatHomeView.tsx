import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Check,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  CapturedSignal,
  Commitment,
  DailyIntention,
  EnergyState,
  EvolutionPoint,
  FinanceMovement,
  LibraryEntry,
  LifeSpace,
  MoodOption,
  NavSection,
  RelationshipInteraction,
  RelationshipPerson,
  StoredConversationTurn,
  UserPreferences,
} from '../../types/balance';
import {
  AdaptiveContextSnapshot,
  AdaptiveScope,
  interpretAndPlan,
  ProposalActionType,
  ReorganizationSuggestion,
} from '../../utils/adaptivePlanning';
import { extractStructuredCaptures } from '../../utils/aiCaptureEngine';
import { CompactUserMemory } from '../../utils/aiMemoryEngine';
import {
  buildMoodDailySuggestion,
  formatCurrentDateMeta,
  getMoodDisplayLabel,
} from '../../utils/moodAnalytics';
import {
  answerRelationalQuery,
  extractRelationalInteraction,
  generateProactiveFollowUpForInteraction,
  RelationalExtractionResult,
} from '../../utils/relationalIntelligence';

interface ChatHomeViewProps {
  preferences: UserPreferences;
  energy: EnergyState;
  hasWellbeingCheckIn: boolean;
  onUpdateEnergy: (next: EnergyState) => void;
  evolution: EvolutionPoint[];
  intentions: DailyIntention[];
  commitments: Commitment[];
  movements: FinanceMovement[];
  spaces: LifeSpace[];
  relationshipPeople: RelationshipPerson[];
  relationshipInteractions: RelationshipInteraction[];
  relationshipCategories: string[];
  storedConversations: StoredConversationTurn[];
  onPersistConversations: (next: StoredConversationTurn[]) => void;
  adaptiveContext: AdaptiveContextSnapshot;
  memory: CompactUserMemory;
  onToggleIntention: (id: string) => void;
  onCompleteIntention: (id: string) => void;
  onAddIntention: (title: string, spaceId: string) => void;
  onAddCommitment: (commitment: Commitment) => void;
  onAddMovement: (movement: FinanceMovement) => void;
  onAddLibraryEntry: (entry: LibraryEntry) => void;
  onRecordRelationalInteraction: (extraction: RelationalExtractionResult) => void;
  onSyncTodayDiary: (params: { highlight?: string; chatTopic?: string }) => void;
  onApplyReorganization: (
    acceptedSuggestions: ReorganizationSuggestion[],
    scope: AdaptiveScope
  ) => void;
  onNavigate: (section: NavSection) => void;
  onOpenSpace: (spaceId: string) => void;
}

interface ChatTurn {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  proactiveQuestion?: string;
  capturedSignals?: CapturedSignal[];
  suggestions?: ReorganizationSuggestion[];
  applied?: boolean;
  showFocusChecklist?: boolean;
  quickAction?: {
    label: string;
    type: 'navigate' | 'open_space';
    section?: NavSection;
    spaceId?: string;
  };
}

const QUICK_MOODS: MoodOption[] = [
  'Muy bien',
  'Bien',
  'Neutral',
  'Cansado',
  'Estresado',
  'Ansioso',
  'Triste',
  'Frustrado',
  'Otro',
];

const ACTION_LABELS: Record<ProposalActionType, { label: string; colorClass: string }> = {
  mantener: { label: 'Mantener', colorClass: 'text-[#5E8371]' },
  reprogramar: { label: 'Mover', colorClass: 'text-[#135D66]' },
  dividir: { label: 'En pasos', colorClass: 'text-[#7D71A8]' },
  aplazar: { label: 'Para después', colorClass: 'text-[#52687A]' },
  descanso: { label: 'Descanso', colorClass: 'text-[#5E8371]' },
};

export function ChatHomeView({
  preferences,
  energy,
  hasWellbeingCheckIn,
  onUpdateEnergy,
  evolution,
  intentions,
  commitments,
  movements,
  spaces,
  relationshipPeople,
  relationshipInteractions,
  relationshipCategories,
  storedConversations,
  onPersistConversations,
  adaptiveContext,
  memory,
  onToggleIntention,
  onCompleteIntention,
  onAddIntention,
  onAddCommitment,
  onAddMovement,
  onAddLibraryEntry,
  onRecordRelationalInteraction,
  onSyncTodayDiary,
  onApplyReorganization,
  onNavigate,
  onOpenSpace,
}: ChatHomeViewProps) {
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>(() =>
    storedConversations.map((c) => ({
      id: c.id,
      sender: c.sender,
      text: c.text,
      proactiveQuestion: c.proactiveQuestion,
      capturedSignals: c.capturedSignals,
    }))
  );
  const [isThinking, setIsThinking] = useState(false);
  const [showCustomMoodInput, setShowCustomMoodInput] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const allowAutoDiary = preferences.privacy?.allowAutoDiary !== false;
  const allowRelationalMemory = preferences.privacy?.allowRelationalMemory !== false;
  const allowFinancialCapture = preferences.privacy?.allowFinancialCapture !== false;

  // Sync if conversations were cleared externally from Settings
  useEffect(() => {
    if (storedConversations.length === 0 && turns.length > 0) {
      setTurns([]);
    }
  }, [storedConversations.length]);

  const appendTurn = (nextTurn: ChatTurn) => {
    setTurns((prev) => {
      const updated = [...prev, nextTurn];
      const serializable: StoredConversationTurn[] = updated
        .slice(-40)
        .map((t) => ({
          id: t.id,
          sender: t.sender,
          text: t.text,
          createdAt: new Date().toISOString(),
          proactiveQuestion: t.proactiveQuestion,
          capturedSignals: t.capturedSignals,
        }));
      onPersistConversations(serializable);
      return updated;
    });
  };

  const todayMeta = formatCurrentDateMeta();
  const activeIntentions = intentions.filter((i) => !i.postponedTo);
  const pendingIntentions = activeIntentions.filter((i) => !i.completed);
  const completedCount = activeIntentions.filter((i) => i.completed).length;
  const upcomingCommitments = commitments.filter((c) => !c.completed).slice(0, 3);

  const moodDailyHint = useMemo(
    () =>
      buildMoodDailySuggestion({
        energy,
        hasWellbeingCheckIn,
        evolution,
        intentions,
      }),
    [energy, hasWellbeingCheckIn, evolution, intentions]
  );

  useEffect(() => {
    if (turns.length > 0 || isThinking) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [turns, isThinking]);

  const handleQuickMood = (mood: MoodOption) => {
    if (mood === 'Otro') {
      setShowCustomMoodInput(true);
      onUpdateEnergy({ ...energy, emotionalLabel: 'Otro' });
      return;
    }
    setShowCustomMoodInput(false);
    onUpdateEnergy({ ...energy, emotionalLabel: mood, customMoodText: '' });
    if (allowAutoDiary) {
      onSyncTodayDiary({ highlight: `Estado de ánimo marcado: ${mood}` });
    }
  };

  const handleSend = (rawText?: string) => {
    const content = (rawText ?? input).trim();
    if (!content || isThinking) return;

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: content,
    };

    appendTurn(userTurn);
    if (!rawText) setInput('');
    setIsThinking(true);

    setTimeout(() => {
      const q = content.toLowerCase();

      // 1. Run silent structured capture engine on natural language
      const captures = extractStructuredCaptures({
        text: content,
        energy,
        intentions,
        spaces,
      });

      const capturedSignals: CapturedSignal[] = [];
      let nextAdaptiveContext = adaptiveContext;

      if (captures.energyPatch) {
        const nextEnergy: EnergyState = {
          ...energy,
          ...captures.energyPatch,
        };
        onUpdateEnergy(nextEnergy);
        nextAdaptiveContext = {
          ...adaptiveContext,
          energy: nextEnergy,
          hasWellbeingCheckIn: true,
        };
        if (captures.detectedMood) {
          capturedSignals.push({
            id: `sig-mood-${Date.now()}`,
            kind: 'mood',
            label: `Ánimo: ${captures.detectedMood}`,
          });
        }
        if (
          captures.energyPatch.physical !== undefined ||
          captures.energyPatch.mental !== undefined
        ) {
          capturedSignals.push({
            id: `sig-energy-${Date.now()}`,
            kind: 'energy',
            label: 'Energía actualizada',
          });
        }
      }

      if (captures.completedIntentionIds.length > 0) {
        captures.completedIntentionIds.forEach((id) => onCompleteIntention(id));
        captures.completedIntentionTitles.forEach((title, idx) => {
          capturedSignals.push({
            id: `sig-done-${Date.now()}-${idx}`,
            kind: 'task_completed',
            label: `Completado: ${title.slice(0, 32)}${title.length > 32 ? '...' : ''}`,
          });
        });
      }

      if (captures.newMovement && allowFinancialCapture) {
        onAddMovement({
          ...captures.newMovement,
          origin: 'conversacional',
          createdAt: new Date().toISOString(),
        });
        capturedSignals.push({
          id: `sig-fin-${Date.now()}`,
          kind: 'finance',
          label: `${captures.newMovement.type === 'ingreso' ? 'Ingreso' : 'Gasto'}: $${captures.newMovement.amount.toLocaleString('es-CO')} COP`,
        });
      }

      if (captures.newCommitment) {
        onAddCommitment(captures.newCommitment);
        capturedSignals.push({
          id: `sig-com-${Date.now()}`,
          kind: 'commitment',
          label: `Agendado: ${captures.newCommitment.dateLabel} ${captures.newCommitment.startTime}`,
        });
      }

      if (captures.newLibraryEntry) {
        onAddLibraryEntry({
          ...captures.newLibraryEntry,
          origin: 'conversacional',
        });
        capturedSignals.push({
          id: `sig-lib-${Date.now()}`,
          kind: 'note',
          label: `${captures.newLibraryEntry.category} guardada`,
        });
      }

      if (captures.newIntention) {
        onAddIntention(captures.newIntention.title, captures.newIntention.spaceId);
        capturedSignals.push({
          id: `sig-task-${Date.now()}`,
          kind: 'task_added',
          label: `Pendiente en ${captures.newIntention.spaceName}`,
        });
      }

      // 1b. Automatic relational memory extraction (only when permitted in Configuración)
      const relExtraction = allowRelationalMemory
        ? extractRelationalInteraction({
            text: content,
            people: relationshipPeople,
            energy: nextAdaptiveContext.energy,
            hasWellbeingCheckIn: nextAdaptiveContext.hasWellbeingCheckIn,
            customCategories: relationshipCategories,
          })
        : null;

      if (relExtraction) {
        onRecordRelationalInteraction({
          ...relExtraction,
          interaction: {
            ...relExtraction.interaction,
            origin: 'conversacional',
          },
        });
        capturedSignals.push({
          id: `sig-rel-${Date.now()}`,
          kind: 'relationship',
          label: `Relaciones: ${relExtraction.personName}`,
        });
      }

      // Keep today's AI diary synced when permitted in Configuración
      const shouldRecordTopic =
        content.length >= 12 &&
        q !== 'iniciemos' &&
        q !== 'ver resumen' &&
        q !== 'resumen';

      const diaryHighlight =
        captures.diaryHighlights[0] ??
        (relExtraction
          ? `Interacción con ${relExtraction.personName} (${relExtraction.interaction.userFeeling})`
          : undefined);

      if (allowAutoDiary && (diaryHighlight || shouldRecordTopic)) {
        onSyncTodayDiary({
          highlight: diaryHighlight,
          chatTopic: shouldRecordTopic ? content : undefined,
        });
        capturedSignals.push({
          id: `sig-diary-${Date.now()}`,
          kind: 'diary',
          label: 'Mi diario actualizado',
        });
      }

      // 1c. If a real relational interaction was captured and user is not reorganizing their day, respond empathetically & objectively
      if (relExtraction && !q.includes('reorganiz') && !q.includes('modific')) {
        const nextPeople = relExtraction.newPersonDraft
          ? [relExtraction.newPersonDraft, ...relationshipPeople]
          : relationshipPeople;
        const nextInteractions = [relExtraction.interaction, ...relationshipInteractions];
        const followUp = generateProactiveFollowUpForInteraction(
          relExtraction,
          nextPeople,
          nextInteractions
        );

        const initLabel =
          relExtraction.interaction.initiative === 'yo'
            ? 'Registré que tú tomaste la iniciativa.'
            : relExtraction.interaction.initiative === 'otra_persona'
              ? `Registré que ${relExtraction.personName} tomó la iniciativa.`
              : relExtraction.interaction.initiative === 'mutua'
                ? 'Registré que la iniciativa fue mutua.'
                : '';

        const perceptionLine = relExtraction.interaction.perceptionNote
          ? ` Separé ese hecho de tu percepción ("${relExtraction.interaction.perceptionNote}") para que puedas mirarlo con objetividad más adelante.`
          : '';

        const personIntro = relExtraction.isNewPerson
          ? `Creé el perfil de ${relExtraction.personName} en Relaciones y conexiones y guardé este momento.`
          : `Guardé este momento en tu historial con ${relExtraction.personName} dentro de Relaciones y conexiones.`;

        const feelingLine = `Emoción registrada: ${relExtraction.interaction.userFeeling}.`;

        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `${personIntro} ${feelingLine} ${initLabel}${perceptionLine}`.replace(/\s+/g, ' ').trim(),
          proactiveQuestion: followUp ?? undefined,
          capturedSignals,
          quickAction: {
            label: 'Abrir Relaciones y conexiones',
            type: 'open_space',
            spaceId: 'relaciones',
          },
        });
        setIsThinking(false);
        return;
      }

      // 1d. Grounded relational memory queries (evolution, initiative, calmest people, patterns, cross-domain)
      const relationalAnswer = answerRelationalQuery({
        query: content,
        people: relationshipPeople,
        interactions: relationshipInteractions,
        evolution,
        intentions,
        movements,
        spaces,
      });

      if (relationalAnswer && !q.includes('reorganiz') && !q.includes('modific')) {
        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: relationalAnswer.text,
          proactiveQuestion: relationalAnswer.proactiveQuestion,
          capturedSignals: capturedSignals.length > 0 ? capturedSignals : undefined,
          quickAction: {
            label: 'Abrir Relaciones y conexiones',
            type: 'open_space',
            spaceId: 'relaciones',
          },
        });
        setIsThinking(false);
        return;
      }

      // 2. Build strictly grounded response from CompactUserMemory
      const isPureCaptureOnly =
        (Boolean(captures.newMovement && allowFinancialCapture) ||
          Boolean(captures.newCommitment) ||
          Boolean(captures.newLibraryEntry) ||
          Boolean(captures.newIntention) ||
          captures.completedIntentionIds.length > 0) &&
        !q.includes('reorganiz') &&
        !q.includes('modific') &&
        !q.includes('estrateg') &&
        !q.includes('débil') &&
        !q.includes('debil') &&
        !q.includes('psicólog') &&
        !q.includes('psicolog') &&
        !q.includes('psiquiatr');

      if (isPureCaptureOnly) {
        const ackParts: string[] = [];
        if (captures.completedIntentionTitles.length > 0) {
          ackParts.push(
            `marqué como completado "${captures.completedIntentionTitles[0]}"`
          );
        }
        if (captures.newMovement && allowFinancialCapture) {
          ackParts.push(
            `registré tu ${captures.newMovement.type} de $${captures.newMovement.amount.toLocaleString('es-CO')} COP en ${captures.newMovement.spaceName}`
          );
        }
        if (captures.newCommitment) {
          ackParts.push(
            `agendé "${captures.newCommitment.title}" para ${captures.newCommitment.dateLabel} a las ${captures.newCommitment.startTime}`
          );
        }
        if (captures.newIntention) {
          ackParts.push(
            `sumé "${captures.newIntention.title}" a ${captures.newIntention.spaceName}`
          );
        }
        if (captures.newLibraryEntry) {
          ackParts.push(
            `guardé esa ${captures.newLibraryEntry.category.toLowerCase()} en Mi biblioteca`
          );
        }
        if (captures.detectedMood) {
          ackParts.push(
            `dejé guardado en tu historial que hoy te sientes "${captures.detectedMood}"`
          );
        }

        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Listo: ${ackParts.join(', ')}${allowAutoDiary ? ' y actualicé tu resumen de hoy en Mi diario' : ''}. ¿Quieres ajustar algo más del día o seguimos así?`,
          capturedSignals,
          quickAction:
            captures.newMovement && allowFinancialCapture
              ? { label: 'Ver Finanzas', type: 'navigate', section: 'finanzas' }
              : captures.newCommitment
                ? { label: 'Ver Planificación', type: 'navigate', section: 'planificacion' }
                : { label: 'Ver Mi diario', type: 'navigate', section: 'diario' },
        });
        setIsThinking(false);
        return;
      }

      // Start the day ("Iniciemos", "Empecemos", "Arranquemos")
      if (
        q === 'iniciemos' ||
        q === 'iniciar' ||
        q.includes('iniciemos') ||
        q.includes('empecemos') ||
        q.includes('arranquemos') ||
        q.includes('me parece bien') ||
        q.includes('así está bien') ||
        q.includes('asi esta bien')
      ) {
        const firstTask = pendingIntentions[0];
        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: firstTask
            ? `Perfecto, iniciamos. Tu primer bloque sugerido es "${firstTask.title}" (${firstTask.spaceName}). Solo cuéntame aquí lo que vayas logrando, gastando o sintiendo y yo registro todo en tus módulos y en Mi diario.`
            : 'Perfecto, tienes el día despejado. Solo cuéntame qué vayas haciendo o sintiendo hoy y yo lo registro automáticamente.',
          capturedSignals: capturedSignals.length > 0 ? capturedSignals : undefined,
          showFocusChecklist: pendingIntentions.length > 0,
          quickAction: {
            label: 'Ver resumen completo',
            type: 'navigate',
            section: 'resumen',
          },
        });
        setIsThinking(false);
        return;
      }

      // Weak areas, life balance, productivity & strategy (strictly grounded in CompactUserMemory)
      if (
        q.includes('débil') ||
        q.includes('debil') ||
        q.includes('estrateg') ||
        q.includes('balance') ||
        q.includes('productiv') ||
        q.includes('mejorar')
      ) {
        const weakList = memory.balance.weakAreas
          .map((w) => `${w.label} (${w.presence}%)`)
          .join(' y ');
        const strongArea = memory.balance.strongAreas[0];
        const moodLine =
          memory.moodHistory.totalEntries > 0 && memory.moodHistory.predominantMood
            ? `En tus ${memory.moodHistory.totalEntries} registros emocionales predomina "${memory.moodHistory.predominantMood}" (promedio ${memory.moodHistory.avgMoodScore?.toFixed(1)}/10).`
            : 'Aún no tienes histórico emocional acumulado, pero cada vez que me cuentes cómo te sientes lo cruzaré con tu avance.';

        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: `Con base únicamente en tus datos reales: hoy llevas ${memory.today.completedTasksCount}/${memory.today.totalTasksCount} pendientes completados (${memory.today.completionRate}%). Tu mayor foco está en ${strongArea?.label ?? 'Trabajo y proyectos'} (${strongArea?.presence ?? 0}%), mientras tus áreas más descuidadas son ${weakList}. ${moodLine} Estrategia concreta: 1) limita Magia Pastelera a un bloque medido, 2) protege 30 min para Proyectos con IA, y 3) suma hoy o esta semana un pequeño espacio para ${memory.balance.weakAreas[0]?.label ?? 'Bienestar'}.`,
          capturedSignals: capturedSignals.length > 0 ? capturedSignals : undefined,
          quickAction: {
            label: 'Ver Mi balance en Resumen',
            type: 'navigate',
            section: 'resumen',
          },
        });
        setIsThinking(false);
        return;
      }

      // Diary summary query
      if (
        q.includes('diario') ||
        q.includes('resumen del día') ||
        q.includes('resumen de hoy') ||
        q.includes('qué pasó hoy') ||
        q.includes('que paso hoy')
      ) {
        const latest = memory.recentDiary[0];
        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: latest
            ? `Tu diario de ${latest.dateLabel} ya está actualizado con lo más relevante: "${latest.summary}". Puedes revisarlo o agregar una nota personal en Mi diario.`
            : 'Acabo de inicializar el resumen de hoy en Mi diario con tu estado actual. A medida que hablemos o completes tareas, lo iré actualizando en formato corto.',
          capturedSignals: capturedSignals.length > 0 ? capturedSignals : undefined,
          quickAction: { label: 'Abrir Mi diario', type: 'navigate', section: 'diario' },
        });
        setIsThinking(false);
        return;
      }

      // Psychologist / psychiatrist / mood patterns query
      if (
        q.includes('psicólog') ||
        q.includes('psicolog') ||
        q.includes('psiquiatr') ||
        q.includes('terap') ||
        q.includes('especialist') ||
        q.includes('tratamient') ||
        q.includes('patrón') ||
        q.includes('patron') ||
        q.includes('ánimo') ||
        q.includes('animo') ||
        q.includes('evoluci')
      ) {
        if (memory.moodHistory.totalEntries === 0 && !captures.detectedMood) {
          appendTurn({
            id: `a-${Date.now()}`,
            sender: 'assistant',
            text: 'Todavía no tienes registros emocionales previos. Cuéntame aquí cómo te sientes o marca una opción arriba y empezaré a construir tu historial y el resumen exportable para tu psicólogo o psiquiatra.',
            quickAction: {
              label: 'Abrir Mi evolución',
              type: 'navigate',
              section: 'evolucion',
            },
          });
        } else {
          const entriesCount =
            memory.moodHistory.totalEntries + (captures.detectedMood ? 1 : 0);
          const topMood =
            captures.detectedMood ?? memory.moodHistory.predominantMood ?? 'variado';
          const detail =
            memory.moodHistory.topPattern ?? memory.moodHistory.recentTrendLabel;
          appendTurn({
            id: `a-${Date.now()}`,
            sender: 'assistant',
            text: `Con ${entriesCount} registro(s) reales en tu historial, destaca "${topMood}". ${detail} En Mi evolución puedes ver tus gráficas históricas y copiar o descargar el Resumen para especialista.`,
            capturedSignals: capturedSignals.length > 0 ? capturedSignals : undefined,
            quickAction: {
              label: 'Ver Mi evolución y resumen para especialista',
              type: 'navigate',
              section: 'evolucion',
            },
          });
        }
        setIsThinking(false);
        return;
      }

      // Direct navigation queries
      if (q.includes('ver resumen') || q === 'resumen') {
        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: 'Puedes abrir tu Resumen para ver visualmente tu balance de vida, espacios y pendientes.',
          quickAction: { label: 'Abrir Resumen', type: 'navigate', section: 'resumen' },
        });
        setIsThinking(false);
        return;
      }

      if (q.includes('finanz') && !captures.newMovement) {
        appendTurn({
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text:
            memory.finances.movementsCount > 0
              ? `Llevas ${memory.finances.movementsCount} movimiento(s) registrado(s): ingresos $${memory.finances.totalIncome.toLocaleString('es-CO')} COP, gastos $${memory.finances.totalExpenses.toLocaleString('es-CO')} COP (balance $${memory.finances.netBalance.toLocaleString('es-CO')} COP). También puedes decirme aquí "gasté 50.000 en..." y lo registro al instante.`
              : 'Aún no tienes movimientos registrados ($0 COP). Puedes contarme aquí mismo "gasté 60.000 en Meta Ads" o "vendí 95.000 de Amor Perfecto" y yo lo registro automáticamente en Finanzas.',
          quickAction: { label: 'Ver Finanzas', type: 'navigate', section: 'finanzas' },
        });
        setIsThinking(false);
        return;
      }

      // Reorganization / day adjustment proposal (NEVER applies automatically without confirmation)
      const scope: AdaptiveScope = q.includes('semana') ? 'week' : 'day';
      const proposal = interpretAndPlan(nextAdaptiveContext, content, scope);

      appendTurn({
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: `${proposal.assistantReply} Revisa esta propuesta y confírmame si quieres aplicarla.`,
        capturedSignals: capturedSignals.length > 0 ? capturedSignals : undefined,
        suggestions: proposal.suggestions,
      });
      setIsThinking(false);
    }, 300);
  };

  const toggleSuggestionInTurn = (turnId: string, sugId: string) => {
    setTurns((prev) =>
      prev.map((turn) => {
        if (turn.id !== turnId || !turn.suggestions || turn.applied) return turn;
        return {
          ...turn,
          suggestions: turn.suggestions.map((s) =>
            s.id === sugId
              ? { ...s, status: s.status === 'accepted' ? 'discarded' : 'accepted' }
              : s
          ),
        };
      })
    );
  };

  const applyTurnSuggestions = (turn: ChatTurn) => {
    if (!turn.suggestions || turn.applied) return;
    const accepted = turn.suggestions.filter((s) => s.status === 'accepted');
    if (accepted.length === 0) return;

    onApplyReorganization(accepted, 'day');
    onSyncTodayDiary({
      highlight: `Plan del día reorganizado (${accepted.length} ajuste${accepted.length > 1 ? 's' : ''})`,
    });
    setTurns((prev) =>
      prev.map((t) => (t.id === turn.id ? { ...t, applied: true } : t))
    );
  };

  const executeQuickAction = (turn: ChatTurn) => {
    if (!turn.quickAction) return;
    const { type, section, spaceId } = turn.quickAction;
    if (type === 'navigate' && section) {
      onNavigate(section);
      return;
    }
    if (type === 'open_space' && spaceId) {
      onOpenSpace(spaceId);
    }
  };

  const handleResetChat = () => {
    setTurns([]);
    setInput('');
    onPersistConversations([]);
  };

  const weakArea = memory.balance.weakAreas[0];

  return (
    <div className="max-w-[740px] mx-auto w-full flex flex-col min-h-[calc(100vh-8.5rem)] justify-between">
      {/* Conversational Thread */}
      <div className="flex-1 space-y-6 pb-8">
        {/* Initial Assistant Message: Daily Suggested Plan + Important Notes */}
        <div className="flex items-start gap-3.5 pt-2">
          <div className="w-8 h-8 rounded-xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>

          <div className="flex-1 min-w-0 space-y-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#5E8371]">
                {todayMeta.headerDateLabel}
                {preferences.city ? ` · ${preferences.city}` : ''}
              </p>
              <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#172121]">
                {preferences.name.trim()
                  ? `Hola, ${preferences.name}. Este es tu día`
                  : 'Hola. Este es el plan sugerido para hoy'}
              </h1>
              <p className="text-sm text-[#52605E] leading-relaxed pt-0.5">
                {moodDailyHint}
              </p>
            </div>

            {/* Plan sugerido del día (limpio y accionable) */}
            <div className="bg-white border border-[#E5EAE8] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#768482]">
                  Plan sugerido para hoy
                </p>
                <span className="text-xs text-[#768482] tabular-nums">
                  {completedCount}/{activeIntentions.length} completados
                </span>
              </div>

              {activeIntentions.length === 0 ? (
                <p className="text-sm text-[#52605E]">
                  No tienes pendientes cargados para hoy. Cuéntame abajo qué quieres lograr o descansar hoy.
                </p>
              ) : (
                <div className="divide-y divide-[#EFF2F1]">
                  {activeIntentions.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleIntention(item.id)}
                        aria-label={`Completar "${item.title}"`}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          item.completed
                            ? 'bg-[#5E8371] border-[#5E8371] text-white'
                            : 'bg-white border-[#CBD5D3] hover:border-[#135D66]'
                        }`}
                      >
                        {item.completed && <Check className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm leading-snug ${
                            item.completed
                              ? 'text-[#768482] line-through'
                              : 'text-[#172121]'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-[#768482] mt-0.5">
                          {item.spaceName}
                          {item.isSuggestedInitial ? ' · Pendiente inicial sugerido' : ''}
                          {item.timeWindow !== 'Flexible' ? ` · ${item.timeWindow}` : ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Cosas importantes (solo datos reales) */}
              <div className="pt-3 border-t border-[#EFF2F1] space-y-1.5">
                <p className="text-xs font-medium text-[#4E5D5B]">
                  Cosas importantes
                </p>
                <ul className="space-y-1 text-xs text-[#52605E] leading-relaxed">
                  <li>
                    •{' '}
                    {upcomingCommitments.length > 0
                      ? `Compromisos agendados: ${upcomingCommitments
                          .map((c) => `${c.title} (${c.dateLabel} ${c.startTime})`)
                          .join(', ')}.`
                      : 'Sin compromisos fijos agendados hoy: tienes margen flexible para priorizar.'}
                  </li>
                  <li>
                    •{' '}
                    {hasWellbeingCheckIn
                      ? `Ánimo hoy: ${getMoodDisplayLabel(
                          energy.emotionalLabel,
                          energy.customMoodText
                        )} · Área que pide más espacio: ${weakArea?.label ?? 'Bienestar'}.`
                      : weakArea
                        ? `Área que pide más espacio ahora: ${weakArea.label} (${weakArea.presence}%).`
                        : 'Foco actual: optimizar Magia Pastelera para liberar tiempo hacia tus proyectos con IA.'}
                  </li>
                </ul>
              </div>
            </div>

            {/* Discreet 1-click mood bar */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[#768482] mr-1">¿Cómo te sientes hoy?</span>
                {QUICK_MOODS.map((mood) => {
                  const active = hasWellbeingCheckIn && energy.emotionalLabel === mood;
                  return (
                    <button
                      key={mood}
                      type="button"
                      onClick={() => handleQuickMood(mood)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F3F1F8] text-[#7D71A8]'
                          : 'bg-white border border-[#E5EAE8] text-[#52605E] hover:border-[#7D71A8]/50 hover:text-[#172121]'
                      }`}
                    >
                      {mood}
                    </button>
                  );
                })}
              </div>

              {(showCustomMoodInput || energy.emotionalLabel === 'Otro') && (
                <input
                  type="text"
                  value={energy.customMoodText}
                  onChange={(e) =>
                    onUpdateEnergy({
                      ...energy,
                      emotionalLabel: 'Otro',
                      customMoodText: e.target.value,
                    })
                  }
                  placeholder="Escribe cómo te sientes hoy..."
                  className="w-full max-w-xs px-3 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#7D71A8]"
                />
              )}
            </div>

            <p className="text-sm text-[#172121]">
              ¿Deseas que modifiquemos tu día o iniciamos con este plan?
            </p>
          </div>
        </div>

        {/* Dynamic Chat Turns */}
        {turns.map((turn) => {
          if (turn.sender === 'user') {
            return (
              <div key={turn.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-2xl bg-[#135D66] text-white px-4 py-2.5 text-sm leading-relaxed">
                  {turn.text}
                </div>
              </div>
            );
          }

          const acceptedCount =
            turn.suggestions?.filter((s) => s.status === 'accepted').length ?? 0;

          return (
            <div key={turn.id} className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0 space-y-3">
                <p className="text-sm text-[#172121] leading-relaxed">{turn.text}</p>

                {/* Thoughtful proactive follow-up question when context warrants it */}
                {turn.proactiveQuestion && (
                  <div className="bg-[#FAF9FC] border border-[#E5E0F0] rounded-xl px-3.5 py-2.5 space-y-1">
                    <p className="text-[11px] font-medium text-[#7D71A8]">
                      Pregunta para reflexionar
                    </p>
                    <p className="text-xs text-[#34403E] leading-relaxed">
                      {turn.proactiveQuestion}
                    </p>
                  </div>
                )}

                {/* Subtle grounded capture confirmations */}
                {turn.capturedSignals && turn.capturedSignals.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-[#768482]">Registrado:</span>
                    {turn.capturedSignals.map((sig) => (
                      <span
                        key={sig.id}
                        className="px-2 py-0.5 rounded-md bg-[#EEF4F0] text-[#4E6E5D] font-medium"
                      >
                        {sig.label}
                      </span>
                    ))}
                  </div>
                )}

                {/* Inline focus checklist when user says "Iniciemos" */}
                {turn.showFocusChecklist && pendingIntentions.length > 0 && (
                  <div className="bg-white border border-[#E5EAE8] rounded-2xl p-4 space-y-2.5">
                    {pendingIntentions.slice(0, 3).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onToggleIntention(item.id)}
                        className="w-full flex items-center gap-3 text-left text-sm text-[#172121] hover:text-[#135D66] transition-colors cursor-pointer"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            item.completed
                              ? 'bg-[#5E8371] border-[#5E8371] text-white'
                              : 'border-[#CBD5D3] bg-white'
                          }`}
                        >
                          {item.completed && <Check className="w-3 h-3" />}
                        </span>
                        <span className={item.completed ? 'line-through text-[#768482]' : ''}>
                          {item.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Inline reorganization suggestions (requires explicit user confirmation) */}
                {turn.suggestions && turn.suggestions.length > 0 && (
                  <div className="bg-white border border-[#E5EAE8] rounded-2xl p-4 space-y-3">
                    <div className="divide-y divide-[#EFF2F1]">
                      {turn.suggestions.map((sug) => {
                        const badge = ACTION_LABELS[sug.actionType];
                        const accepted = sug.status === 'accepted';
                        return (
                          <div
                            key={sug.id}
                            className={`py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3 transition-opacity ${
                              accepted ? 'opacity-100' : 'opacity-50'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                <span className={`font-medium ${badge.colorClass}`}>
                                  {badge.label}
                                </span>
                                <span className="text-[#CBD5D3]" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-mono text-[#135D66] tabular-nums">
                                  {sug.proposedTimeWindow}
                                </span>
                              </div>
                              <p className="text-sm font-medium text-[#172121]">
                                {sug.proposedTitle}
                              </p>
                              <p className="text-xs text-[#768482]">{sug.reason}</p>
                            </div>

                            {!turn.applied && (
                              <button
                                type="button"
                                onClick={() => toggleSuggestionInTurn(turn.id, sug.id)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 cursor-pointer transition-colors ${
                                  accepted
                                    ? 'bg-[#EEF4F0] text-[#5E8371]'
                                    : 'bg-[#F2F5F4] text-[#52605E]'
                                }`}
                              >
                                {accepted ? 'Sí' : 'Incluir'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-[#EFF2F1] flex items-center justify-between gap-3">
                      {turn.applied ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5E8371]">
                          <Check className="w-3.5 h-3.5" />
                          <span>Cambios aplicados a tu día</span>
                        </span>
                      ) : (
                        <>
                          <span className="text-xs text-[#768482]">
                            Nada cambia hasta que lo confirmes
                          </span>
                          <button
                            type="button"
                            disabled={acceptedCount === 0}
                            onClick={() => applyTurnSuggestions(turn)}
                            className="px-4 py-2 rounded-xl text-xs font-medium bg-[#135D66] text-white hover:bg-[#0E4950] disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            Aplicar ajustes ({acceptedCount})
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {turn.quickAction && (
                  <div>
                    <button
                      type="button"
                      onClick={() => executeQuickAction(turn)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#ECF4F5] text-[#135D66] hover:bg-[#DFEEF0] transition-colors cursor-pointer"
                    >
                      <span>{turn.quickAction.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isThinking && (
          <div className="flex items-center gap-3.5">
            <div className="w-8 h-8 rounded-xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <p className="text-xs text-[#768482]">Analizando tus datos...</p>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Sticky ChatGPT/Gemini-style Composer */}
      <div className="sticky bottom-0 pt-3 pb-2 bg-gradient-to-t from-[#F7F8F7] via-[#F7F8F7] to-transparent space-y-3">
        {turns.length === 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {[
              'Iniciemos',
              'Quiero modificar mi día',
              '¿Cuáles son mis áreas débiles y qué estrategia recomiendas?',
              'Resúmeme mi día en el diario',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleSend(chip)}
                className="px-3.5 py-1.5 rounded-xl bg-white border border-[#E5EAE8] text-xs font-medium text-[#4E5D5B] hover:border-[#135D66] hover:text-[#135D66] transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="bg-white border border-[#DCE3E1] focus-within:border-[#135D66] rounded-2xl p-2 pl-4 flex items-center gap-2 shadow-sm transition-colors"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="¿Deseas que modifiquemos tu día o iniciamos?"
            className="flex-1 py-2 text-sm bg-transparent text-[#172121] placeholder:text-[#768482] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!input.trim() || isThinking}
            aria-label="Enviar mensaje"
            className="w-9 h-9 rounded-xl bg-[#135D66] text-white flex items-center justify-center hover:bg-[#0E4950] disabled:opacity-35 transition-colors shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </form>

        <div className="flex items-center justify-between text-[11px] text-[#768482] px-1">
          <span>
            Cuéntame qué sientes, con quién compartiste, qué lograste, gastos o pendientes: todo se registra solo en tus espacios y en Mi diario.
          </span>
          {turns.length > 0 && (
            <button
              type="button"
              onClick={handleResetChat}
              className="inline-flex items-center gap-1 text-[#52605E] hover:text-[#172121] whitespace-nowrap shrink-0 ml-3 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Nueva charla</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
