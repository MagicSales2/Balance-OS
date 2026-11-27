import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import {
  ChatMessage,
  DailyIntention,
  EnergyState,
  EvolutionPoint,
  FinanceMovement,
  LifeSpace,
  NavSection,
  RelationshipInteraction,
  RelationshipPerson,
  UserPreferences,
} from '../../types/balance';
import { AdaptiveScope } from '../../utils/adaptivePlanning';
import {
  analyzeMoodPatterns,
  getMoodCategory,
  getMoodDisplayLabel,
} from '../../utils/moodAnalytics';
import { CompactUserMemory } from '../../utils/aiMemoryEngine';
import { answerRelationalQuery } from '../../utils/relationalIntelligence';

interface AiAssistantDrawerProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  activeSection: NavSection;
  preferences: UserPreferences;
  energy: EnergyState;
  hasWellbeingCheckIn: boolean;
  evolution: EvolutionPoint[];
  intentions: DailyIntention[];
  movements: FinanceMovement[];
  spaces: LifeSpace[];
  relationshipPeople: RelationshipPerson[];
  relationshipInteractions: RelationshipInteraction[];
  memory: CompactUserMemory;
  initialPrompt?: string | null;
  onClearInitialPrompt: () => void;
  onOpenAdaptivePlanning: (scope: AdaptiveScope) => void;
  onQuickAddIntention: (title: string, spaceId: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenSpace: (spaceId: string) => void;
}

interface RichAssistantMessage extends ChatMessage {
  proactiveQuestion?: string;
  action?: {
    label: string;
    type:
      | 'reorganize_day'
      | 'reorganize_week'
      | 'add_intention'
      | 'open_evolution'
      | 'open_diary'
      | 'open_relations';
    payload?: string;
  };
}

const SECTION_SUGGESTIONS: Record<NavSection, string[]> = {
  inicio: [
    'Reorganizar mi día',
    'Analiza mi estado de ánimo y patrones',
    'Priorizar entre Magia Pastelera y proyectos',
  ],
  resumen: [
    'Reorganizar mi día',
    'Analiza mi estado de ánimo y patrones',
    'Priorizar entre Magia Pastelera y proyectos',
  ],
  espacios: [
    '¿Qué espacio necesita atención hoy?',
    'Reducir dependencia de Magia Pastelera',
  ],
  planificacion: [
    'Reorganizar mi semana',
    'Ordenar mis pendientes según mi ánimo',
  ],
  evolucion: [
    'Analiza mis patrones de estado de ánimo',
    'Preparar resumen para mi psicólogo o psiquiatra',
    '¿Cómo mejorar mis metas según cómo me siento?',
  ],
  diario: [
    '¿Cuáles son mis áreas débiles ahora?',
    'Dame una estrategia basada en mi historial',
    'Resúmeme cómo va mi semana',
  ],
  finanzas: [
    '¿Qué conviene registrar primero en Finanzas?',
    'Separar flujo de Magia Pastelera y personal',
  ],
  biblioteca: [
    'Idea para automatizar atención en WhatsApp',
    'Enfoque para proyectos con IA',
  ],
  configuracion: [
    '¿Qué tono me recomiendas?',
    'Personalizar mi perfil',
  ],
};

function generateSimulatedReply(
  query: string,
  section: NavSection,
  preferences: UserPreferences,
  energy: EnergyState,
  hasWellbeingCheckIn: boolean,
  evolution: EvolutionPoint[],
  intentions: DailyIntention[],
  movements: FinanceMovement[],
  spaces: LifeSpace[],
  relationshipPeople: RelationshipPerson[],
  relationshipInteractions: RelationshipInteraction[],
  memory: CompactUserMemory
): { text: string; proactiveQuestion?: string; action?: RichAssistantMessage['action'] } {
  const q = query.toLowerCase();
  const analysis = analyzeMoodPatterns(evolution, intentions, spaces);
  const currentMoodLabel = getMoodDisplayLabel(
    energy.emotionalLabel,
    energy.customMoodText
  );
  const currentMoodCategory = getMoodCategory(
    energy.emotionalLabel,
    energy.customMoodText
  );

  if (q.includes('reorganizar') && q.includes('semana')) {
    return {
      text: 'Podemos ordenar tu semana considerando tus metas y cómo te has sentido últimamente.',
      action: { label: 'Abrir organizador de semana', type: 'reorganize_week' },
    };
  }

  if (q.includes('reorganizar') || (q.includes('organiz') && q.includes('día'))) {
    return {
      text: hasWellbeingCheckIn
        ? `Revisemos tus pendientes tomando en cuenta que hoy te sientes "${currentMoodLabel}".`
        : 'Revisemos juntos tus pendientes y energía para ordenar el día.',
      action: { label: 'Abrir organizador de día', type: 'reorganize_day' },
    };
  }

  const addMatch = query.match(/^(?:añadir|agregar|anotar|recordar)\s+(.+)/i);
  if (addMatch && addMatch[1].trim().length > 2) {
    const cleanTitle = addMatch[1].trim();
    return {
      text: `Puedo sumar "${cleanTitle}" a tu lista de hoy.`,
      action: { label: 'Añadir a Mi día', type: 'add_intention', payload: cleanTitle },
    };
  }

  const namePrefix =
    preferences.name.trim() && preferences.aiTone !== 'Directo y sereno'
      ? `${preferences.name}, `
      : '';

  // Grounded relational memory queries
  const relationalAnswer = answerRelationalQuery({
    query,
    people: relationshipPeople,
    interactions: relationshipInteractions,
    evolution,
    intentions,
    movements,
    spaces,
  });
  if (relationalAnswer) {
    return {
      text: relationalAnswer.text,
      proactiveQuestion: relationalAnswer.proactiveQuestion,
      action: { label: 'Abrir Relaciones y conexiones', type: 'open_relations' },
    };
  }

  // Weak areas & grounded strategy
  if (
    q.includes('débil') ||
    q.includes('debil') ||
    q.includes('estrateg') ||
    q.includes('balance') ||
    q.includes('productiv')
  ) {
    const weakNames = memory.balance.weakAreas.map((w) => `${w.label} (${w.presence}%)`).join(' y ');
    const strongName = memory.balance.strongAreas[0]?.label ?? 'Trabajo y negocio';
    const moodBit = memory.moodHistory.predominantMood
      ? `Tu ánimo predominante es ${memory.moodHistory.predominantMood}.`
      : 'Aún estás construyendo tu historial emocional.';
    return {
      text: `${namePrefix}según tus datos reales: hoy llevas ${memory.today.completedTasksCount}/${memory.today.totalTasksCount} pendientes (${memory.today.completionRate}%). Tu mayor atención está en ${strongName}, mientras tus áreas más descuidadas son ${weakNames}. ${moodBit} Estrategia sugerida: 1) acota Magia Pastelera a un bloque corto, 2) protege 1 avance pequeño en Proyectos con IA, y 3) suma una micro-acción esta semana en ${memory.balance.weakAreas[0]?.label ?? 'Bienestar'}.`,
      action: { label: 'Reorganizar mi día con esta estrategia', type: 'reorganize_day' },
    };
  }

  // Diary query
  if (q.includes('diario') || q.includes('resumen del día') || q.includes('resumen de hoy')) {
    const latestDiary = memory.recentDiary[0];
    return {
      text: latestDiary
        ? `${namePrefix}tu entrada más reciente del diario (${latestDiary.dateLabel}) dice: "${latestDiary.summary}". Puedes ver o editar el historial en Mi diario.`
        : `${namePrefix}tu diario se llena automáticamente a medida que conversas en Inicio y completas acciones del día.`,
      action: { label: 'Abrir Mi diario', type: 'open_diary' },
    };
  }

  // Clinical / psychologist / psychiatrist report query
  if (
    q.includes('psicólog') ||
    q.includes('psicolog') ||
    q.includes('psiquiatr') ||
    q.includes('terap') ||
    q.includes('tratamient') ||
    q.includes('especialist') ||
    q.includes('informe') ||
    q.includes('reporte') ||
    q.includes('consulta')
  ) {
    if (analysis.totalEntries === 0) {
      return {
        text: `${namePrefix}aún no tienes registros guardados en tu historial emocional. En cuanto marques tu estado de ánimo en Inicio o registres un momento en Mi evolución, podrás generar un resumen objetivo con fechas, frecuencias, energía y notas para compartir con tu psicólogo o psiquiatra.`,
        action: { label: 'Ir a Mi evolución', type: 'open_evolution' },
      };
    }

    const topMoodText = analysis.predominantMood
      ? `${analysis.predominantMood.label} (${analysis.predominantMood.percentage}%)`
      : 'variado';

    return {
      text: `${namePrefix}tienes ${analysis.totalEntries} registro(s) listos para compartir en consulta. Estado predominante: ${topMoodText}, bienestar anímico promedio ${analysis.avgMoodScore?.toFixed(1)}/10, física ${analysis.avgPhysical?.toFixed(1)}/10 y mental ${analysis.avgMental?.toFixed(1)}/10. ${analysis.recentTrendLabel} En "Mi evolución" puedes copiar o descargar el Resumen para especialista en texto limpio.`,
      action: { label: 'Abrir Mi evolución y exportar resumen', type: 'open_evolution' },
    };
  }

  // Pattern / mood analysis query
  if (
    q.includes('patrón') ||
    q.includes('patron') ||
    q.includes('ánimo') ||
    q.includes('animo') ||
    q.includes('emocion') ||
    q.includes('como me siento') ||
    q.includes('cómo me siento') ||
    q.includes('cómo voy') ||
    q.includes('como voy')
  ) {
    if (analysis.totalEntries === 0) {
      return {
        text: `${namePrefix}todavía no tienes historial emocional acumulado. Cada vez que marques tu estado de ánimo en Inicio o registres un momento en Mi evolución, empezaré a cruzarlo con tu energía y tus metas para mostrarte patrones útiles.`,
        action: { label: 'Ir a Mi evolución', type: 'open_evolution' },
      };
    }

    const patternSnippet = analysis.patterns[0]
      ? `${analysis.patterns[0].title}: ${analysis.patterns[0].detail}`
      : analysis.recentTrendLabel;
    const actionSnippet = analysis.recommendedActions[0] ?? '';

    return {
      text: `${namePrefix}revisando tus ${analysis.totalEntries} registro(s): ${patternSnippet} ${actionSnippet}`.trim(),
      action:
        currentMoodCategory === 'tenso' || currentMoodCategory === 'bajo'
          ? { label: 'Adaptar mi día a cómo me siento', type: 'reorganize_day' }
          : { label: 'Ver métricas en Mi evolución', type: 'open_evolution' },
    };
  }

  // Specific mood support (anxiety, stress, sadness, frustration)
  if (
    q.includes('ansios') ||
    q.includes('ansied') ||
    q.includes('estres') ||
    q.includes('trist') ||
    q.includes('frustrad') ||
    q.includes('desanim')
  ) {
    return {
      text: `${namePrefix}cuando aparece ese estado de ánimo, intentar resolver todo a la vez suele empeorar la carga. Te recomiendo elegir un único paso pequeño de 15 a 25 minutos, aplazar lo demás y anotar brevemente qué lo detonó en Mi evolución para rastrear el patrón.`,
      action: { label: 'Reorganizar mi día con menos carga', type: 'reorganize_day' },
    };
  }

  if (
    q.includes('magia') ||
    q.includes('pastelera') ||
    q.includes('ads') ||
    q.includes('whatsapp') ||
    q.includes('prioriz') ||
    q.includes('meta')
  ) {
    const moodHint = hasWellbeingCheckIn
      ? currentMoodCategory === 'positivo'
        ? `Hoy tu ánimo ("${currentMoodLabel}") está a favor: aprovecha para avanzar en automatizaciones o proyectos con IA antes de entrar a la operación diaria.`
        : currentMoodCategory === 'tenso' || currentMoodCategory === 'bajo'
          ? `Con tu ánimo actual ("${currentMoodLabel}"), conviene acotar Magia Pastelera a un único bloque breve de alto impacto y proteger descanso.`
          : ''
      : '';
    return {
      text: `${namePrefix}${moodHint || 'para que Magia Pastelera no consuma toda tu energía hoy, separa un bloque corto solo para revisar Meta Ads o automatizar respuestas de WhatsApp, y protege otro bloque libre para tus proyectos digitales e IA.'}`,
      action: { label: 'Reorganizar mi día', type: 'reorganize_day' },
    };
  }

  if (q.includes('tarde') || q.includes('energía') || q.includes('mental') || q.includes('poca')) {
    const energySummary =
      energy.physical > 0 && energy.mental > 0
        ? `con tu estado actual (${energy.physical}/5 física, ${energy.mental}/5 mental, ánimo: ${currentMoodLabel})`
        : 'si hoy buscas cuidar tu energía';
    return {
      text: `${namePrefix}${energySummary}, cierra solo un pendiente concreto de alto impacto y deja el resto para mañana.`,
      action: { label: 'Reorganizar mi día', type: 'reorganize_day' },
    };
  }

  if (q.includes('pausa') || q.includes('descanso') || q.includes('desconectar')) {
    return {
      text: 'Toma 10 minutos lejos del celular y WhatsApp, estira hombros y haz cuatro respiraciones lentas antes de retomar.',
    };
  }

  if (q.includes('finanz') || q.includes('gast') || q.includes('balance') || q.includes('flujo')) {
    return {
      text: 'Aún no hay movimientos registrados. Puedes empezar anotando las ventas o gastos principales de Magia Pastelera junto con tu inversión en Meta Ads para ver la rentabilidad real en COP.',
    };
  }

  if (q.includes('evoluc') || q.includes('registr')) {
    return analysis.totalEntries > 0
      ? {
          text: `Ya llevas ${analysis.totalEntries} registro(s) en Mi evolución con bienestar anímico promedio de ${analysis.avgMoodScore?.toFixed(1)}/10. ${analysis.recentTrendLabel}`,
          action: { label: 'Abrir Mi evolución', type: 'open_evolution' },
        }
      : {
          text: 'Todavía no tienes histórico en Mi evolución. Cada vez que selecciones tu estado de ánimo en Inicio o registres un momento aquí, se guardará automáticamente para detectar patrones.',
        };
  }

  const sectionHints: Record<NavSection, string> = {
    inicio: hasWellbeingCheckIn
      ? `Hoy registraste "${currentMoodLabel}". Puedes contarme qué necesitas ordenar o pedirme analizar tus patrones.`
      : 'Puedes contarme qué tienes en mente o registrar cómo te sientes para adaptar tu día.',
    resumen: hasWellbeingCheckIn
      ? `Hoy registraste "${currentMoodLabel}". Puedes contarme qué necesitas ordenar o pedirme analizar tus patrones.`
      : 'Desde tu resumen puedes ver tu balance general o pedirme reorganizar el día.',
    espacios: 'Tus 7 espacios están listos con tu contexto real; puedes entrar a cualquiera para editar todo directamente.',
    planificacion: 'Tu agenda empieza limpia sin compromisos inventados. Si quieres distribuir pendientes según tu energía y ánimo, abre el organizador.',
    evolucion:
      analysis.totalEntries > 0
        ? `Tienes ${analysis.totalEntries} registro(s) en tu historial. Pídeme analizar tus patrones o preparar el resumen para tu especialista.`
        : 'Registra tu primer momento o marca tu ánimo en Inicio para comenzar tu historial real.',
    diario:
      memory.recentDiary.length > 0
        ? `Tienes ${memory.recentDiary.length} día(s) resumido(s) en tu memoria compacta. Pídeme estrategias o áreas débiles basadas en tu historial.`
        : 'Tu diario se construye automáticamente desde tus charlas y registros diarios.',
    finanzas:
      memory.finances.movementsCount > 0
        ? `Llevas ${memory.finances.movementsCount} movimiento(s) reales con balance neto de $${memory.finances.netBalance.toLocaleString('es-CO')} COP.`
        : 'Tu módulo financiero está en $0 COP esperando tus registros reales.',
    biblioteca: 'Ya tienes precargado el catálogo de Magia Pastelera, tu perfil profesional y tus notas base.',
    configuracion: 'Si quieres que te llame por tu nombre o cambiar preferencias, puedes ajustarlo aquí.',
  };

  return { text: sectionHints[section] };
}

export function AiAssistantDrawer({
  open,
  onToggle,
  onClose,
  activeSection,
  preferences,
  energy,
  hasWellbeingCheckIn,
  evolution,
  intentions,
  movements,
  spaces,
  relationshipPeople,
  relationshipInteractions,
  memory,
  initialPrompt,
  onClearInitialPrompt,
  onOpenAdaptivePlanning,
  onQuickAddIntention,
  onNavigate,
  onOpenSpace,
}: AiAssistantDrawerProps) {
  const greetingName = preferences.name.trim() ? `, ${preferences.name}` : '';
  const [messages, setMessages] = useState<RichAssistantMessage[]>([
    {
      id: 'welcome-1',
      sender: 'assistant',
      text: `Hola${greetingName}. Dime qué necesitas ordenar, revisar tus patrones de ánimo o ajustar hoy.`,
      timestamp: 'Ahora',
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [executedActionIds, setExecutedActionIds] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && initialPrompt) {
      handleSend(initialPrompt);
      onClearInitialPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSend = (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || isTyping) return;

    const userMsg: RichAssistantMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: content,
      timestamp: 'Ahora',
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInput('');
    setIsTyping(true);

    setTimeout(() => {
      const reply = generateSimulatedReply(
        content,
        activeSection,
        preferences,
        energy,
        hasWellbeingCheckIn,
        evolution,
        intentions,
        movements,
        spaces,
        relationshipPeople,
        relationshipInteractions,
        memory
      );
      const botMsg: RichAssistantMessage = {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        text: reply.text,
        proactiveQuestion: reply.proactiveQuestion,
        action: reply.action,
        timestamp: 'Ahora',
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    }, 360);
  };

  const handleMessageAction = (msg: RichAssistantMessage) => {
    if (!msg.action) return;
    if (msg.action.type === 'reorganize_day') {
      onClose();
      onOpenAdaptivePlanning('day');
      return;
    }
    if (msg.action.type === 'reorganize_week') {
      onClose();
      onOpenAdaptivePlanning('week');
      return;
    }
    if (msg.action.type === 'open_evolution') {
      onClose();
      onNavigate('evolucion');
      return;
    }
    if (msg.action.type === 'open_diary') {
      onClose();
      onNavigate('diario');
      return;
    }
    if (msg.action.type === 'open_relations') {
      onClose();
      onOpenSpace('relaciones');
      return;
    }
    if (msg.action.type === 'add_intention' && msg.action.payload) {
      onQuickAddIntention(msg.action.payload, 'trabajo');
      setExecutedActionIds((prev) => ({ ...prev, [msg.id]: true }));
    }
  };

  const handleReset = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'assistant',
        text: `¿En qué te ayudo ahora${greetingName}?`,
        timestamp: 'Ahora',
      },
    ]);
    setExecutedActionIds({});
  };

  const suggestions = SECTION_SUGGESTIONS[activeSection];

  return (
    <>
      {!open && activeSection !== 'inicio' && (
        <button
          type="button"
          onClick={onToggle}
          aria-label="Abrir asistente"
          className="fixed bottom-5 right-5 z-30 flex items-center gap-2 px-4 py-3 rounded-2xl bg-[#135D66] text-white shadow-md hover:bg-[#0E4950] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#135D66] focus-visible:ring-offset-2"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="text-sm font-medium whitespace-nowrap">Asistente</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            className="fixed inset-0 bg-[#172121]/15 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <aside
            aria-label="Asistente Balance"
            className="relative z-10 w-full max-w-[400px] h-full bg-white border-l border-[#E5EAE8] shadow-xl flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5EAE8] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#172121] truncate">
                    Asistente Balance
                  </h2>
                  <p className="text-xs text-[#768482] truncate">Tu copiloto personal</p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleReset}
                  title="Nueva conversación"
                  aria-label="Reiniciar conversación"
                  className="p-2 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar asistente"
                  className="p-2 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3.5 bg-[#FAFBFB]">
              {messages.map((msg) => {
                const done = executedActionIds[msg.id];
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-1.5 ${
                      msg.sender === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[86%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-[#135D66] text-white'
                          : 'bg-white border border-[#E5EAE8] text-[#172121]'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {msg.proactiveQuestion && (
                      <div className="max-w-[86%] bg-[#FAF9FC] border border-[#E5E0F0] rounded-xl px-3.5 py-2 space-y-0.5">
                        <p className="text-[10px] font-medium text-[#7D71A8]">
                          Para reflexionar
                        </p>
                        <p className="text-xs text-[#34403E] leading-relaxed">
                          {msg.proactiveQuestion}
                        </p>
                      </div>
                    )}
                    {msg.action && (
                      <button
                        type="button"
                        disabled={done}
                        onClick={() => handleMessageAction(msg)}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[#ECF4F5] text-[#135D66] hover:bg-[#DFEEF0] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {done ? 'Añadido a Mi día' : msg.action.label}
                      </button>
                    )}
                  </div>
                );
              })}

              {isTyping && (
                <div className="flex items-start">
                  <div className="bg-white border border-[#E5EAE8] rounded-2xl px-4 py-2.5 text-xs text-[#768482]">
                    Pensando...
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="px-5 pt-3 pb-4 border-t border-[#E5EAE8] bg-white space-y-3 shrink-0">
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    className="text-left text-xs px-3 py-1.5 rounded-lg bg-[#F2F5F4] text-[#4E5D5B] hover:bg-[#ECF4F5] hover:text-[#135D66] transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Escribe lo que necesitas..."
                  className="flex-1 px-3.5 py-2.5 text-sm bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl text-[#172121] placeholder:text-[#768482] focus:outline-none focus:border-[#135D66] focus:bg-white transition-colors"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isTyping}
                  aria-label="Enviar mensaje"
                  className="p-2.5 rounded-xl bg-[#135D66] text-white hover:bg-[#0E4950] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
