import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Edit3,
  Eye,
  Heart,
  MapPin,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  DailyIntention,
  EvolutionPoint,
  FinanceMovement,
  InitiativeSide,
  LifeSpace,
  NavSection,
  RelationshipInteraction,
  RelationshipKind,
  RelationshipPerson,
} from '../../types/balance';
import { formatCurrentDateMeta } from '../../utils/moodAnalytics';
import {
  analyzeRelationalEcosystem,
  PersonMetrics,
} from '../../utils/relationalIntelligence';
import { RelationsSummaryDashboard } from './RelationsSummaryDashboard';

interface RelationsSpacePanelProps {
  people: RelationshipPerson[];
  interactions: RelationshipInteraction[];
  categories: string[];
  evolution: EvolutionPoint[];
  intentions: DailyIntention[];
  movements: FinanceMovement[];
  spaces: LifeSpace[];
  onAddPerson: (person: RelationshipPerson) => void;
  onUpdatePerson: (updated: RelationshipPerson) => void;
  onDeletePerson: (id: string) => void;
  onUpdateInteraction: (updated: RelationshipInteraction) => void;
  onDeleteInteraction: (id: string) => void;
  onAddCategory: (category: string) => void;
  onDeleteCategory: (category: string) => void;
  onNavigate: (section: NavSection) => void;
  onAskAi: (prompt: string) => void;
}

type PanelTab = 'personas' | 'patrones' | 'metricas';

const BOND_NATURE_OPTIONS = [
  'Amistad',
  'Conociéndose',
  'Vínculo afectivo',
  'Confianza cercana',
  'Familia',
  'Comunidad / Red',
];

const INITIATIVE_LABELS: Record<InitiativeSide, string> = {
  yo: 'Iniciativa tuya',
  otra_persona: 'Iniciativa suya',
  mutua: 'Iniciativa mutua',
  no_especificada: 'Iniciativa sin especificar',
};

const INTERACTION_TYPE_LABELS: Record<RelationshipInteraction['type'], string> = {
  encuentro: 'Encuentro presencial',
  conversacion: 'Conversación / llamada',
  plan: 'Plan compartido',
  discusion: 'Tensión / diferencia',
  experiencia: 'Experiencia / salida',
  mensaje: 'Chat / mensaje',
};

function buildSimulationDataset(sampleName?: string): {
  people: RelationshipPerson[];
  interactions: RelationshipInteraction[];
} {
  const firstPersonName = sampleName
    ? `${sampleName} (Simulación)`
    : 'Sebastián Ospina (Simulación)';

  const people: RelationshipPerson[] = [
    {
      id: 'sim-p-1',
      name: firstPersonName,
      kind: 'Kaleido',
      bondNature: 'Amistad / Conociéndose',
      importantNotes: [
        'Le gusta el café filtrado y caminar por Laureles',
        'Prefiere planes tranquilos entre semana',
        'Tiene cierres pesados de trabajo los viernes',
      ],
      createdAt: '08 nov',
      updatedAt: '24 nov',
    },
    {
      id: 'sim-p-2',
      name: 'Camila Gómez (Simulación)',
      kind: 'Chat',
      bondNature: 'Amistad',
      importantNotes: [
        'Siempre escucha sin juzgar cuando hay estrés de trabajo',
        'Le interesa aprender herramientas de IA',
      ],
      createdAt: '10 nov',
      updatedAt: '23 nov',
    },
    {
      id: 'sim-p-3',
      name: 'Mateo Ruiz (Simulación)',
      kind: 'Tinder',
      bondNature: 'Conociéndose',
      importantNotes: ['Vive cerca de Envigado, le gusta salir a caminar'],
      createdAt: '19 nov',
      updatedAt: '22 nov',
    },
  ];

  const interactions: RelationshipInteraction[] = [
    {
      id: 'sim-i-5',
      personId: 'sim-p-1',
      dateKey: '2026-11-24',
      dateLabel: '24 nov',
      fullDate: 'Martes 24 nov',
      type: 'plan',
      activity: 'Caminata y cena tranquila',
      location: 'Ciudad del Río, Medellín',
      factSummary:
        'Acordamos caminar en la tarde y cenar algo sencillo. Explicó que tuvo cierre pesado el fin de semana y preguntó cómo iba Magia Pastelera.',
      sharedTopic: 'Manejo del estrés laboral y planes para diciembre',
      userFeeling: 'Aliviado, escuchado y tranquilo',
      emotionalWellbeingScore: 8.6,
      initiative: 'mutua',
      linkedEnergySnapshot: 'Ánimo general: Muy bien · Física 4/5 · Mental 4/5',
    },
    {
      id: 'sim-i-4',
      personId: 'sim-p-1',
      dateKey: '2026-11-21',
      dateLabel: '21 nov',
      fullDate: 'Sábado 21 nov',
      type: 'mensaje',
      activity: 'Chat para proponer plan',
      location: 'WhatsApp',
      factSummary:
        'Le escribí para proponer plan el sábado y tardó 5 horas en responder que estaba atrasado con una entrega.',
      userFeeling: 'Con algo de duda e impaciencia',
      emotionalWellbeingScore: 4.5,
      initiative: 'yo',
      perceptionNote:
        'Sentí que tal vez había perdido interés por tardar en contestar',
      linkedEnergySnapshot: 'Ánimo general: Cansado · Física 2/5 · Mental 3/5',
    },
    {
      id: 'sim-i-3',
      personId: 'sim-p-1',
      dateKey: '2026-11-18',
      dateLabel: '18 nov',
      fullDate: 'Miércoles 18 nov',
      type: 'encuentro',
      activity: 'Café filtrado y conversación larga',
      location: 'Pergamino, Laureles',
      factSummary:
        'Nos vimos a tomar café después del trabajo. Conversamos casi dos horas sin afán y propuso repetir caminata la semana siguiente.',
      sharedTopic: 'Diseño, música y proyectos con IA',
      userFeeling: 'Tranquilo y con buena conexión',
      emotionalWellbeingScore: 8.5,
      initiative: 'otra_persona',
      rememberDetail: 'Le gusta el café filtrado y caminar por Laureles',
      linkedEnergySnapshot: 'Ánimo general: Bien · Física 4/5 · Mental 4/5',
    },
    {
      id: 'sim-i-2',
      personId: 'sim-p-1',
      dateKey: '2026-11-13',
      dateLabel: '13 nov',
      fullDate: 'Viernes 13 nov',
      type: 'conversacion',
      activity: 'Intercambio de audios largos',
      location: 'WhatsApp / Audio',
      factSummary:
        'Me mandó un audio contando cómo le fue en su semana y nos reímos de varias anécdotas.',
      sharedTopic: 'Rutina semanal y música',
      userFeeling: 'Cómodo y relajado',
      emotionalWellbeingScore: 7.8,
      initiative: 'otra_persona',
    },
    {
      id: 'sim-i-1',
      personId: 'sim-p-1',
      dateKey: '2026-11-08',
      dateLabel: '08 nov',
      fullDate: 'Domingo 08 nov',
      type: 'encuentro',
      activity: 'Primer encuentro presencial',
      location: 'Segundo Parque de Laureles',
      factSummary:
        'Nos vimos por primera vez después de conectar en Kaleido. Caminamos por el parque y tomamos algo fresco.',
      sharedTopic: 'Vida en Medellín y gustos en común',
      userFeeling: 'A gusto y con buena energía',
      emotionalWellbeingScore: 8.2,
      initiative: 'yo',
    },
    {
      id: 'sim-i-6',
      personId: 'sim-p-2',
      dateKey: '2026-11-23',
      dateLabel: '23 nov',
      fullDate: 'Lunes 23 nov',
      type: 'conversacion',
      activity: 'Llamada para desahogarse',
      location: 'WhatsApp / Audio',
      factSummary:
        'Hablamos sobre cómo soltar presión entre el negocio y los proyectos digitales.',
      sharedTopic: 'Equilibrio entre trabajo y descanso',
      userFeeling: 'Tranquilo y recargado',
      emotionalWellbeingScore: 8.8,
      initiative: 'otra_persona',
      linkedEnergySnapshot: 'Ánimo general: Bien · Física 3/5 · Mental 4/5',
    },
    {
      id: 'sim-i-7',
      personId: 'sim-p-2',
      dateKey: '2026-11-15',
      dateLabel: '15 nov',
      fullDate: 'Domingo 15 nov',
      type: 'encuentro',
      activity: 'Almuerzo y caminata',
      location: 'Envigado',
      factSummary:
        'Almorzamos juntos y hablamos con calma de proyectos para el próximo año.',
      sharedTopic: 'Metas personales y bienestar',
      userFeeling: 'En paz y recargado',
      emotionalWellbeingScore: 9.0,
      initiative: 'mutua',
    },
    {
      id: 'sim-i-8',
      personId: 'sim-p-3',
      dateKey: '2026-11-22',
      dateLabel: '22 nov',
      fullDate: 'Domingo 22 nov',
      type: 'mensaje',
      activity: 'Primer chat después del match',
      location: 'Tinder',
      factSummary:
        'Le escribí después de hacer match en Tinder y conversamos un rato sobre música y Medellín.',
      sharedTopic: 'Música y planes tranquilos',
      userFeeling: 'Curioso y tranquilo',
      emotionalWellbeingScore: 6.8,
      initiative: 'yo',
    },
  ];

  return { people, interactions };
}

export function RelationsSpacePanel({
  people,
  interactions,
  categories,
  evolution,
  intentions,
  movements,
  spaces,
  onAddPerson,
  onUpdatePerson,
  onDeletePerson,
  onUpdateInteraction,
  onDeleteInteraction,
  onAddCategory,
  onDeleteCategory,
  onNavigate,
  onAskAi,
}: RelationsSpacePanelProps) {
  const [activeTab, setActiveTab] = useState<PanelTab>('personas');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('Todas');

  // Custom category creator & manager
  const [managingCategories, setManagingCategories] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  // Interactive simulation preview mode (never pollutes real persisted data)
  const [previewMode, setPreviewMode] = useState(false);
  const [simData, setSimData] = useState(() => buildSimulationDataset());

  // Subtle manual add person fallback (chat remains primary!)
  const [addingPerson, setAddingPerson] = useState(false);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<RelationshipKind>(categories[0] ?? 'Kaleido');
  const [newBondNature, setNewBondNature] = useState('Conociéndose');

  // Inline note add for person
  const [newImportantNote, setNewImportantNote] = useState('');

  // Inline edit person metadata
  const [editingPersonMeta, setEditingPersonMeta] = useState(false);
  const [draftPersonName, setDraftPersonName] = useState('');
  const [draftPersonKind, setDraftPersonKind] = useState<RelationshipKind>(
    categories[0] ?? 'Kaleido'
  );
  const [draftBondNature, setDraftBondNature] = useState('Amistad');

  // Inline edit interaction (facts vs perceptions strictly editable)
  const [editingInteractionId, setEditingInteractionId] = useState<string | null>(null);
  const [editActivity, setEditActivity] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editFact, setEditFact] = useState('');
  const [editFeeling, setEditFeeling] = useState('');
  const [editInitiative, setEditInitiative] = useState<InitiativeSide>('no_especificada');
  const [editPerception, setEditPerception] = useState('');
  const [editRemember, setEditRemember] = useState('');
  const [editScore, setEditScore] = useState(6);

  const activePeople = previewMode ? simData.people : people;
  const activeInteractions = previewMode ? simData.interactions : interactions;

  // Ensure every category used by existing people is visible in selectable list
  const allCategories = useMemo(() => {
    const set = new Set<string>(categories);
    activePeople.forEach((p) => {
      if (p.kind.trim()) set.add(p.kind.trim());
    });
    return Array.from(set);
  }, [categories, activePeople]);

  const ecosystem = useMemo(
    () =>
      analyzeRelationalEcosystem({
        people: activePeople,
        interactions: activeInteractions,
        evolution,
        intentions,
        movements,
        spaces,
      }),
    [activePeople, activeInteractions, evolution, intentions, movements, spaces]
  );

  const filteredPersonMetrics = useMemo(() => {
    if (filterCategory === 'Todas') return ecosystem.personMetrics;
    return ecosystem.personMetrics.filter((pm) => pm.person.kind === filterCategory);
  }, [ecosystem.personMetrics, filterCategory]);

  const selectedMetrics: PersonMetrics | null = useMemo(
    () =>
      ecosystem.personMetrics.find((m) => m.person.id === selectedPersonId) ?? null,
    [ecosystem.personMetrics, selectedPersonId]
  );

  const selectedPersonInteractions = useMemo(
    () =>
      selectedPersonId
        ? activeInteractions.filter((i) => i.personId === selectedPersonId)
        : [],
    [activeInteractions, selectedPersonId]
  );

  const enterSimulation = (samplePersonName?: string, openFirstPerson = false) => {
    const fresh = buildSimulationDataset(samplePersonName);
    setSimData(fresh);
    setPreviewMode(true);
    setActiveTab('personas');
    setFilterCategory('Todas');
    setSelectedPersonId(openFirstPerson ? fresh.people[0].id : null);
    setAddingPerson(false);
    setEditingPersonMeta(false);
    setEditingInteractionId(null);
  };

  const exitSimulation = () => {
    setPreviewMode(false);
    setSelectedPersonId(null);
    setEditingPersonMeta(false);
    setEditingInteractionId(null);
    setFilterCategory('Todas');
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryInput.trim();
    if (!clean) return;
    onAddCategory(clean);
    setNewKind(clean);
    if (editingPersonMeta) setDraftPersonKind(clean);
    setNewCategoryInput('');
  };

  const handleMutatePersonUpdate = (updated: RelationshipPerson) => {
    if (previewMode) {
      setSimData((prev) => ({
        ...prev,
        people: prev.people.map((p) => (p.id === updated.id ? updated : p)),
      }));
      return;
    }
    onUpdatePerson(updated);
  };

  const handleMutatePersonDelete = (id: string) => {
    if (previewMode) {
      setSimData((prev) => ({
        people: prev.people.filter((p) => p.id !== id),
        interactions: prev.interactions.filter((i) => i.personId !== id),
      }));
      return;
    }
    onDeletePerson(id);
  };

  const handleMutateInteractionUpdate = (updated: RelationshipInteraction) => {
    if (previewMode) {
      setSimData((prev) => ({
        ...prev,
        interactions: prev.interactions.map((i) => (i.id === updated.id ? updated : i)),
      }));
      return;
    }
    onUpdateInteraction(updated);
  };

  const handleMutateInteractionDelete = (id: string) => {
    if (previewMode) {
      setSimData((prev) => ({
        ...prev,
        interactions: prev.interactions.filter((i) => i.id !== id),
      }));
      return;
    }
    onDeleteInteraction(id);
  };

  const handleCreatePerson = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    const meta = formatCurrentDateMeta();
    const chosenKind = newKind.trim() || allCategories[0] || 'Kaleido';
    const created: RelationshipPerson = {
      id: `rel-person-${Date.now()}`,
      name: clean,
      kind: chosenKind,
      bondNature: newBondNature,
      importantNotes: [],
      createdAt: meta.dateLabel,
      updatedAt: meta.dateLabel,
    };
    if (previewMode) {
      setSimData((prev) => ({ ...prev, people: [created, ...prev.people] }));
    } else {
      onAddPerson(created);
    }
    setNewName('');
    setAddingPerson(false);
    setSelectedPersonId(created.id);
  };

  const handleAddImportantNote = (e: React.FormEvent, person: RelationshipPerson) => {
    e.preventDefault();
    const clean = newImportantNote.trim();
    if (!clean) return;
    handleMutatePersonUpdate({
      ...person,
      importantNotes: [...person.importantNotes, clean],
      updatedAt: formatCurrentDateMeta().dateLabel,
    });
    setNewImportantNote('');
  };

  const handleRemoveImportantNote = (person: RelationshipPerson, idx: number) => {
    handleMutatePersonUpdate({
      ...person,
      importantNotes: person.importantNotes.filter((_, i) => i !== idx),
      updatedAt: formatCurrentDateMeta().dateLabel,
    });
  };

  const startEditInteraction = (item: RelationshipInteraction) => {
    setEditingInteractionId(item.id);
    setEditActivity(item.activity ?? '');
    setEditLocation(item.location ?? '');
    setEditFact(item.factSummary);
    setEditFeeling(item.userFeeling);
    setEditInitiative(item.initiative);
    setEditPerception(item.perceptionNote ?? '');
    setEditRemember(item.rememberDetail ?? '');
    setEditScore(Math.round(item.emotionalWellbeingScore));
  };

  const saveEditInteraction = (item: RelationshipInteraction) => {
    handleMutateInteractionUpdate({
      ...item,
      activity: editActivity.trim() || undefined,
      location: editLocation.trim() || undefined,
      factSummary: editFact.trim() || item.factSummary,
      userFeeling: editFeeling.trim() || item.userFeeling,
      initiative: editInitiative,
      perceptionNote: editPerception.trim() || undefined,
      rememberDetail: editRemember.trim() || undefined,
      emotionalWellbeingScore: Math.max(1, Math.min(10, editScore)),
    });
    setEditingInteractionId(null);
  };

  const openPersonMetaEditor = (person: RelationshipPerson) => {
    setDraftPersonName(person.name);
    setDraftPersonKind(person.kind);
    setDraftBondNature(person.bondNature ?? 'Amistad');
    setEditingPersonMeta((v) => !v);
  };

  const savePersonMeta = (person: RelationshipPerson) => {
    if (!draftPersonName.trim()) return;
    handleMutatePersonUpdate({
      ...person,
      name: draftPersonName.trim(),
      kind: draftPersonKind,
      bondNature: draftBondNature,
      updatedAt: formatCurrentDateMeta().dateLabel,
    });
    setEditingPersonMeta(false);
  };

  const hasData = activePeople.length > 0 || activeInteractions.length > 0;

  return (
    <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-5">
      {/* Header + Mode Switch (Mis datos vs Simulación) + Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EFF2F1]">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#135D66]" />
              <h2 className="text-base font-semibold text-[#172121]">
                Memoria relacional inteligente
              </h2>
            </div>

            {/* Prominent 2-state switch so user can toggle real vs simulation at any moment */}
            <div className="inline-flex items-center p-0.5 bg-[#F7F8F7] border border-[#E5EAE8] rounded-lg">
              <button
                type="button"
                onClick={exitSimulation}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  !previewMode
                    ? 'bg-white text-[#172121] shadow-xs'
                    : 'text-[#52605E] hover:text-[#172121]'
                }`}
              >
                Mis datos
              </button>
              <button
                type="button"
                onClick={() => enterSimulation(people[0]?.name)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  previewMode
                    ? 'bg-[#7D71A8] text-white'
                    : 'text-[#7D71A8] hover:bg-[#F3F1F8]'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>Simulación de ejemplo</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-[#52605E]">
            Se llena sola con tus conversaciones en Inicio. Usa tus propias categorías y edita cualquier dato.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl w-fit shrink-0">
          {(
            [
              { id: 'personas', label: `Personas (${activePeople.length})`, icon: Users },
              { id: 'patrones', label: 'Patrones', icon: Sparkles },
              { id: 'metricas', label: 'Métricas', icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id !== 'personas') setSelectedPersonId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white text-[#135D66] shadow-xs'
                    : 'text-[#52605E] hover:text-[#172121]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Clear non-intrusive simulation banner */}
      {previewMode && (
        <div className="rounded-xl bg-[#FAF9FC] border border-[#E5E0F0] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs text-[#4E5D5B] leading-relaxed">
            <strong className="font-semibold text-[#7D71A8]">Simulación activa:</strong>{' '}
            estás viendo un ejemplo con encuentros, lugares, fechas, sentimiento, reciprocidad, vínculo seguro % y patrones. Puedes probar editar campos o cambiar de pestaña; nada se guarda en tus datos reales.
          </p>
          <button
            type="button"
            onClick={exitSimulation}
            className="text-xs font-medium text-[#7D71A8] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            Volver a mis datos
          </button>
        </div>
      )}

      {/* Visual Summary Dashboard (Frequency, Top Time People, Secure Bond %) */}
      {!selectedMetrics && (
        <RelationsSummaryDashboard
          ecosystem={ecosystem}
          isSimulation={previewMode}
          onSelectPerson={(personId) => {
            setSelectedPersonId(personId);
            setActiveTab('personas');
          }}
          onOpenSimulation={() => enterSimulation(people[0]?.name)}
        />
      )}

      {/* Custom Categories Bar (Kaleido, Chat, Tinder, and any category user creates) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#768482] mr-1">
              <Tag className="w-3 h-3" />
              <span>Tus categorías:</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setFilterCategory('Todas');
                setSelectedPersonId(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filterCategory === 'Todas'
                  ? 'bg-[#ECF4F5] text-[#135D66]'
                  : 'bg-[#F7F8F7] text-[#52605E] hover:text-[#172121]'
              }`}
            >
              Todas
            </button>
            {allCategories.map((cat) => {
              const active = filterCategory === cat;
              const canDelete =
                managingCategories && categories.includes(cat) && categories.length > 1;
              return (
                <div
                  key={cat}
                  className={`inline-flex items-center rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#ECF4F5] text-[#135D66]'
                      : 'bg-[#F7F8F7] text-[#52605E] hover:text-[#172121]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCategory(cat);
                      setActiveTab('personas');
                      setSelectedPersonId(null);
                    }}
                    className="px-2.5 py-1 cursor-pointer"
                  >
                    {cat}
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteCategory(cat);
                        if (filterCategory === cat) setFilterCategory('Todas');
                      }}
                      aria-label={`Eliminar categoría ${cat}`}
                      className="pr-1.5 text-[#9AA7A5] hover:text-[#8C4A4A] cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setManagingCategories((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#135D66] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{managingCategories ? 'Listo' : 'Crear o editar categorías'}</span>
          </button>
        </div>

        {managingCategories && (
          <form
            onSubmit={handleCreateCategory}
            className="flex flex-wrap items-center gap-2 pt-1"
          >
            <input
              type="text"
              autoFocus
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
              placeholder="Nueva categoría (ej. Kaleido, Chat, Tinder, Gym, Bumble...)"
              className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-[#FAFBFB] border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66] focus:bg-white"
            />
            <button
              type="submit"
              disabled={!newCategoryInput.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] disabled:opacity-40 cursor-pointer"
            >
              Agregar categoría
            </button>
            <span className="text-[11px] text-[#768482]">
              Puedes quitar categorías usando la × de arriba.
            </span>
          </form>
        )}
      </div>

      {/* Empty State */}
      {!hasData && !addingPerson ? (
        <div className="py-7 text-center space-y-4">
          <div className="w-11 h-11 rounded-2xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center mx-auto">
            <Users className="w-5 h-5" />
          </div>
          <div className="space-y-1.5 max-w-lg mx-auto">
            <p className="text-sm font-medium text-[#172121]">
              Tu memoria relacional empieza cuando conversas
            </p>
            <p className="text-xs text-[#52605E] leading-relaxed">
              Cuando cuentes en Inicio que hablaste o saliste con alguien (mencionando Kaleido, Chat, Tinder o tus categorías), Balance guardará aquí los encuentros, lugares, sentimientos, reciprocidad y patrones.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => enterSimulation()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7D71A8] text-white text-xs font-medium hover:bg-[#6A5E94] transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Ver simulación con datos de ejemplo</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('inicio')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium hover:bg-[#DFEEF0] transition-colors cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Conversar en Inicio</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNewKind(categories[0] ?? 'Kaleido');
                setAddingPerson(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F7F8F7] text-[#4E5D5B] text-xs font-medium hover:text-[#172121] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Añadir persona</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* TAB 1: PERSONAS Y MEMORIA */}
          {activeTab === 'personas' && (
            <div className="space-y-5">
              {selectedMetrics ? (
                /* Person Detail View (Inline, no popup!) */
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPersonId(null);
                        setEditingPersonMeta(false);
                        setEditingInteractionId(null);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Volver a todas las personas</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {!previewMode && (
                        <button
                          type="button"
                          onClick={() =>
                            onAskAi(
                              `¿Cómo ha evolucionado mi relación con ${selectedMetrics.person.name} y qué patrones observas?`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium hover:bg-[#DFEEF0] transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Consultar a Balance</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openPersonMetaEditor(selectedMetrics.person)}
                        className="p-1.5 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] cursor-pointer"
                        aria-label="Editar persona"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleMutatePersonDelete(selectedMetrics.person.id);
                          setSelectedPersonId(null);
                        }}
                        className="p-1.5 rounded-lg text-[#9AA7A5] hover:text-[#8C4A4A] hover:bg-[#FAF1F1] cursor-pointer"
                        aria-label="Eliminar persona"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Person Profile Card: Identity + 6 Relevant Metrics + Pattern + Locations + Notes */}
                  <div className="p-5 rounded-2xl bg-[#FAFBFB] border border-[#E5EAE8] space-y-5">
                    {editingPersonMeta ? (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <input
                          type="text"
                          value={draftPersonName}
                          onChange={(e) => setDraftPersonName(e.target.value)}
                          placeholder="Nombre"
                          className="px-3 py-1.5 text-sm bg-white border border-[#135D66] rounded-xl text-[#172121] focus:outline-none"
                        />
                        <select
                          value={draftPersonKind}
                          onChange={(e) => setDraftPersonKind(e.target.value)}
                          aria-label="Categoría"
                          className="px-3 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121]"
                        >
                          {allCategories.map((k) => (
                            <option key={k} value={k}>
                              Categoría: {k}
                            </option>
                          ))}
                        </select>
                        <select
                          value={draftBondNature}
                          onChange={(e) => setDraftBondNature(e.target.value)}
                          aria-label="Tipo de vínculo"
                          className="px-3 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121]"
                        >
                          {BOND_NATURE_OPTIONS.map((b) => (
                            <option key={b} value={b}>
                              Vínculo: {b}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => savePersonMeta(selectedMetrics.person)}
                          className="px-3.5 py-1.5 rounded-xl bg-[#135D66] text-white text-xs font-medium cursor-pointer"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPersonMeta(false)}
                          className="text-xs text-[#52605E] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-full bg-[#ECF4F5] text-[#135D66] flex items-center justify-center text-sm font-semibold shrink-0">
                            {selectedMetrics.person.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="text-base font-semibold text-[#172121]">
                              {selectedMetrics.person.name}
                            </h3>
                            <p className="text-xs text-[#768482]">
                              <span className="font-medium text-[#135D66]">
                                {selectedMetrics.person.kind}
                              </span>
                              {selectedMetrics.person.bondNature ? (
                                <>
                                  <span className="mx-1.5 text-[#CBD5D3]">·</span>
                                  <span>{selectedMetrics.person.bondNature}</span>
                                </>
                              ) : null}
                              <span className="mx-1.5 text-[#CBD5D3]">·</span>
                              <span>{selectedMetrics.evolutionLabel}</span>
                            </p>
                          </div>
                        </div>

                        <p className="text-xs text-[#768482] tabular-nums">
                          Última interacción: <strong className="font-medium text-[#172121]">{selectedMetrics.lastDateLabel}</strong>
                        </p>
                      </div>
                    )}

                    {/* Relevant Indicators Grid (clean, meaningful, zero clutter) */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="p-3.5 rounded-xl bg-white border border-[#E5EAE8] space-y-0.5">
                        <p className="text-[11px] text-[#768482]">Veces que se han visto</p>
                        <p className="text-lg font-semibold font-mono tabular-nums text-[#172121]">
                          {selectedMetrics.inPersonCount}
                        </p>
                        <p className="text-[11px] text-[#768482] tabular-nums">
                          + {selectedMetrics.remoteCount} chats / llamadas
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white border border-[#E5EAE8] space-y-0.5">
                        <div className="flex items-center gap-1 text-[11px] text-[#768482]">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#5E8371]" />
                          <span>Vínculo seguro</span>
                        </div>
                        <p className="text-lg font-semibold font-mono tabular-nums text-[#5E8371]">
                          {selectedMetrics.secureBondPct !== null
                            ? `${selectedMetrics.secureBondPct}%`
                            : '—'}
                        </p>
                        <p className="text-[11px] text-[#768482]">
                          Calma y coherencia
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white border border-[#E5EAE8] space-y-0.5">
                        <p className="text-[11px] text-[#768482]">Reciprocidad</p>
                        <p className="text-lg font-semibold font-mono tabular-nums text-[#135D66]">
                          {selectedMetrics.reciprocityPct !== null
                            ? `${selectedMetrics.reciprocityPct}%`
                            : '—'}
                        </p>
                        <p className="text-[11px] text-[#768482] truncate">
                          {selectedMetrics.reciprocityLabel}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white border border-[#E5EAE8] space-y-0.5">
                        <p className="text-[11px] text-[#768482]">Bienestar promedio</p>
                        <p className="text-lg font-semibold font-mono tabular-nums text-[#172121]">
                          {selectedMetrics.avgWellbeing !== null
                            ? `${selectedMetrics.avgWellbeing.toFixed(1)}/10`
                            : '—'}
                        </p>
                        <p className="text-[11px] text-[#768482]">
                          Frecuencia: {selectedMetrics.frequencyLabel}
                        </p>
                      </div>
                    </div>

                    {/* Initiative breakdown + Frequent locations */}
                    {(selectedMetrics.knownInitiativeTotal > 0 ||
                      selectedMetrics.frequentLocations.length > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        {selectedMetrics.knownInitiativeTotal > 0 && (
                          <div className="p-3.5 rounded-xl bg-white border border-[#E5EAE8] space-y-1.5">
                            <p className="text-[11px] font-medium text-[#4E5D5B]">
                              Iniciativa registrada ({selectedMetrics.knownInitiativeTotal})
                            </p>
                            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                              <span className="text-[#135D66]">
                                Tuya: {selectedMetrics.initiativeCounts.yo}
                              </span>
                              <span className="text-[#7D71A8]">
                                Suya: {selectedMetrics.initiativeCounts.otra_persona}
                              </span>
                              <span className="text-[#5E8371]">
                                Mutua: {selectedMetrics.initiativeCounts.mutua}
                              </span>
                            </div>
                          </div>
                        )}

                        {selectedMetrics.frequentLocations.length > 0 && (
                          <div className="p-3.5 rounded-xl bg-white border border-[#E5EAE8] space-y-1.5">
                            <p className="text-[11px] font-medium text-[#4E5D5B] inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#135D66]" />
                              <span>Lugares / canales frecuentes</span>
                            </p>
                            <p className="text-xs text-[#52605E]">
                              {selectedMetrics.frequentLocations.join(' · ')}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Per-person pattern insight */}
                    {selectedMetrics.personPattern && (
                      <div className="p-3.5 rounded-xl bg-white border border-[#135D66]/20 space-y-1">
                        <p className="text-[11px] font-semibold text-[#135D66]">
                          Patrón observado en este vínculo
                        </p>
                        <p className="text-xs text-[#172121] leading-relaxed">
                          {selectedMetrics.personPattern}
                        </p>
                      </div>
                    )}

                    {/* Important details to remember */}
                    <div className="pt-3 border-t border-[#E5EAE8] space-y-2.5">
                      <p className="text-xs font-medium text-[#4E5D5B]">
                        Aspectos importantes para recordar
                      </p>
                      {selectedMetrics.person.importantNotes.length > 0 && (
                        <ul className="space-y-1.5">
                          {selectedMetrics.person.importantNotes.map((note, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between gap-2 text-xs text-[#172121] bg-white border border-[#E5EAE8] rounded-xl px-3 py-2"
                            >
                              <span>{note}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRemoveImportantNote(selectedMetrics.person, idx)
                                }
                                aria-label="Quitar nota"
                                className="text-[#9AA7A5] hover:text-[#8C4A4A] cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <form
                        onSubmit={(e) =>
                          handleAddImportantNote(e, selectedMetrics.person)
                        }
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={newImportantNote}
                          onChange={(e) => setNewImportantNote(e.target.value)}
                          placeholder="Añadir detalle importante para recordar..."
                          className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                        />
                        <button
                          type="submit"
                          disabled={!newImportantNote.trim()}
                          className="px-3 py-1.5 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium disabled:opacity-40 cursor-pointer"
                        >
                          Guardar
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* Chronology of real interactions (Date, What happened, Where, Feeling, Initiative, Facts vs Perceptions) */}
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#768482]">
                      Historial de encuentros e interacciones ({selectedPersonInteractions.length})
                    </p>

                    {selectedPersonInteractions.length === 0 ? (
                      <div className="p-5 rounded-2xl bg-[#FAFBFB] border border-[#E5EAE8] space-y-3">
                        <p className="text-xs text-[#52605E] leading-relaxed">
                          Todavía no hay encuentros ni charlas registradas con{' '}
                          <strong className="text-[#172121]">
                            {selectedMetrics.person.name}
                          </strong>
                          . Cuéntale a Balance en el chat de Inicio (ej. “Hoy me vi con{' '}
                          {selectedMetrics.person.name} en Laureles a tomar café y me sentí muy tranquilo”) y se llenará automáticamente.
                        </p>
                        {!previewMode && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                enterSimulation(selectedMetrics.person.name, true)
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7D71A8] text-white text-xs font-medium hover:bg-[#6A5E94] transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver simulación de cómo se vería esta ficha llena</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate('inicio')}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#ECF4F5] text-[#135D66] text-xs font-medium hover:bg-[#DFEEF0] transition-colors cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>Contarle a Balance en Inicio</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-[#EFF2F1]">
                        {selectedPersonInteractions.map((item) => {
                          const isEditing = editingInteractionId === item.id;
                          return (
                            <div key={item.id} className="py-4 first:pt-1 last:pb-0 space-y-2">
                              {isEditing ? (
                                <div className="p-4 rounded-xl bg-[#FAFBFB] border border-[#E5EAE8] space-y-3">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div className="space-y-1">
                                      <label className="text-[11px] font-medium text-[#4E5D5B]">
                                        Qué se hizo
                                      </label>
                                      <input
                                        type="text"
                                        value={editActivity}
                                        onChange={(e) => setEditActivity(e.target.value)}
                                        placeholder="Ej. Café y conversación, Caminata..."
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-[11px] font-medium text-[#4E5D5B]">
                                        Dónde
                                      </label>
                                      <input
                                        type="text"
                                        value={editLocation}
                                        onChange={(e) => setEditLocation(e.target.value)}
                                        placeholder="Ej. Laureles, Pergamino, WhatsApp..."
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl"
                                      />
                                    </div>
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-medium text-[#4E5D5B]">
                                      Hecho sucedido
                                    </label>
                                    <textarea
                                      rows={2}
                                      value={editFact}
                                      onChange={(e) => setEditFact(e.target.value)}
                                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                                    />
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div className="space-y-1">
                                      <label className="text-[11px] font-medium text-[#4E5D5B]">
                                        Sentimiento
                                      </label>
                                      <input
                                        type="text"
                                        value={editFeeling}
                                        onChange={(e) => setEditFeeling(e.target.value)}
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-[11px] font-medium text-[#4E5D5B]">
                                        Iniciativa
                                      </label>
                                      <select
                                        value={editInitiative}
                                        onChange={(e) =>
                                          setEditInitiative(e.target.value as InitiativeSide)
                                        }
                                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl"
                                      >
                                        <option value="yo">Tuya</option>
                                        <option value="otra_persona">Suya</option>
                                        <option value="mutua">Mutua</option>
                                        <option value="no_especificada">Sin especificar</option>
                                      </select>
                                    </div>
                                    <div className="space-y-1">
                                      <label className="text-[11px] font-medium text-[#4E5D5B]">
                                        Bienestar ({editScore}/10)
                                      </label>
                                      <input
                                        type="range"
                                        min={1}
                                        max={10}
                                        value={editScore}
                                        onChange={(e) => setEditScore(Number(e.target.value))}
                                        className="w-full accent-[#135D66] mt-1.5"
                                      />
                                    </div>
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-medium text-[#4E5D5B]">
                                      Percepción / interpretación (opcional)
                                    </label>
                                    <input
                                      type="text"
                                      value={editPerception}
                                      onChange={(e) => setEditPerception(e.target.value)}
                                      placeholder="Separada de los hechos..."
                                      className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-medium text-[#4E5D5B]">
                                      Dato para recordar (opcional)
                                    </label>
                                    <input
                                      type="text"
                                      value={editRemember}
                                      onChange={(e) => setEditRemember(e.target.value)}
                                      className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5EAE8] rounded-xl"
                                    />
                                  </div>
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingInteractionId(null)}
                                      className="px-3 py-1.5 text-xs text-[#52605E] cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => saveEditInteraction(item)}
                                      className="px-3.5 py-1.5 rounded-xl bg-[#135D66] text-white text-xs font-medium cursor-pointer"
                                    >
                                      Guardar corrección
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-start justify-between gap-3 group">
                                  <div className="space-y-1.5 min-w-0">
                                    {/* Meta row: Date · Activity · Location · Initiative */}
                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                                      <span className="inline-flex items-center gap-1 font-medium text-[#172121]">
                                        <Calendar className="w-3 h-3 text-[#768482]" />
                                        {item.fullDate}
                                      </span>
                                      <span className="text-[#CBD5D3]" aria-hidden="true">
                                        ·
                                      </span>
                                      <span className="text-[#135D66] font-medium">
                                        {item.activity ?? INTERACTION_TYPE_LABELS[item.type]}
                                      </span>
                                      {item.location && (
                                        <>
                                          <span className="text-[#CBD5D3]" aria-hidden="true">
                                            ·
                                          </span>
                                          <span className="inline-flex items-center gap-1 text-[#52605E]">
                                            <MapPin className="w-3 h-3 text-[#768482]" />
                                            {item.location}
                                          </span>
                                        </>
                                      )}
                                      <span className="text-[#CBD5D3]" aria-hidden="true">
                                        ·
                                      </span>
                                      <span className="text-[#52605E]">
                                        {INITIATIVE_LABELS[item.initiative]}
                                      </span>
                                    </div>

                                    <p className="text-sm text-[#172121] leading-relaxed">
                                      <span className="text-xs font-semibold text-[#4E5D5B] mr-1.5">
                                        Hecho:
                                      </span>
                                      {item.factSummary}
                                    </p>

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#52605E]">
                                      <span>
                                        Sentimiento:{' '}
                                        <strong className="font-medium text-[#172121]">
                                          {item.userFeeling}
                                        </strong>{' '}
                                        <span className="font-mono text-[#5E8371]">
                                          ({item.emotionalWellbeingScore.toFixed(1)}/10)
                                        </span>
                                      </span>
                                      {item.sharedTopic && (
                                        <span>Conversaron: {item.sharedTopic}</span>
                                      )}
                                    </div>

                                    {item.perceptionNote && (
                                      <p className="text-xs text-[#7D71A8]">
                                        Percepción registrada: “{item.perceptionNote}”
                                      </p>
                                    )}

                                    {item.rememberDetail && (
                                      <p className="text-xs text-[#5E8371]">
                                        Recordar: {item.rememberDetail}
                                      </p>
                                    )}

                                    {item.linkedEnergySnapshot && (
                                      <p className="text-[11px] text-[#768482]">
                                        Contexto del día · {item.linkedEnergySnapshot}
                                      </p>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => startEditInteraction(item)}
                                      aria-label="Editar interacción"
                                      className="p-1.5 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMutateInteractionDelete(item.id)}
                                      aria-label="Eliminar interacción"
                                      className="p-1.5 rounded-lg text-[#9AA7A5] hover:text-[#8C4A4A] hover:bg-[#FAF1F1] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* People Directory */
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#768482]">
                      Haz clic en una persona para ver encuentros, lugares, reciprocidad, vínculo seguro % y patrones.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setNewKind(
                          filterCategory !== 'Todas'
                            ? filterCategory
                            : allCategories[0] ?? 'Kaleido'
                        );
                        setAddingPerson((v) => !v);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#135D66] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{addingPerson ? 'Cerrar' : 'Añadir persona'}</span>
                    </button>
                  </div>

                  {addingPerson && (
                    <form
                      onSubmit={handleCreatePerson}
                      className="p-4 rounded-xl bg-[#FAFBFB] border border-[#E5EAE8] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                    >
                      <input
                        type="text"
                        required
                        autoFocus
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Nombre (ej. Sebastián, Camila, Mamá...)"
                        className="flex-1 px-3 py-2 text-sm bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                      />
                      <select
                        value={newKind}
                        onChange={(e) => setNewKind(e.target.value)}
                        aria-label="Categoría"
                        className="px-3 py-2 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121]"
                      >
                        {allCategories.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                      <select
                        value={newBondNature}
                        onChange={(e) => setNewBondNature(e.target.value)}
                        aria-label="Tipo de vínculo"
                        className="px-3 py-2 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121]"
                      >
                        {BOND_NATURE_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] cursor-pointer"
                      >
                        Guardar
                      </button>
                    </form>
                  )}

                  {filteredPersonMetrics.length === 0 ? (
                    <p className="text-xs text-[#768482] py-4">
                      No tienes personas registradas en la categoría “{filterCategory}” todavía.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {filteredPersonMetrics.map((pm) => (
                        <button
                          key={pm.person.id}
                          type="button"
                          onClick={() => setSelectedPersonId(pm.person.id)}
                          className="text-left p-4 rounded-2xl border border-[#E5EAE8] hover:border-[#135D66]/50 bg-[#FAFBFB]/60 hover:bg-white transition-colors space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-[#ECF4F5] text-[#135D66] flex items-center justify-center text-xs font-semibold shrink-0">
                                {pm.person.name.slice(0, 1).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#172121] truncate">
                                  {pm.person.name}
                                </p>
                                <p className="text-xs text-[#768482] truncate">
                                  <span className="text-[#135D66] font-medium">
                                    {pm.person.kind}
                                  </span>
                                  {pm.person.bondNature ? ` · ${pm.person.bondNature}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className="font-mono text-xs font-medium text-[#5E8371] tabular-nums shrink-0">
                              {pm.secureBondPct !== null
                                ? `${pm.secureBondPct}% seguro`
                                : 'Sin datos'}
                            </span>
                          </div>

                          <p className="text-xs text-[#52605E] tabular-nums">
                            {pm.inPersonCount} {pm.inPersonCount === 1 ? 'vez vista' : 'veces vistos'}
                            <span className="mx-1.5 text-[#CBD5D3]" aria-hidden="true">
                              ·
                            </span>
                            {pm.reciprocityPct !== null
                              ? `Reciprocidad ${pm.reciprocityPct}%`
                              : pm.reciprocityLabel}
                            <span className="mx-1.5 text-[#CBD5D3]" aria-hidden="true">
                              ·
                            </span>
                            {pm.lastDateLabel}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PATRONES, HIPÓTESIS E INTELIGENCIA TRANSVERSAL */}
          {activeTab === 'patrones' && (
            <div className="space-y-6">
              {ecosystem.proactiveQuestion && (
                <div className="p-4 rounded-2xl bg-[#FAFBFB] border border-[#135D66]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#135D66]">
                      Pregunta para reflexionar
                    </p>
                    <p className="text-sm text-[#172121] leading-relaxed">
                      {ecosystem.proactiveQuestion}
                    </p>
                  </div>
                  {!previewMode && (
                    <button
                      type="button"
                      onClick={() => onNavigate('inicio')}
                      className="px-3.5 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
                    >
                      Responder en Inicio
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#172121]">
                    Observaciones diferenciando hechos, percepciones e hipótesis
                  </h3>
                  {!previewMode && (
                    <button
                      type="button"
                      onClick={() =>
                        onAskAi(
                          '¿Qué patrones identificas en mis relaciones y estoy repitiendo algún comportamiento?'
                        )
                      }
                      className="text-xs font-medium text-[#135D66] hover:underline cursor-pointer"
                    >
                      Profundizar con Balance
                    </button>
                  )}
                </div>

                {ecosystem.insights.length === 0 ? (
                  <p className="text-xs text-[#768482] py-3">
                    Con 2 o más interacciones reales registradas, Balance empezará a identificar patrones objetivos sobre iniciativa, reciprocidad, bienestar y expectativas.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {ecosystem.insights.map((ins) => (
                      <div
                        key={ins.id}
                        className="p-4 rounded-2xl border border-[#E5EAE8] bg-[#FAFBFB]/60 space-y-2"
                      >
                        <p className="text-sm font-semibold text-[#172121]">
                          {ins.title}
                        </p>
                        <p className="text-xs text-[#172121] leading-relaxed">
                          <span className="font-semibold text-[#135D66]">Hecho: </span>
                          {ins.hecho}
                        </p>
                        <p className="text-xs text-[#4E5D5B] leading-relaxed">
                          <span className="font-semibold text-[#7D71A8]">
                            Percepción:{' '}
                          </span>
                          {ins.percepcion}
                        </p>
                        <p className="text-xs text-[#4E5D5B] leading-relaxed">
                          <span className="font-semibold text-[#5E8371]">
                            Hipótesis objetiva:{' '}
                          </span>
                          {ins.hipotesis}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Cross-domain intelligence */}
              <div className="pt-4 border-t border-[#EFF2F1] space-y-3">
                <h3 className="text-sm font-semibold text-[#172121]">
                  Conexiones con otras áreas de Balance OS
                </h3>
                {ecosystem.crossDomain.length === 0 ? (
                  <p className="text-xs text-[#768482]">
                    A medida que registres interacciones junto con tu estado de ánimo, tareas o gastos, verás aquí cómo se conectan tus vínculos con el resto de tu vida.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {ecosystem.crossDomain.map((cd) => (
                      <div
                        key={cd.id}
                        className="p-4 rounded-2xl border border-[#E5EAE8] bg-white space-y-1"
                      >
                        <p className="text-[11px] font-medium text-[#5E8371]">
                          {cd.domain}
                        </p>
                        <p className="text-sm font-medium text-[#172121]">
                          {cd.title}
                        </p>
                        <p className="text-xs text-[#52605E] leading-relaxed">
                          {cd.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: MÉTRICAS Y TENDENCIAS */}
          {activeTab === 'metricas' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-2xl bg-[#FAFBFB] border border-[#E5EAE8]">
                  <p className="text-xs text-[#768482]">
                    {previewMode ? 'Interacciones (simulación)' : 'Interacciones reales'}
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-[#135D66] font-mono tabular-nums">
                    {ecosystem.totalInteractions}
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#FAFBFB] border border-[#E5EAE8]">
                  <p className="text-xs text-[#768482]">Bienestar promedio en vínculos</p>
                  <p className="mt-1 text-2xl font-semibold text-[#5E8371] font-mono tabular-nums">
                    {ecosystem.avgWellbeing !== null
                      ? ecosystem.avgWellbeing.toFixed(1)
                      : '—'}{' '}
                    <span className="text-xs font-normal text-[#768482]">/ 10</span>
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-[#FAFBFB] border border-[#E5EAE8]">
                  <p className="text-xs text-[#768482]">Vínculos con mayor calma</p>
                  <p className="mt-1 text-sm font-semibold text-[#172121] truncate">
                    {ecosystem.calmestPeople.length > 0
                      ? ecosystem.calmestPeople
                          .slice(0, 2)
                          .map((c) => c.person.name)
                          .join(', ')
                      : 'En observación'}
                  </p>
                </div>
              </div>

              {/* Global initiative balance */}
              {ecosystem.globalInitiative.knownTotal > 0 && (
                <div className="p-4 rounded-2xl border border-[#E5EAE8] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#172121]">
                      Distribución global de iniciativa
                    </span>
                    <span className="text-[#768482] font-mono tabular-nums">
                      {ecosystem.globalInitiative.knownTotal} registro(s) con dato
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#EFF2F1]">
                    <div
                      className="bg-[#135D66]"
                      style={{
                        width: `${
                          (ecosystem.globalInitiative.yo /
                            ecosystem.globalInitiative.knownTotal) *
                          100
                        }%`,
                      }}
                    />
                    <div
                      className="bg-[#5E8371]"
                      style={{
                        width: `${
                          (ecosystem.globalInitiative.mutua /
                            ecosystem.globalInitiative.knownTotal) *
                          100
                        }%`,
                      }}
                    />
                    <div
                      className="bg-[#7D71A8]"
                      style={{
                        width: `${
                          (ecosystem.globalInitiative.otra_persona /
                            ecosystem.globalInitiative.knownTotal) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#52605E] font-mono tabular-nums">
                    <span className="text-[#135D66]">
                      Tuya: {ecosystem.globalInitiative.yo}
                    </span>
                    <span className="text-[#5E8371]">
                      Mutua: {ecosystem.globalInitiative.mutua}
                    </span>
                    <span className="text-[#7D71A8]">
                      Otra persona: {ecosystem.globalInitiative.otra_persona}
                    </span>
                  </div>
                </div>
              )}

              {/* Per-person non-judgmental dynamics */}
              {ecosystem.personMetrics.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs text-[#768482]">
                    Indicadores para comprender tus dinámicas (no son calificaciones morales de personas):
                  </p>
                  <div className="divide-y divide-[#EFF2F1]">
                    {ecosystem.personMetrics.map((pm) => {
                      const pct = pm.secureBondPct ?? 0;
                      return (
                        <div
                          key={pm.person.id}
                          className="py-3 first:pt-0 last:pb-0 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPersonId(pm.person.id);
                                setActiveTab('personas');
                              }}
                              className="font-medium text-[#172121] hover:text-[#135D66] cursor-pointer"
                            >
                              {pm.person.name}{' '}
                              <span className="font-normal text-[#768482]">
                                ({pm.person.kind})
                              </span>
                            </button>
                            <span className="text-[#52605E] tabular-nums">
                              {pm.inPersonCount} enc. ·{' '}
                              {pm.reciprocityPct !== null
                                ? `Reciprocidad ${pm.reciprocityPct}%`
                                : pm.reciprocityLabel}{' '}
                              ·{' '}
                              <span className="font-mono text-[#5E8371]">
                                {pm.secureBondPct !== null
                                  ? `${pm.secureBondPct}% vínculo seguro`
                                  : '—'}
                              </span>
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#F1F4F3] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#5E8371]"
                              style={{ width: `${Math.max(pct, 6)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center gap-2 text-xs text-[#768482]">
                <Heart className="w-3.5 h-3.5 text-[#5E8371] shrink-0" />
                <span>
                  Estos datos alimentan automáticamente el chat de Balance para responder preguntas sobre tus vínculos.
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
