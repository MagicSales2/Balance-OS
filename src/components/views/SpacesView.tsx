import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AccentTone,
  Commitment,
  DailyIntention,
  EvolutionPoint,
  FinanceMovement,
  LibraryEntry,
  LifeSpace,
  NavSection,
  RelationshipInteraction,
  RelationshipPerson,
  SpaceIconName,
  SpaceRhythm,
  UserPreferences,
} from '../../types/balance';
import { Modal } from '../ui/Modal';
import {
  SPACE_ICON_OPTIONS,
  SpaceIcon,
  TONE_OPTIONS,
  TONE_STYLES,
} from '../ui/SpaceIcon';
import { SpaceDetailPage } from './SpaceDetailPage';

interface SpacesViewProps {
  spaces: LifeSpace[];
  selectedSpaceId: string | null;
  onSelectSpace: (id: string | null) => void;
  intentions: DailyIntention[];
  commitments: Commitment[];
  library: LibraryEntry[];
  movements: FinanceMovement[];
  evolution: EvolutionPoint[];
  relationshipPeople: RelationshipPerson[];
  relationshipInteractions: RelationshipInteraction[];
  relationshipCategories: string[];
  currency: UserPreferences['currency'];
  onUpdateSpace: (updated: LifeSpace, previousName?: string) => void;
  onAddSpace: (space: LifeSpace) => void;
  onArchiveSpace: (id: string, archived: boolean) => void;
  onDeleteSpace: (id: string) => void;
  onMoveSpace: (id: string, direction: 'prev' | 'next') => void;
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

const RHYTHM_FILTERS: Array<'Todos' | SpaceRhythm> = [
  'Todos',
  'En foco',
  'Activo',
  'En calma',
  'En pausa consciente',
];

export function SpacesView({
  spaces,
  selectedSpaceId,
  onSelectSpace,
  intentions,
  commitments,
  library,
  movements,
  evolution,
  relationshipPeople,
  relationshipInteractions,
  relationshipCategories,
  currency,
  onUpdateSpace,
  onAddSpace,
  onArchiveSpace,
  onDeleteSpace,
  onMoveSpace,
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
}: SpacesViewProps) {
  const [customizeMode, setCustomizeMode] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [filterRhythm, setFilterRhythm] = useState<'Todos' | SpaceRhythm>('Todos');

  const [editingSpace, setEditingSpace] = useState<LifeSpace | null>(null);
  const [editingOriginalName, setEditingOriginalName] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [creatingOpen, setCreatingOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIntention, setNewIntention] = useState('');
  const [newRhythm, setNewRhythm] = useState<SpaceRhythm>('En calma');
  const [newTone, setNewTone] = useState<AccentTone>('sage');
  const [newIcon, setNewIcon] = useState<SpaceIconName>('Sprout');
  const [newObjectiveInput, setNewObjectiveInput] = useState('');
  const [showCreateExtra, setShowCreateExtra] = useState(false);
  const [showEditExtra, setShowEditExtra] = useState(false);

  const sortedSpaces = useMemo(
    () => [...spaces].sort((a, b) => a.sortOrder - b.sortOrder),
    [spaces]
  );

  const activeSpaces = useMemo(
    () => sortedSpaces.filter((s) => !s.archived),
    [sortedSpaces]
  );

  const archivedSpaces = useMemo(
    () => sortedSpaces.filter((s) => s.archived),
    [sortedSpaces]
  );

  const displayedSpaces = useMemo(() => {
    const base = showArchived ? archivedSpaces : activeSpaces;
    if (filterRhythm === 'Todos') return base;
    return base.filter((s) => s.rhythm === filterRhythm);
  }, [showArchived, archivedSpaces, activeSpaces, filterRhythm]);

  const selectedSpace = useMemo(
    () => spaces.find((s) => s.id === selectedSpaceId) ?? null,
    [spaces, selectedSpaceId]
  );

  const getSpaceRelations = (space: LifeSpace) => {
    const spaceIntentions = intentions.filter(
      (i) => i.spaceId === space.id || i.spaceName === space.name
    );
    const spaceCommitments = commitments.filter(
      (c) => c.spaceId === space.id || c.spaceName === space.name
    );
    const spaceNotes = library.filter((n) => n.spaceName === space.name);
    const spaceMovements = movements.filter((m) => m.spaceName === space.name);

    return {
      activitiesCount: spaceIntentions.length + spaceCommitments.length,
      notesCount: spaceNotes.length,
      objectivesCount: space.objectives.length,
      spaceIntentions,
      spaceCommitments,
      spaceNotes,
      spaceMovements,
    };
  };

  // Destination page view when a space is opened
  if (selectedSpace) {
    const rel = getSpaceRelations(selectedSpace);
    return (
      <SpaceDetailPage
        space={selectedSpace}
        allSpaces={spaces}
        intentions={rel.spaceIntentions}
        allIntentions={intentions}
        commitments={rel.spaceCommitments}
        notes={rel.spaceNotes}
        movements={rel.spaceMovements}
        allMovements={movements}
        evolution={evolution}
        relationshipPeople={relationshipPeople}
        relationshipInteractions={relationshipInteractions}
        relationshipCategories={relationshipCategories}
        currency={currency}
        onBack={() => onSelectSpace(null)}
        onUpdateSpace={onUpdateSpace}
        onArchiveSpace={onArchiveSpace}
        onDeleteSpace={onDeleteSpace}
        onToggleIntention={onToggleIntention}
        onAddIntention={onAddIntention}
        onUpdateIntention={onUpdateIntention}
        onDeleteIntention={onDeleteIntention}
        onToggleCommitment={onToggleCommitment}
        onAddCommitment={onAddCommitment}
        onUpdateCommitment={onUpdateCommitment}
        onDeleteCommitment={onDeleteCommitment}
        onAddNote={onAddNote}
        onUpdateNote={onUpdateNote}
        onDeleteNote={onDeleteNote}
        onAddMovement={onAddMovement}
        onDeleteMovement={onDeleteMovement}
        onAddRelationshipPerson={onAddRelationshipPerson}
        onUpdateRelationshipPerson={onUpdateRelationshipPerson}
        onDeleteRelationshipPerson={onDeleteRelationshipPerson}
        onUpdateRelationshipInteraction={onUpdateRelationshipInteraction}
        onDeleteRelationshipInteraction={onDeleteRelationshipInteraction}
        onAddRelationshipCategory={onAddRelationshipCategory}
        onDeleteRelationshipCategory={onDeleteRelationshipCategory}
        onNavigate={onNavigate}
        onAskAi={onAskAi}
      />
    );
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSpace || !editingSpace.name.trim()) return;
    onUpdateSpace(
      {
        ...editingSpace,
        name: editingSpace.name.trim(),
        intention: editingSpace.intention.trim(),
      },
      editingOriginalName
    );
    setEditingSpace(null);
    setConfirmDeleteId(null);
    setShowEditExtra(false);
  };

  const handleCreateSpace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const maxOrder = spaces.reduce((max, s) => Math.max(max, s.sortOrder), -1);
    onAddSpace({
      id: `space-${Date.now()}`,
      slug: newName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-'),
      name: newName.trim(),
      intention:
        newIntention.trim() ||
        'Una dimensión personal pensada para cuidar lo que es importante para ti.',
      rhythm: newRhythm,
      tone: newTone,
      iconName: newIcon,
      objectives: newObjectiveInput.trim() ? [newObjectiveInput.trim()] : [],
      activeNotes: 0,
      weeklyFocusShare: 0,
      visible: true,
      archived: false,
      sortOrder: maxOrder + 1,
    });
    setNewName('');
    setNewIntention('');
    setNewRhythm('En calma');
    setNewTone('sage');
    setNewIcon('Sprout');
    setNewObjectiveInput('');
    setShowCreateExtra(false);
    setCreatingOpen(false);
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-[#E5EAE8]">
        <div className="space-y-1 max-w-xl">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#172121]">
            Mis espacios
          </h1>
          <p className="text-sm text-[#52605E]">
            Dimensiones de tu vida, adaptables a tu ritmo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCustomizeMode((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              customizeMode
                ? 'bg-[#ECF4F5] border-[#135D66]/30 text-[#135D66]'
                : 'bg-white border-[#E5EAE8] text-[#4E5D5B] hover:text-[#172121] hover:border-[#CBD5D3]'
            }`}
          >
            {customizeMode ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Listo</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Personalizar mis espacios</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCreatingOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear espacio</span>
          </button>
        </div>
      </div>

      {/* Customization Helper Banner when active */}
      {customizeMode && (
        <div className="bg-[#ECF4F5]/70 border border-[#135D66]/20 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <p className="text-xs text-[#135D66]">
            Reordena con las flechas, edita, archiva o elimina cualquier espacio.
          </p>
          <button
            type="button"
            onClick={() => setCustomizeMode(false)}
            className="text-xs font-medium text-[#135D66] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Listo
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-[#E5EAE8] rounded-xl w-fit max-w-full">
          {RHYTHM_FILTERS.map((rhythm) => {
            const active = filterRhythm === rhythm;
            return (
              <button
                key={rhythm}
                type="button"
                onClick={() => setFilterRhythm(rhythm)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#ECF4F5] text-[#135D66]'
                    : 'text-[#52605E] hover:text-[#172121] hover:bg-[#F7F8F7]'
                }`}
              >
                {rhythm}
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E5EAE8] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              !showArchived
                ? 'bg-[#F2F5F4] text-[#172121]'
                : 'text-[#52605E] hover:text-[#172121]'
            }`}
          >
            Activos ({activeSpaces.length})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              showArchived
                ? 'bg-[#F2F5F4] text-[#172121]'
                : 'text-[#52605E] hover:text-[#172121]'
            }`}
          >
            Archivados ({archivedSpaces.length})
          </button>
        </div>
      </div>

      {/* Spaces Grid */}
      {displayedSpaces.length === 0 ? (
        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-12 text-center space-y-3">
          <p className="text-base font-medium text-[#172121]">
            {showArchived
              ? 'No tienes espacios archivados'
              : `Sin espacios en “${filterRhythm}”`}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            {showArchived ? (
              <button
                type="button"
                onClick={() => setShowArchived(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-[#ECF4F5] text-[#135D66] hover:bg-[#DFEEF0] transition-colors cursor-pointer"
              >
                Volver a espacios activos
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setFilterRhythm('Todos')}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-[#ECF4F5] text-[#135D66] hover:bg-[#DFEEF0] transition-colors cursor-pointer"
              >
                Mostrar todos los espacios
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {displayedSpaces.map((space, idx) => {
            const tone = TONE_STYLES[space.tone];
            const rel = getSpaceRelations(space);
            const isFirst = idx === 0;
            const isLast = idx === displayedSpaces.length - 1;

            return (
              <article
                key={space.id}
                onClick={() => {
                  if (!customizeMode) onSelectSpace(space.id);
                }}
                className={`bg-white border border-[#E5EAE8] hover:border-[#C5D3D0] rounded-2xl p-6 flex flex-col justify-between gap-5 transition-colors ${
                  customizeMode ? '' : 'cursor-pointer'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tone.iconBg} ${tone.iconText}`}
                      >
                        <SpaceIcon name={space.iconName} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-semibold text-[#172121] truncate">
                          {space.name}
                        </h2>
                        <p className="text-xs text-[#768482]">{space.rhythm}</p>
                      </div>
                    </div>

                    {!customizeMode ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingSpace(space);
                          setEditingOriginalName(space.name);
                          setConfirmDeleteId(null);
                        }}
                        aria-label={`Editar ${space.name}`}
                        className="p-2 -mr-1.5 rounded-lg text-[#768482] hover:text-[#172121] hover:bg-[#F2F5F4] transition-colors cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => onMoveSpace(space.id, 'prev')}
                          aria-label={`Mover ${space.name} antes`}
                          className="p-1.5 rounded-lg border border-[#E5EAE8] text-[#4E5D5B] hover:text-[#172121] hover:bg-[#F2F5F4] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => onMoveSpace(space.id, 'next')}
                          aria-label={`Mover ${space.name} después`}
                          className="p-1.5 rounded-lg border border-[#E5EAE8] text-[#4E5D5B] hover:text-[#172121] hover:bg-[#F2F5F4] disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-sm leading-relaxed text-[#4E5D5B]">
                    {space.intention}
                  </p>
                </div>

                {/* Footer */}
                <div className="pt-4 border-t border-[#EFF2F1] space-y-3">
                  <p className="text-xs text-[#768482] tabular-nums">
                    {space.id === 'relaciones' ? (
                      relationshipPeople.length > 0 ? (
                        <>
                          {relationshipPeople.length}{' '}
                          {relationshipPeople.length === 1 ? 'persona' : 'personas'} ·{' '}
                          {relationshipInteractions.length}{' '}
                          {relationshipInteractions.length === 1
                            ? 'interacción'
                            : 'interacciones'}{' '}
                          · {rel.objectivesCount} objetivos
                        </>
                      ) : (
                        <>
                          Memoria relacional activa · {rel.activitiesCount} pendientes ·{' '}
                          {rel.objectivesCount} objetivos
                        </>
                      )
                    ) : (
                      <>
                        {rel.activitiesCount} pendientes · {rel.notesCount} notas ·{' '}
                        {rel.objectivesCount} objetivos
                      </>
                    )}
                  </p>

                  {customizeMode ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSpace(space);
                          setEditingOriginalName(space.name);
                          setConfirmDeleteId(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F7F8F7] text-[#172121] hover:bg-[#ECF4F5] hover:text-[#135D66] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onArchiveSpace(space.id, !space.archived)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#52605E] hover:text-[#172121] hover:bg-[#F2F5F4] transition-colors cursor-pointer"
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

                        <button
                          type="button"
                          onClick={() => {
                            setEditingSpace(space);
                            setEditingOriginalName(space.name);
                            setConfirmDeleteId(space.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#8C4A4A] hover:bg-[#FAF1F1] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${tone.softText}`}
                      >
                        <span>Abrir espacio</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>

                      {space.archived && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onArchiveSpace(space.id, false);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#135D66] hover:underline cursor-pointer"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span>Restaurar</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal: Editar / Personalizar espacio (from grid quick icon) */}
      <Modal
        open={Boolean(editingSpace)}
        onClose={() => {
          setEditingSpace(null);
          setConfirmDeleteId(null);
          setShowEditExtra(false);
        }}
        title={editingSpace ? `Editar: ${editingSpace.name}` : ''}
        maxWidthClass="max-w-md"
      >
        {editingSpace && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <input
              type="text"
              required
              autoFocus
              value={editingSpace.name}
              onChange={(e) => setEditingSpace({ ...editingSpace, name: e.target.value })}
              placeholder="Nombre del espacio"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#4E5D5B]">Icono</p>
              <div className="grid grid-cols-6 gap-2">
                {SPACE_ICON_OPTIONS.map((opt) => {
                  const selected = editingSpace.iconName === opt.name;
                  return (
                    <button
                      key={opt.name}
                      type="button"
                      title={opt.label}
                      aria-label={opt.label}
                      onClick={() =>
                        setEditingSpace({ ...editingSpace, iconName: opt.name })
                      }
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

            <div className="space-y-2">
              <p className="text-xs font-medium text-[#4E5D5B]">Color</p>
              <div className="flex flex-wrap gap-2">
                {TONE_OPTIONS.map((toneKey) => {
                  const style = TONE_STYLES[toneKey];
                  const selected = editingSpace.tone === toneKey;
                  return (
                    <button
                      key={toneKey}
                      type="button"
                      onClick={() => setEditingSpace({ ...editingSpace, tone: toneKey })}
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

            <button
              type="button"
              onClick={() => setShowEditExtra((v) => !v)}
              className="text-xs text-[#135D66] hover:underline cursor-pointer"
            >
              {showEditExtra ? 'Ocultar detalles' : '+ Descripción y ritmo'}
            </button>

            {showEditExtra && (
              <div className="space-y-3">
                <textarea
                  rows={2}
                  value={editingSpace.intention}
                  onChange={(e) =>
                    setEditingSpace({ ...editingSpace, intention: e.target.value })
                  }
                  placeholder="Descripción breve"
                  className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />

                <select
                  value={editingSpace.rhythm}
                  onChange={(e) =>
                    setEditingSpace({
                      ...editingSpace,
                      rhythm: e.target.value as SpaceRhythm,
                    })
                  }
                  className="w-full px-3.5 py-2 text-xs border border-[#E5EAE8] rounded-xl text-[#172121] bg-white focus:outline-none focus:border-[#135D66]"
                >
                  <option value="En foco">En foco</option>
                  <option value="Activo">Activo</option>
                  <option value="En calma">En calma</option>
                  <option value="En pausa consciente">En pausa consciente</option>
                </select>
              </div>
            )}

            <div className="pt-3 border-t border-[#EFF2F1] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onArchiveSpace(editingSpace.id, !editingSpace.archived);
                    setEditingSpace(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-[#52605E] bg-[#F7F8F7] hover:text-[#172121] cursor-pointer"
                >
                  {editingSpace.archived ? (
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

                {confirmDeleteId === editingSpace.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteSpace(editingSpace.id);
                      setEditingSpace(null);
                      setConfirmDeleteId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#8C4A4A] text-white cursor-pointer"
                  >
                    Confirmar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(editingSpace.id)}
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
                  onClick={() => {
                    setEditingSpace(null);
                    setConfirmDeleteId(null);
                  }}
                  className="px-3 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] transition-colors cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Crear nuevo espacio */}
      <Modal
        open={creatingOpen}
        onClose={() => {
          setCreatingOpen(false);
          setShowCreateExtra(false);
        }}
        title="Crear espacio"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateSpace} className="space-y-4">
          <input
            type="text"
            required
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre (ej. Hogar, Creatividad)"
            className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
          />

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#4E5D5B]">Icono</p>
            <div className="grid grid-cols-6 gap-2">
              {SPACE_ICON_OPTIONS.map((opt) => {
                const selected = newIcon === opt.name;
                return (
                  <button
                    key={opt.name}
                    type="button"
                    title={opt.label}
                    aria-label={opt.label}
                    onClick={() => setNewIcon(opt.name)}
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

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#4E5D5B]">Color</p>
            <div className="flex flex-wrap gap-2">
              {TONE_OPTIONS.map((toneKey) => {
                const style = TONE_STYLES[toneKey];
                const selected = newTone === toneKey;
                return (
                  <button
                    key={toneKey}
                    type="button"
                    onClick={() => setNewTone(toneKey)}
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

          <button
            type="button"
            onClick={() => setShowCreateExtra((v) => !v)}
            className="text-xs text-[#135D66] hover:underline cursor-pointer"
          >
            {showCreateExtra ? 'Ocultar detalles' : '+ Descripción, ritmo y primer objetivo'}
          </button>

          {showCreateExtra && (
            <div className="space-y-3">
              <textarea
                rows={2}
                value={newIntention}
                onChange={(e) => setNewIntention(e.target.value)}
                placeholder="¿Qué representa este espacio?"
                className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={newRhythm}
                  onChange={(e) => setNewRhythm(e.target.value as SpaceRhythm)}
                  className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
                >
                  <option value="En foco">En foco</option>
                  <option value="Activo">Activo</option>
                  <option value="En calma">En calma</option>
                  <option value="En pausa consciente">En pausa consciente</option>
                </select>

                <input
                  type="text"
                  value={newObjectiveInput}
                  onChange={(e) => setNewObjectiveInput(e.target.value)}
                  placeholder="Primer objetivo (opcional)"
                  className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setCreatingOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] transition-colors cursor-pointer"
            >
              Crear
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
