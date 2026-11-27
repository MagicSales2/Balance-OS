import React, { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { WEEK_DAYS } from '../../data/mockData';
import {
  Commitment,
  DailyIntention,
  EvolutionPoint,
  FinanceMovement,
  LibraryCategory,
  LibraryEntry,
  LifeSpace,
  NavSection,
  RelationshipInteraction,
  RelationshipPerson,
  SpaceRhythm,
  UserPreferences,
} from '../../types/balance';
import {
  SPACE_ICON_OPTIONS,
  SpaceIcon,
  TONE_OPTIONS,
  TONE_STYLES,
} from '../ui/SpaceIcon';
import { RelationsSpacePanel } from './RelationsSpacePanel';

interface SpaceDetailPageProps {
  space: LifeSpace;
  allSpaces: LifeSpace[];
  intentions: DailyIntention[];
  allIntentions: DailyIntention[];
  commitments: Commitment[];
  notes: LibraryEntry[];
  movements: FinanceMovement[];
  allMovements: FinanceMovement[];
  evolution: EvolutionPoint[];
  relationshipPeople: RelationshipPerson[];
  relationshipInteractions: RelationshipInteraction[];
  relationshipCategories: string[];
  currency: UserPreferences['currency'];
  onBack: () => void;
  onUpdateSpace: (updated: LifeSpace, previousName?: string) => void;
  onArchiveSpace: (id: string, archived: boolean) => void;
  onDeleteSpace: (id: string) => void;
  onToggleIntention: (id: string) => void;
  onAddIntention: (title: string, spaceId: string, timeWindow?: string) => void;
  onUpdateIntention: (updated: DailyIntention) => void;
  onDeleteIntention: (id: string) => void;
  onToggleCommitment: (id: string) => void;
  onAddCommitment: (commitment: Commitment) => void;
  onUpdateCommitment: (updated: Commitment) => void;
  onDeleteCommitment: (id: string) => void;
  onAddNote: (entry: LibraryEntry) => void;
  onUpdateNote: (updated: LibraryEntry) => void;
  onDeleteNote: (id: string) => void;
  onAddMovement: (movement: FinanceMovement) => void;
  onDeleteMovement: (id: string) => void;
  onAddRelationshipPerson: (person: RelationshipPerson) => void;
  onUpdateRelationshipPerson: (updated: RelationshipPerson) => void;
  onDeleteRelationshipPerson: (id: string) => void;
  onUpdateRelationshipInteraction: (updated: RelationshipInteraction) => void;
  onDeleteRelationshipInteraction: (id: string) => void;
  onAddRelationshipCategory: (category: string) => void;
  onDeleteRelationshipCategory: (category: string) => void;
  onNavigate: (section: NavSection) => void;
  onAskAi: (prompt: string) => void;
}

const RHYTHM_OPTIONS: SpaceRhythm[] = [
  'En foco',
  'Activo',
  'En calma',
  'En pausa consciente',
];

const NOTE_CATEGORIES: LibraryCategory[] = ['Nota', 'Idea', 'Reflexión', 'Recurso'];

function formatMoney(amount: number, currency: UserPreferences['currency']): string {
  if (currency === 'EUR') return `${amount.toLocaleString('es-ES')} €`;
  if (currency === 'COP') return `$${amount.toLocaleString('es-CO')} COP`;
  return `$${amount.toLocaleString('es-ES')}`;
}

export function SpaceDetailPage({
  space,
  allSpaces,
  intentions,
  allIntentions,
  commitments,
  notes,
  movements,
  allMovements,
  evolution,
  relationshipPeople,
  relationshipInteractions,
  relationshipCategories,
  currency,
  onBack,
  onUpdateSpace,
  onArchiveSpace,
  onDeleteSpace,
  onToggleIntention,
  onAddIntention,
  onUpdateIntention,
  onDeleteIntention,
  onToggleCommitment,
  onAddCommitment,
  onUpdateCommitment,
  onDeleteCommitment,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onAddMovement,
  onDeleteMovement,
  onAddRelationshipPerson,
  onUpdateRelationshipPerson,
  onDeleteRelationshipPerson,
  onUpdateRelationshipInteraction,
  onDeleteRelationshipInteraction,
  onAddRelationshipCategory,
  onDeleteRelationshipCategory,
  onNavigate,
  onAskAi,
}: SpaceDetailPageProps) {
  const tone = TONE_STYLES[space.tone];

  // Space identity inline editor
  const [editingMeta, setEditingMeta] = useState(false);
  const [draftName, setDraftName] = useState(space.name);
  const [draftIntention, setDraftIntention] = useState(space.intention);
  const [draftIcon, setDraftIcon] = useState(space.iconName);
  const [draftTone, setDraftTone] = useState(space.tone);
  const [draftRhythm, setDraftRhythm] = useState(space.rhythm);
  const [confirmDeleteSpace, setConfirmDeleteSpace] = useState(false);

  // Add task / commitment inline
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [scheduleTask, setScheduleTask] = useState(false);
  const [taskDayIndex, setTaskDayIndex] = useState(2);
  const [taskStartTime, setTaskStartTime] = useState('10:00');
  const [taskDuration, setTaskDuration] = useState('45 min');

  // Inline edit intention
  const [editingIntentionId, setEditingIntentionId] = useState<string | null>(null);
  const [editIntTitle, setEditIntTitle] = useState('');
  const [editIntWindow, setEditIntWindow] = useState('');

  // Inline edit commitment
  const [editingCommitmentId, setEditingCommitmentId] = useState<string | null>(null);
  const [editComTitle, setEditComTitle] = useState('');
  const [editComDay, setEditComDay] = useState(2);
  const [editComTime, setEditComTime] = useState('10:00');
  const [editComDuration, setEditComDuration] = useState('45 min');

  // Objectives inline add & edit
  const [newObjective, setNewObjective] = useState('');
  const [editingObjectiveIdx, setEditingObjectiveIdx] = useState<number | null>(null);
  const [editObjectiveText, setEditObjectiveText] = useState('');

  // Notes inline view, add & edit
  const [expandedNoteId, setExpandedNoteId] = useState<string | null>(notes[0]?.id ?? null);
  const [addingNote, setAddingNote] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteCategory, setNewNoteCategory] = useState<LibraryCategory>('Nota');
  const [newNoteContent, setNewNoteContent] = useState('');

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editNoteTitle, setEditNoteTitle] = useState('');
  const [editNoteCategory, setEditNoteCategory] = useState<LibraryCategory>('Nota');
  const [editNoteContent, setEditNoteContent] = useState('');

  // Finance inline add
  const [addingMovement, setAddingMovement] = useState(false);
  const [movType, setMovType] = useState<'gasto' | 'ingreso'>('gasto');
  const [movConcept, setMovConcept] = useState('');
  const [movAmount, setMovAmount] = useState('');

  const openMetaEditor = () => {
    setDraftName(space.name);
    setDraftIntention(space.intention);
    setDraftIcon(space.iconName);
    setDraftTone(space.tone);
    setDraftRhythm(space.rhythm);
    setConfirmDeleteSpace(false);
    setEditingMeta((prev) => !prev);
  };

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    onUpdateSpace(
      {
        ...space,
        name: trimmed,
        intention: draftIntention.trim(),
        iconName: draftIcon,
        tone: draftTone,
        rhythm: draftRhythm,
      },
      space.name
    );
    setEditingMeta(false);
  };

  const handleAddTaskOrCommitment = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTaskTitle.trim();
    if (!clean) return;

    if (scheduleTask) {
      const dayObj = WEEK_DAYS.find((d) => d.index === taskDayIndex);
      onAddCommitment({
        id: `com-${Date.now()}`,
        title: clean,
        spaceId: space.id,
        spaceName: space.name,
        dayIndex: taskDayIndex,
        dateLabel: dayObj ? `${dayObj.label} nov` : 'Miércoles 18 nov',
        startTime: taskStartTime,
        duration: taskDuration,
        kind: 'Enfoque',
        completed: false,
      });
    } else {
      onAddIntention(clean, space.id, 'Flexible');
    }

    setNewTaskTitle('');
    setScheduleTask(false);
  };

  const startEditIntention = (item: DailyIntention) => {
    setEditingCommitmentId(null);
    setEditingIntentionId(item.id);
    setEditIntTitle(item.title);
    setEditIntWindow(item.postponedTo ?? item.timeWindow);
  };

  const saveEditIntention = (item: DailyIntention) => {
    const clean = editIntTitle.trim();
    if (!clean) return;
    onUpdateIntention({
      ...item,
      title: clean,
      timeWindow: editIntWindow.trim() || 'Flexible',
      postponedTo: undefined,
    });
    setEditingIntentionId(null);
  };

  const startEditCommitment = (com: Commitment) => {
    setEditingIntentionId(null);
    setEditingCommitmentId(com.id);
    setEditComTitle(com.title);
    setEditComDay(com.dayIndex);
    setEditComTime(com.startTime);
    setEditComDuration(com.duration);
  };

  const saveEditCommitment = (com: Commitment) => {
    const clean = editComTitle.trim();
    if (!clean) return;
    const dayObj = WEEK_DAYS.find((d) => d.index === editComDay);
    onUpdateCommitment({
      ...com,
      title: clean,
      dayIndex: editComDay,
      dateLabel: dayObj ? `${dayObj.label} nov` : com.dateLabel,
      startTime: editComTime,
      duration: editComDuration,
    });
    setEditingCommitmentId(null);
  };

  const handleAddObjective = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newObjective.trim();
    if (!clean) return;
    onUpdateSpace({
      ...space,
      objectives: [...space.objectives, clean],
    });
    setNewObjective('');
  };

  const handleSaveObjectiveEdit = (idx: number) => {
    const clean = editObjectiveText.trim();
    if (!clean) return;
    onUpdateSpace({
      ...space,
      objectives: space.objectives.map((o, i) => (i === idx ? clean : o)),
    });
    setEditingObjectiveIdx(null);
  };

  const handleRemoveObjective = (idx: number) => {
    onUpdateSpace({
      ...space,
      objectives: space.objectives.filter((_, i) => i !== idx),
    });
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;
    const created: LibraryEntry = {
      id: `lib-${Date.now()}`,
      title: newNoteTitle.trim(),
      category: newNoteCategory,
      spaceName: space.name,
      updatedAt: 'Hoy',
      content: newNoteContent.trim(),
    };
    onAddNote(created);
    setExpandedNoteId(created.id);
    setNewNoteTitle('');
    setNewNoteContent('');
    setAddingNote(false);
  };

  const startEditNote = (note: LibraryEntry) => {
    setExpandedNoteId(note.id);
    setEditingNoteId(note.id);
    setEditNoteTitle(note.title);
    setEditNoteCategory(note.category);
    setEditNoteContent(note.content);
  };

  const saveEditNote = (note: LibraryEntry) => {
    if (!editNoteTitle.trim() || !editNoteContent.trim()) return;
    onUpdateNote({
      ...note,
      title: editNoteTitle.trim(),
      category: editNoteCategory,
      content: editNoteContent.trim(),
      updatedAt: 'Actualizado hoy',
    });
    setEditingNoteId(null);
  };

  const handleCreateMovement = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(movAmount);
    if (!movConcept.trim() || Number.isNaN(numeric) || numeric <= 0) return;
    onAddMovement({
      id: `fm-${Date.now()}`,
      concept: movConcept.trim(),
      category: movType === 'ingreso' ? 'Ingresos' : space.name,
      date: 'Hoy',
      amount: Math.round(numeric),
      type: movType,
      spaceName: space.name,
    });
    setMovConcept('');
    setMovAmount('');
    setAddingMovement(false);
  };

  const totalActivities = intentions.length + commitments.length;
  const totalIncome = movements
    .filter((m) => m.type === 'ingreso')
    .reduce((acc, m) => acc + m.amount, 0);
  const totalExpenses = movements
    .filter((m) => m.type === 'gasto')
    .reduce((acc, m) => acc + m.amount, 0);

  return (
    <div className="space-y-6">
      {/* Top navigation & quick action */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#52605E] hover:text-[#172121] transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a Mis espacios</span>
        </button>

        <button
          type="button"
          onClick={openMetaEditor}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            editingMeta
              ? 'bg-[#ECF4F5] border-[#135D66]/30 text-[#135D66]'
              : 'bg-white border-[#E5EAE8] text-[#4E5D5B] hover:text-[#172121] hover:border-[#CBD5D3]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{editingMeta ? 'Cerrar edición' : 'Editar espacio'}</span>
        </button>
      </div>

      {/* Space Hero Header */}
      <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tone.iconBg} ${tone.iconText}`}
            >
              <SpaceIcon name={space.iconName} className="w-6 h-6" />
            </div>

            <div className="min-w-0 space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172121]">
                {space.name}
              </h1>
              <p className="text-sm text-[#4E5D5B] leading-relaxed max-w-2xl">
                {space.intention}
              </p>
              <p className="text-xs text-[#768482] tabular-nums pt-0.5">
                {space.id === 'relaciones' ? (
                  <>
                    {relationshipPeople.length}{' '}
                    {relationshipPeople.length === 1 ? 'persona' : 'personas'}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {relationshipInteractions.length}{' '}
                    {relationshipInteractions.length === 1 ? 'interacción' : 'interacciones'}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                  </>
                ) : null}
                {totalActivities} {totalActivities === 1 ? 'pendiente' : 'pendientes'}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {space.objectives.length} {space.objectives.length === 1 ? 'objetivo' : 'objetivos'}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {notes.length} {notes.length === 1 ? 'nota' : 'notas'}
                {space.archived ? (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Archivado
                  </>
                ) : null}
              </p>
            </div>
          </div>

          {/* Direct 1-click rhythm switcher */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl w-fit shrink-0">
            {RHYTHM_OPTIONS.map((r) => {
              const active = space.rhythm === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => onUpdateSpace({ ...space, rhythm: r })}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#135D66] shadow-xs'
                      : 'text-[#52605E] hover:text-[#172121]'
                  }`}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline space settings drawer (no modal!) */}
        {editingMeta && (
          <form
            onSubmit={handleSaveMeta}
            className="pt-5 border-t border-[#EFF2F1] space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4E5D5B]">Nombre</label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#4E5D5B]">Descripción</label>
                <input
                  type="text"
                  value={draftIntention}
                  onChange={(e) => setDraftIntention(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#4E5D5B]">Icono</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {SPACE_ICON_OPTIONS.map((opt) => {
                    const selected = draftIcon === opt.name;
                    return (
                      <button
                        key={opt.name}
                        type="button"
                        title={opt.label}
                        aria-label={opt.label}
                        onClick={() => setDraftIcon(opt.name)}
                        className={`p-2 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#135D66] bg-[#ECF4F5] text-[#135D66]'
                            : 'border-[#E5EAE8] bg-white text-[#52605E] hover:text-[#172121]'
                        }`}
                      >
                        <SpaceIcon name={opt.name} className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#4E5D5B]">Color</p>
                <div className="flex flex-wrap gap-2">
                  {TONE_OPTIONS.map((toneKey) => {
                    const style = TONE_STYLES[toneKey];
                    const selected = draftTone === toneKey;
                    return (
                      <button
                        key={toneKey}
                        type="button"
                        onClick={() => setDraftTone(toneKey)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#135D66] bg-[#F7F8F7] text-[#172121]'
                            : 'border-[#E5EAE8] bg-white text-[#52605E] hover:text-[#172121]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: style.swatch }}
                          aria-hidden="true"
                        />
                        <span>{style.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onArchiveSpace(space.id, !space.archived)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#52605E] bg-[#F7F8F7] hover:text-[#172121] cursor-pointer"
                >
                  {space.archived ? (
                    <>
                      <ArchiveRestore className="w-3.5 h-3.5" />
                      <span>Restaurar</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5" />
                      <span>Archivar</span>
                    </>
                  )}
                </button>

                {confirmDeleteSpace ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSpace(space.id);
                      onBack();
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[#8C4A4A] text-white cursor-pointer"
                  >
                    Confirmar eliminación
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSpace(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#8C4A4A] hover:bg-[#FAF1F1] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMeta(false)}
                  className="px-3.5 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] transition-colors cursor-pointer"
                >
                  Guardar cambios
                </button>
              </div>
            </div>
          </form>
        )}
      </section>

      {/* Intelligent Relational Memory System inside Relaciones y conexiones */}
      {space.id === 'relaciones' && (
        <RelationsSpacePanel
          people={relationshipPeople}
          interactions={relationshipInteractions}
          categories={relationshipCategories}
          evolution={evolution}
          intentions={allIntentions}
          movements={allMovements}
          spaces={allSpaces}
          onAddPerson={onAddRelationshipPerson}
          onUpdatePerson={onUpdateRelationshipPerson}
          onDeletePerson={onDeleteRelationshipPerson}
          onUpdateInteraction={onUpdateRelationshipInteraction}
          onDeleteInteraction={onDeleteRelationshipInteraction}
          onAddCategory={onAddRelationshipCategory}
          onDeleteCategory={onDeleteRelationshipCategory}
          onNavigate={onNavigate}
          onAskAi={onAskAi}
        />
      )}

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pendientes y agenda + Notas */}
        <div className="xl:col-span-7 space-y-6">
          {/* Pendientes y agenda */}
          <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#172121]">
                Pendientes y agenda
              </h2>
              <span className="text-xs text-[#768482] tabular-nums">
                {totalActivities} en este espacio
              </span>
            </div>

            {/* Direct inline composer */}
            <form onSubmit={handleAddTaskOrCommitment} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Añadir pendiente o actividad aquí..."
                  className="flex-1 px-3.5 py-2 text-sm bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl text-[#172121] placeholder:text-[#768482] focus:outline-none focus:border-[#135D66] focus:bg-white transition-colors"
                />
                <button
                  type="submit"
                  disabled={!newTaskTitle.trim()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScheduleTask((v) => !v)}
                  className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    scheduleTask ? 'text-[#135D66]' : 'text-[#768482] hover:text-[#172121]'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>{scheduleTask ? 'Quitar fecha y hora' : '+ Poner día y hora'}</span>
                </button>
              </div>

              {scheduleTask && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <select
                    value={taskDayIndex}
                    onChange={(e) => setTaskDayIndex(Number(e.target.value))}
                    className="px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
                  >
                    {WEEK_DAYS.map((d) => (
                      <option key={d.index} value={d.index}>
                        {d.label} nov
                      </option>
                    ))}
                  </select>

                  <input
                    type="time"
                    value={taskStartTime}
                    onChange={(e) => setTaskStartTime(e.target.value)}
                    className="px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                  />

                  <select
                    value={taskDuration}
                    onChange={(e) => setTaskDuration(e.target.value)}
                    className="px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
                  >
                    <option value="20 min">20 min</option>
                    <option value="30 min">30 min</option>
                    <option value="45 min">45 min</option>
                    <option value="60 min">60 min</option>
                    <option value="90 min">90 min</option>
                  </select>
                </div>
              )}
            </form>

            {totalActivities === 0 ? (
              <p className="text-xs text-[#768482] py-4">
                Aún no hay pendientes ni bloques agendados aquí. Escribe arriba para empezar.
              </p>
            ) : (
              <div className="divide-y divide-[#EFF2F1]">
                {/* Scheduled commitments */}
                {commitments.map((com) => {
                  const isEditing = editingCommitmentId === com.id;
                  return (
                    <div key={com.id} className="py-3 first:pt-1 last:pb-0">
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            value={editComTitle}
                            onChange={(e) => setEditComTitle(e.target.value)}
                            className="w-full px-3 py-1.5 text-sm border border-[#135D66] rounded-lg focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={editComDay}
                              onChange={(e) => setEditComDay(Number(e.target.value))}
                              className="px-2.5 py-1.5 text-xs border border-[#E5EAE8] rounded-lg bg-white"
                            >
                              {WEEK_DAYS.map((d) => (
                                <option key={d.index} value={d.index}>
                                  {d.label} nov
                                </option>
                              ))}
                            </select>
                            <input
                              type="time"
                              value={editComTime}
                              onChange={(e) => setEditComTime(e.target.value)}
                              className="px-2.5 py-1.5 text-xs border border-[#E5EAE8] rounded-lg"
                            />
                            <select
                              value={editComDuration}
                              onChange={(e) => setEditComDuration(e.target.value)}
                              className="px-2.5 py-1.5 text-xs border border-[#E5EAE8] rounded-lg bg-white"
                            >
                              <option value="20 min">20 min</option>
                              <option value="30 min">30 min</option>
                              <option value="45 min">45 min</option>
                              <option value="60 min">60 min</option>
                              <option value="90 min">90 min</option>
                            </select>
                            <div className="ml-auto flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingCommitmentId(null)}
                                className="text-xs text-[#52605E] cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEditCommitment(com)}
                                className="px-3 py-1.5 text-xs font-medium bg-[#135D66] text-white rounded-lg cursor-pointer"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3 group">
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => onToggleCommitment(com.id)}
                              aria-label={`Cambiar estado de "${com.title}"`}
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                                com.completed
                                  ? 'bg-[#5E8371] border-[#5E8371] text-white'
                                  : 'bg-white border-[#CBD5D3] hover:border-[#135D66]'
                              }`}
                            >
                              {com.completed && <Check className="w-3.5 h-3.5" />}
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`text-sm leading-snug ${
                                  com.completed ? 'line-through text-[#768482]' : 'text-[#172121]'
                                }`}
                              >
                                {com.title}
                              </p>
                              <p className="text-xs text-[#135D66] font-mono tabular-nums mt-0.5">
                                {com.dateLabel} · {com.startTime} · {com.duration}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditCommitment(com)}
                              aria-label={`Editar ${com.title}`}
                              className="p-1.5 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCommitment(com.id)}
                              aria-label={`Eliminar ${com.title}`}
                              className="p-1.5 rounded-lg text-[#768482] hover:text-[#8C4A4A] hover:bg-[#FAF1F1] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Daily / flexible intentions */}
                {intentions.map((item) => {
                  const isEditing = editingIntentionId === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`py-3 first:pt-1 last:pb-0 ${item.postponedTo ? 'opacity-65' : ''}`}
                    >
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            value={editIntTitle}
                            onChange={(e) => setEditIntTitle(e.target.value)}
                            className="w-full px-3 py-1.5 text-sm border border-[#135D66] rounded-lg focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <input
                              type="text"
                              value={editIntWindow}
                              onChange={(e) => setEditIntWindow(e.target.value)}
                              placeholder="Momento (ej. Hoy mañana, Flexible)"
                              className="w-52 px-2.5 py-1.5 text-xs border border-[#E5EAE8] rounded-lg focus:outline-none focus:border-[#135D66]"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingIntentionId(null)}
                                className="text-xs text-[#52605E] cursor-pointer"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEditIntention(item)}
                                className="px-3 py-1.5 text-xs font-medium bg-[#135D66] text-white rounded-lg cursor-pointer"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() => onToggleIntention(item.id)}
                              aria-label={`Cambiar estado de "${item.title}"`}
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                                item.completed
                                  ? 'bg-[#5E8371] border-[#5E8371] text-white'
                                  : 'bg-white border-[#CBD5D3] hover:border-[#135D66]'
                              }`}
                            >
                              {item.completed && <Check className="w-3.5 h-3.5" />}
                            </button>
                            <div className="min-w-0 space-y-1">
                              <p
                                className={`text-sm leading-snug ${
                                  item.completed ? 'line-through text-[#768482]' : 'text-[#172121]'
                                }`}
                              >
                                {item.title}
                              </p>
                              {item.steps && item.steps.length > 0 && (
                                <ul className="space-y-0.5 text-xs text-[#4E5D5B] pl-3">
                                  {item.steps.map((step, i) => (
                                    <li key={i}>• {step}</li>
                                  ))}
                                </ul>
                              )}
                              <p className="text-xs text-[#768482]">
                                {item.postponedTo ? `Para ${item.postponedTo}` : item.timeWindow}
                                {item.isSuggestedInitial ? ' · Pendiente inicial sugerido' : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditIntention(item)}
                              aria-label={`Editar ${item.title}`}
                              className="p-1.5 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteIntention(item.id)}
                              aria-label={`Eliminar ${item.title}`}
                              className="p-1.5 rounded-lg text-[#768482] hover:text-[#8C4A4A] hover:bg-[#FAF1F1] cursor-pointer"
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
          </section>

          {/* Notas y documentos */}
          <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#172121]">Notas y recursos</h2>
              <button
                type="button"
                onClick={() => setAddingNote((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#135D66] hover:underline cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingNote ? 'Cerrar' : 'Nueva nota'}</span>
              </button>
            </div>

            {addingNote && (
              <form
                onSubmit={handleCreateNote}
                className="p-4 rounded-xl bg-[#FAFBFB] border border-[#E5EAE8] space-y-3"
              >
                <div className="flex flex-wrap gap-1.5">
                  {NOTE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewNoteCategory(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        newNoteCategory === cat
                          ? 'bg-[#ECF4F5] text-[#135D66]'
                          : 'bg-white border border-[#E5EAE8] text-[#52605E]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  required
                  value={newNoteTitle}
                  onChange={(e) => setNewNoteTitle(e.target.value)}
                  placeholder="Título de la nota..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />
                <textarea
                  rows={4}
                  required
                  value={newNoteContent}
                  onChange={(e) => setNewNoteContent(e.target.value)}
                  placeholder="Escribe aquí ideas, precios, procesos o referencias..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingNote(false)}
                    className="px-3 py-1.5 text-xs text-[#52605E] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer"
                  >
                    Guardar nota
                  </button>
                </div>
              </form>
            )}

            {notes.length === 0 ? (
              <p className="text-xs text-[#768482] py-2">
                Sin notas guardadas en este espacio todavía.
              </p>
            ) : (
              <div className="divide-y divide-[#EFF2F1]">
                {notes.map((note) => {
                  const isExpanded = expandedNoteId === note.id;
                  const isEditing = editingNoteId === note.id;

                  return (
                    <div key={note.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2.5">
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-1.5">
                            {NOTE_CATEGORIES.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setEditNoteCategory(cat)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                                  editNoteCategory === cat
                                    ? 'bg-[#ECF4F5] text-[#135D66]'
                                    : 'bg-[#F7F8F7] text-[#52605E]'
                                }`}
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={editNoteTitle}
                            onChange={(e) => setEditNoteTitle(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-[#135D66] rounded-xl focus:outline-none"
                          />
                          <textarea
                            rows={6}
                            value={editNoteContent}
                            onChange={(e) => setEditNoteContent(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-[#E5EAE8] rounded-xl focus:outline-none focus:border-[#135D66]"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingNoteId(null)}
                              className="px-3 py-1.5 text-xs text-[#52605E] cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEditNote(note)}
                              className="px-3.5 py-1.5 text-xs font-medium bg-[#135D66] text-white rounded-xl cursor-pointer"
                            >
                              Guardar cambios
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedNoteId((prev) => (prev === note.id ? null : note.id))
                              }
                              className="text-left min-w-0 flex-1 cursor-pointer group"
                            >
                              <p className="text-sm font-medium text-[#172121] group-hover:text-[#135D66] transition-colors">
                                {note.title}
                              </p>
                              <p className="text-xs text-[#768482] mt-0.5">
                                {note.category} · {note.updatedAt}
                              </p>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditNote(note)}
                                aria-label={`Editar nota ${note.title}`}
                                className="p-1.5 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteNote(note.id)}
                                aria-label={`Eliminar nota ${note.title}`}
                                className="p-1.5 rounded-lg text-[#768482] hover:text-[#8C4A4A] hover:bg-[#FAF1F1] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedNoteId((prev) => (prev === note.id ? null : note.id))
                                }
                                aria-label={isExpanded ? 'Contraer nota' : 'Leer nota'}
                                className="p-1.5 rounded-lg text-[#768482] hover:text-[#172121] cursor-pointer"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          {isExpanded ? (
                            <p className="text-sm leading-relaxed text-[#3F4D4B] whitespace-pre-line pt-1">
                              {note.content}
                            </p>
                          ) : (
                            <p className="text-xs text-[#52605E] line-clamp-2">{note.content}</p>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Objetivos + Movimientos */}
        <div className="xl:col-span-5 space-y-6">
          {/* Objetivos */}
          <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#172121]">Objetivos</h2>

            {space.objectives.length === 0 ? (
              <p className="text-xs text-[#768482]">
                Aún no defines objetivos para este espacio.
              </p>
            ) : (
              <ul className="divide-y divide-[#EFF2F1]">
                {space.objectives.map((obj, idx) => {
                  const isEditing = editingObjectiveIdx === idx;
                  return (
                    <li key={idx} className="py-2.5 first:pt-0 last:pb-0">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            autoFocus
                            value={editObjectiveText}
                            onChange={(e) => setEditObjectiveText(e.target.value)}
                            className="w-full px-3 py-1.5 text-sm border border-[#135D66] rounded-lg focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingObjectiveIdx(null)}
                              className="text-xs text-[#52605E] cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveObjectiveEdit(idx)}
                              className="px-3 py-1 text-xs font-medium bg-[#135D66] text-white rounded-lg cursor-pointer"
                            >
                              Guardar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm text-[#172121] leading-snug">{obj}</span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingObjectiveIdx(idx);
                                setEditObjectiveText(obj);
                              }}
                              aria-label="Editar objetivo"
                              className="p-1 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveObjective(idx)}
                              aria-label="Eliminar objetivo"
                              className="p-1 rounded-lg text-[#768482] hover:text-[#8C4A4A] hover:bg-[#FAF1F1] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <form onSubmit={handleAddObjective} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newObjective}
                onChange={(e) => setNewObjective(e.target.value)}
                placeholder="Añadir objetivo..."
                className="flex-1 px-3 py-2 text-xs bg-[#F7F8F7] border border-[#E5EAE8] rounded-xl text-[#172121] placeholder:text-[#768482] focus:outline-none focus:border-[#135D66] focus:bg-white"
              />
              <button
                type="submit"
                disabled={!newObjective.trim()}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-[#ECF4F5] text-[#135D66] hover:bg-[#DFEEF0] disabled:opacity-40 transition-colors cursor-pointer shrink-0"
              >
                Añadir
              </button>
            </form>
          </section>

          {/* Movimientos del espacio */}
          <section className="bg-white border border-[#E5EAE8] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-[#172121]">Movimientos</h2>
              <button
                type="button"
                onClick={() => setAddingMovement((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#135D66] hover:underline cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingMovement ? 'Cerrar' : 'Registrar'}</span>
              </button>
            </div>

            {addingMovement && (
              <form
                onSubmit={handleCreateMovement}
                className="p-3.5 rounded-xl bg-[#FAFBFB] border border-[#E5EAE8] space-y-3"
              >
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-white rounded-lg border border-[#E5EAE8]">
                  <button
                    type="button"
                    onClick={() => setMovType('gasto')}
                    className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      movType === 'gasto'
                        ? 'bg-[#F2F5F4] text-[#172121]'
                        : 'text-[#768482]'
                    }`}
                  >
                    Gasto
                  </button>
                  <button
                    type="button"
                    onClick={() => setMovType('ingreso')}
                    className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      movType === 'ingreso'
                        ? 'bg-[#EEF4F0] text-[#5E8371]'
                        : 'text-[#768482]'
                    }`}
                  >
                    Ingreso
                  </button>
                </div>

                <input
                  type="text"
                  required
                  value={movConcept}
                  onChange={(e) => setMovConcept(e.target.value)}
                  placeholder="Concepto..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    required
                    value={movAmount}
                    onChange={(e) => setMovAmount(e.target.value)}
                    placeholder={`Monto (${currency})`}
                    className="flex-1 px-3 py-2 text-xs bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer shrink-0"
                  >
                    Guardar
                  </button>
                </div>
              </form>
            )}

            {movements.length === 0 ? (
              <p className="text-xs text-[#768482]">
                Sin ingresos ni gastos registrados en este espacio.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs pb-2 border-b border-[#EFF2F1] font-mono tabular-nums">
                  <span className="text-[#5E8371]">+{formatMoney(totalIncome, currency)}</span>
                  <span className="text-[#52605E]">−{formatMoney(totalExpenses, currency)}</span>
                </div>
                <div className="divide-y divide-[#EFF2F1]">
                  {movements.map((mov) => (
                    <div
                      key={mov.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#172121] truncate">
                          {mov.concept}
                        </p>
                        <p className="text-[11px] text-[#768482]">{mov.date}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono text-xs font-medium tabular-nums ${
                            mov.type === 'ingreso' ? 'text-[#5E8371]' : 'text-[#172121]'
                          }`}
                        >
                          {mov.type === 'ingreso' ? '+' : '−'}
                          {formatMoney(mov.amount, currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteMovement(mov.id)}
                          aria-label={`Eliminar ${mov.concept}`}
                          className="p-1 rounded-lg text-[#768482] hover:text-[#8C4A4A] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
