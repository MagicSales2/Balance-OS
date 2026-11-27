import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import {
  GoalPriority,
  GoalStatus,
  LifeSpace,
  PersonalGoal,
  RecordOrigin,
} from '../../types/balance';
import { Modal } from '../ui/Modal';
import { TONE_STYLES } from '../ui/SpaceIcon';

interface GoalsPanelProps {
  goals: PersonalGoal[];
  spaces: LifeSpace[];
  onAddGoal: (goal: PersonalGoal) => void;
  onUpdateGoal: (goal: PersonalGoal) => void;
  onDeleteGoal: (id: string) => void;
}

const GOAL_CATEGORIES = [
  'Negocio y automatización',
  'Proyectos digitales e IA',
  'Finanzas y ahorro',
  'Bienestar y hábitos',
  'Relaciones y entorno',
  'Aprendizaje',
  'Personal',
];

const PRIORITY_META: Record<GoalPriority, { label: string; className: string }> = {
  alta: { label: 'Prioridad alta', className: 'bg-[#FDF2F2] text-[#9F4A4A]' },
  media: { label: 'Prioridad media', className: 'bg-[#FBF6EC] text-[#9A743B]' },
  baja: { label: 'Prioridad baja', className: 'bg-[#F2F5F4] text-[#52605E]' },
};

const STATUS_META: Record<GoalStatus, { label: string; className: string }> = {
  pendiente: { label: 'Pendiente', className: 'bg-[#F2F5F4] text-[#52605E]' },
  en_progreso: { label: 'En progreso', className: 'bg-[#ECF4F5] text-[#135D66]' },
  pausado: { label: 'Pausado', className: 'bg-[#F3F1F8] text-[#7D71A8]' },
  completado: { label: 'Completado', className: 'bg-[#EEF4F0] text-[#4E6E5D]' },
};

const ORIGIN_LABELS: Record<RecordOrigin, string> = {
  manual: 'Manual',
  conversacional: 'Chat',
  ia: 'Generado por IA',
  importado: 'Importado',
};

function formatTargetDate(isoDate?: string): string | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function GoalsPanel({
  goals,
  spaces,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
}: GoalsPanelProps) {
  const activeSpaces = spaces.filter((s) => !s.archived);
  const [statusFilter, setStatusFilter] = useState<'todos' | GoalStatus>('todos');
  const [spaceFilter, setSpaceFilter] = useState<string>('todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(GOAL_CATEGORIES[0]);
  const [spaceId, setSpaceId] = useState(activeSpaces[0]?.id ?? 'trabajo');
  const [targetDate, setTargetDate] = useState('');
  const [priority, setPriority] = useState<GoalPriority>('media');
  const [status, setStatus] = useState<GoalStatus>('en_progreso');
  const [progress, setProgress] = useState(0);

  const stats = useMemo(() => {
    const active = goals.filter(
      (g) => g.status === 'en_progreso' || g.status === 'pendiente'
    );
    const completed = goals.filter((g) => g.status === 'completado');
    const avgProgress =
      goals.length > 0
        ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
        : 0;
    return {
      activeCount: active.length,
      completedCount: completed.length,
      avgProgress,
    };
  }, [goals]);

  const filteredGoals = useMemo(() => {
    return goals
      .filter((g) => {
        const matchesStatus = statusFilter === 'todos' || g.status === statusFilter;
        const matchesSpace = spaceFilter === 'todos' || g.spaceId === spaceFilter;
        return matchesStatus && matchesSpace;
      })
      .sort((a, b) => {
        const statusOrder: Record<GoalStatus, number> = {
          en_progreso: 0,
          pendiente: 1,
          pausado: 2,
          completado: 3,
        };
        const prioOrder: Record<GoalPriority, number> = {
          alta: 0,
          media: 1,
          baja: 2,
        };
        const diffStatus = statusOrder[a.status] - statusOrder[b.status];
        if (diffStatus !== 0) return diffStatus;
        return prioOrder[a.priority] - prioOrder[b.priority];
      });
  }, [goals, statusFilter, spaceFilter]);

  const openCreateModal = () => {
    setEditingGoalId(null);
    setTitle('');
    setDescription('');
    setCategory(GOAL_CATEGORIES[0]);
    setSpaceId(
      spaceFilter !== 'todos' ? spaceFilter : (activeSpaces[0]?.id ?? 'trabajo')
    );
    setTargetDate('');
    setPriority('media');
    setStatus('en_progreso');
    setProgress(0);
    setModalOpen(true);
  };

  const openEditModal = (goal: PersonalGoal) => {
    setEditingGoalId(goal.id);
    setTitle(goal.title);
    setDescription(goal.description ?? '');
    setCategory(goal.category);
    setSpaceId(goal.spaceId);
    setTargetDate(goal.targetDate ?? '');
    setPriority(goal.priority);
    setStatus(goal.status);
    setProgress(goal.progress);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const matchedSpace = spaces.find((s) => s.id === spaceId);
    const nowIso = new Date().toISOString();
    const normalizedProgress =
      status === 'completado' ? 100 : Math.max(0, Math.min(100, progress));

    if (editingGoalId) {
      const existing = goals.find((g) => g.id === editingGoalId);
      if (!existing) return;
      onUpdateGoal({
        ...existing,
        title: title.trim(),
        description: description.trim() || undefined,
        category: category.trim() || 'Personal',
        spaceId,
        spaceName: matchedSpace?.name ?? existing.spaceName,
        targetDate: targetDate || undefined,
        priority,
        status,
        progress: normalizedProgress,
        updatedAt: nowIso,
      });
    } else {
      onAddGoal({
        id: `goal-${Date.now()}`,
        title: title.trim(),
        description: description.trim() || undefined,
        category: category.trim() || 'Personal',
        spaceId,
        spaceName: matchedSpace?.name ?? 'Personal',
        targetDate: targetDate || undefined,
        priority,
        status,
        progress: normalizedProgress,
        origin: 'manual',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    setModalOpen(false);
    setEditingGoalId(null);
  };

  const handleProgressChange = (goal: PersonalGoal, nextProgress: number) => {
    const clamped = Math.max(0, Math.min(100, nextProgress));
    let nextStatus: GoalStatus = goal.status;
    if (clamped === 100) {
      nextStatus = 'completado';
    } else if (clamped > 0 && goal.status === 'pendiente') {
      nextStatus = 'en_progreso';
    } else if (clamped < 100 && goal.status === 'completado') {
      nextStatus = 'en_progreso';
    }

    onUpdateGoal({
      ...goal,
      progress: clamped,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleComplete = (goal: PersonalGoal) => {
    const completing = goal.status !== 'completado';
    onUpdateGoal({
      ...goal,
      status: completing ? 'completado' : 'en_progreso',
      progress: completing ? 100 : Math.min(goal.progress, 75),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-5">
      {/* Compact stats strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-4">
          <p className="text-xs text-[#768482]">Objetivos activos</p>
          <p className="mt-1 text-2xl font-semibold text-[#172121] font-mono tabular-nums">
            {stats.activeCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-4">
          <p className="text-xs text-[#768482]">Completados</p>
          <p className="mt-1 text-2xl font-semibold text-[#5E8371] font-mono tabular-nums">
            {stats.completedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E5EAE8] rounded-2xl p-4">
          <p className="text-xs text-[#768482]">Progreso promedio</p>
          <p className="mt-1 text-2xl font-semibold text-[#135D66] font-mono tabular-nums">
            {stats.avgProgress}%
          </p>
        </div>
      </div>

      {/* Filters & action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'en_progreso', label: 'En progreso' },
              { id: 'pendiente', label: 'Pendientes' },
              { id: 'pausado', label: 'Pausados' },
              { id: 'completado', label: 'Completados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#ECF4F5] text-[#135D66]'
                  : 'bg-white border border-[#E5EAE8] text-[#52605E] hover:text-[#172121]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar objetivos por espacio"
            value={spaceFilter}
            onChange={(e) => setSpaceFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
          >
            <option value="todos">Todas las dimensiones</option>
            {activeSpaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo objetivo</span>
          </button>
        </div>
      </div>

      {/* Goals list */}
      {filteredGoals.length === 0 ? (
        <section className="bg-white border border-[#E5EAE8] rounded-2xl p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-[#ECF4F5] text-[#135D66] flex items-center justify-center mx-auto">
            <Target className="w-5 h-5" />
          </div>
          <p className="text-base font-medium text-[#172121]">
            {goals.length === 0
              ? 'Aún no tienes objetivos personales creados'
              : 'No hay objetivos con los filtros actuales'}
          </p>
          <p className="text-sm text-[#52605E] max-w-md mx-auto">
            Define metas claras con fecha objetivo, prioridad y relación directa con tus espacios de Balance OS.
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {(statusFilter !== 'todos' || spaceFilter !== 'todos') && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('todos');
                  setSpaceFilter('todos');
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-[#F2F5F4] text-[#4E5D5B] hover:text-[#172121] cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[#135D66] text-white hover:bg-[#0E4950] cursor-pointer"
            >
              Crear objetivo
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGoals.map((goal) => {
            const matchedSpace = spaces.find((s) => s.id === goal.spaceId);
            const toneStyle = TONE_STYLES[matchedSpace?.tone ?? 'petrol'];
            const prioMeta = PRIORITY_META[goal.priority];
            const statMeta = STATUS_META[goal.status];
            const formattedDate = formatTargetDate(goal.targetDate);
            const isCompleted = goal.status === 'completado';

            return (
              <article
                key={goal.id}
                className="bg-white border border-[#E5EAE8] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(goal)}
                        aria-label={`Cambiar estado de "${goal.title}"`}
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                          isCompleted
                            ? 'bg-[#5E8371] border-[#5E8371] text-white'
                            : 'bg-white border-[#CBD5D3] hover:border-[#135D66]'
                        }`}
                      >
                        {isCompleted && <Check className="w-3.5 h-3.5" />}
                      </button>

                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-semibold leading-snug ${
                            isCompleted ? 'text-[#768482] line-through' : 'text-[#172121]'
                          }`}
                        >
                          {goal.title}
                        </h3>
                        {goal.description && (
                          <p className="text-xs text-[#52605E] mt-1 leading-relaxed">
                            {goal.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(goal)}
                        aria-label="Editar objetivo"
                        className="p-1.5 rounded-lg text-[#768482] hover:text-[#135D66] hover:bg-[#F2F5F4] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteId === goal.id ? (
                        <div className="flex items-center gap-1 pl-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteGoal(goal.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 rounded-md bg-[#9F4A4A] text-white text-[10px] font-medium cursor-pointer"
                          >
                            Borrar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 text-[10px] text-[#52605E] cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(goal.id)}
                          aria-label="Eliminar objetivo"
                          className="p-1.5 rounded-lg text-[#9AA7A5] hover:text-[#9F4A4A] hover:bg-[#FDF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Metadata tags */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F7F8F7] text-[#4E5D5B] font-medium">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${toneStyle.bar}`}
                        aria-hidden="true"
                      />
                      {goal.spaceName}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md font-medium ${statMeta.className}`}>
                      {statMeta.label}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md font-medium ${prioMeta.className}`}>
                      {prioMeta.label}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#F7F8F7] text-[#768482]">
                      {goal.category}
                    </span>
                  </div>
                </div>

                {/* Progress bar + interactive slider + footer meta */}
                <div className="space-y-2.5 pt-3 border-t border-[#EFF2F1]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#52605E]">Avance</span>
                    <span className="font-mono font-semibold text-[#135D66] tabular-nums">
                      {goal.progress}%
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={goal.progress}
                    aria-label={`Progreso de ${goal.title}`}
                    onChange={(e) => handleProgressChange(goal, Number(e.target.value))}
                    className="w-full h-1.5 accent-[#135D66] cursor-pointer"
                  />

                  <div className="flex items-center justify-between text-[11px] text-[#768482]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formattedDate ? `Meta: ${formattedDate}` : 'Sin fecha límite'}
                    </span>
                    <span>Origen: {ORIGIN_LABELS[goal.origin]}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal: Create / Edit Goal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoalId ? 'Editar objetivo' : 'Nuevo objetivo personal'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="goal-title" className="block text-xs font-medium text-[#4E5D5B]">
              Título del objetivo
            </label>
            <input
              id="goal-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Automatizar respuestas de pedidos de Magia Pastelera"
              className="w-full px-3.5 py-2.5 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="goal-desc" className="block text-xs font-medium text-[#4E5D5B]">
              Descripción o criterio de logro (opcional)
            </label>
            <textarea
              id="goal-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="¿Cómo sabrás que lo lograste?"
              className="w-full px-3.5 py-2 text-sm border border-[#E5EAE8] rounded-xl text-[#172121] focus:outline-none focus:border-[#135D66]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="goal-space" className="block text-xs font-medium text-[#4E5D5B]">
                Dimensión de Balance OS
              </label>
              <select
                id="goal-space"
                value={spaceId}
                onChange={(e) => setSpaceId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                {activeSpaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="goal-cat" className="block text-xs font-medium text-[#4E5D5B]">
                Categoría
              </label>
              <select
                id="goal-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                {GOAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="goal-date" className="block text-xs font-medium text-[#4E5D5B]">
                Fecha meta
              </label>
              <input
                id="goal-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="goal-priority" className="block text-xs font-medium text-[#4E5D5B]">
                Prioridad
              </label>
              <select
                id="goal-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as GoalPriority)}
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                <option value="alta">Alta</option>
                <option value="media">Media</option>
                <option value="baja">Baja</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="goal-status" className="block text-xs font-medium text-[#4E5D5B]">
                Estado
              </label>
              <select
                id="goal-status"
                value={status}
                onChange={(e) => {
                  const nextStatus = e.target.value as GoalStatus;
                  setStatus(nextStatus);
                  if (nextStatus === 'completado') setProgress(100);
                }}
                className="w-full px-3 py-2 text-xs border border-[#E5EAE8] rounded-xl bg-white text-[#172121] focus:outline-none focus:border-[#135D66]"
              >
                <option value="pendiente">Pendiente</option>
                <option value="en_progreso">En progreso</option>
                <option value="pausado">Pausado</option>
                <option value="completado">Completado</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="goal-progress" className="font-medium text-[#4E5D5B]">
                Progreso actual
              </label>
              <span className="font-mono font-semibold text-[#135D66] tabular-nums">
                {progress}%
              </span>
            </div>
            <input
              id="goal-progress"
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="w-full accent-[#135D66] cursor-pointer"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-2 text-xs font-medium text-[#52605E] hover:text-[#172121] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#135D66] text-white rounded-xl hover:bg-[#0E4950] cursor-pointer"
            >
              {editingGoalId ? 'Guardar cambios' : 'Crear objetivo'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
