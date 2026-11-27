import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Database,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  countStateEntities,
  migrateLocalToSupabase,
} from '../../services/storage/localToSupabaseMigration';
import { BalanceDataState, MigrationReport } from '../../services/storage/types';
import { Modal } from '../ui/Modal';

interface MigrationModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  userEmail: string;
  localSnapshot: BalanceDataState;
  hasExistingRemoteData: boolean;
  onMigrationVerified: (report: MigrationReport) => Promise<void> | void;
}

export function MigrationModal({
  open,
  onClose,
  userId,
  userEmail,
  localSnapshot,
  hasExistingRemoteData,
  onMigrationVerified,
}: MigrationModalProps) {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<MigrationReport | null>(null);

  const counts = useMemo(() => countStateEntities(localSnapshot), [localSnapshot]);
  const totalLocal = useMemo(
    () => Object.values(counts).reduce((sum, n) => sum + n, 0),
    [counts]
  );

  const previewStats = [
    { label: 'Espacios', value: counts.spaces },
    { label: 'Intenciones', value: counts.intentions },
    { label: 'Compromisos', value: counts.commitments },
    { label: 'Objetivos', value: counts.goals },
    { label: 'Evolución', value: counts.evolution },
    { label: 'Diario', value: counts.diary },
    { label: 'Movimientos', value: counts.movements },
    { label: 'Cuentas / Deudas', value: `${counts.financeAccounts} / ${counts.financeDebts}` },
    { label: 'Relaciones', value: `${counts.relationshipPeople} / ${counts.relationshipInteractions}` },
    { label: 'Conversaciones', value: counts.conversations },
    { label: 'Memorias IA', value: counts.aiMemories },
    { label: 'Biblioteca', value: counts.library },
  ];

  const handleRunMigration = async () => {
    setRunning(true);
    setReport(null);
    const result = await migrateLocalToSupabase({
      userId,
      localSnapshot,
      strategy: 'merge',
    });
    setReport(result);
    setRunning(false);

    if (result.ok && result.allVerified) {
      await onMigrationVerified(result);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Migrar datos locales a Supabase"
      subtitle={`Cuenta destino: ${userEmail}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="p-3.5 rounded-xl bg-[#ECF4F5] border border-[#D4E4E6] flex items-start gap-2.5 text-xs text-[#135D66] leading-relaxed">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-[#172121]">
              Migración segura, verificable e idempotente
            </p>
            <p className="text-[#4E5D5B]">
              Tus datos locales en este navegador <strong>no se borran ni se modifican</strong>.
              Los registros se sincronizan usando identificadores únicos (UPSERT) para evitar duplicados aunque ejecutes este proceso más de una vez.
            </p>
            {hasExistingRemoteData && (
              <p className="text-[#4E5D5B]">
                Esta cuenta ya tiene registros en Supabase: los datos locales se combinarán sin sobrescribir registros exclusivos de la nube.
              </p>
            )}
          </div>
        </div>

        {!report && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#4E5D5B] inline-flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#135D66]" />
                  Resumen detectado en respaldo local
                </span>
                <span className="text-xs font-mono font-semibold text-[#172121] tabular-nums">
                  {totalLocal} registros
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {previewStats.map((stat) => (
                  <div
                    key={stat.label}
                    className="p-2.5 rounded-xl bg-[#F7F8F7] border border-[#EFF2F1]"
                  >
                    <p className="text-[11px] text-[#768482] truncate">{stat.label}</p>
                    <p className="text-sm font-semibold font-mono text-[#172121] tabular-nums mt-0.5">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFF2F1]">
              <button
                type="button"
                onClick={onClose}
                disabled={running}
                className="px-4 py-2 rounded-xl border border-[#E5EAE8] text-xs font-medium text-[#52605E] hover:text-[#172121] transition-colors cursor-pointer"
              >
                Ahora no
              </button>
              <button
                type="button"
                onClick={handleRunMigration}
                disabled={running}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {running ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Migrando y verificando...</span>
                  </>
                ) : (
                  <>
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>Migrar y verificar en Supabase</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}

        {report && (
          <div className="space-y-4">
            {report.ok && report.allVerified ? (
              <div className="p-3.5 rounded-xl bg-[#EEF4F0] border border-[#D4E4DA] flex items-start gap-2.5 text-xs text-[#2E4D3E]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#5E8371]" />
                <div>
                  <p className="font-semibold">
                    Migración completada y verificada en Supabase
                  </p>
                  <p className="mt-0.5">
                    Todos los conteos en Supabase coinciden con tus datos locales. Tu respaldo local en el navegador permanece intacto.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#FDF2F2] border border-[#F2DCDC] flex items-start gap-2.5 text-xs text-[#9F4A4A]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {report.error
                      ? 'La migración encontró un error'
                      : 'Algunas entidades requieren reintento'}
                  </p>
                  <p className="mt-0.5">
                    {report.error ??
                      'No se eliminó ningún dato local. Puedes volver a ejecutar la migración con seguridad.'}
                  </p>
                </div>
              </div>
            )}

            <div className="border border-[#E5EAE8] rounded-xl overflow-hidden">
              <div className="grid grid-cols-12 px-3 py-2 bg-[#F7F8F7] border-b border-[#E5EAE8] text-[11px] font-medium text-[#52605E]">
                <span className="col-span-6">Entidad</span>
                <span className="col-span-2 text-right">Local</span>
                <span className="col-span-2 text-right">Nube</span>
                <span className="col-span-2 text-right">Estado</span>
              </div>
              <div className="divide-y divide-[#EFF2F1] max-h-56 overflow-y-auto">
                {report.items.map((item) => (
                  <div
                    key={item.key}
                    className="grid grid-cols-12 px-3 py-1.5 text-xs items-center"
                  >
                    <span className="col-span-6 text-[#172121] truncate">{item.label}</span>
                    <span className="col-span-2 text-right font-mono text-[#52605E] tabular-nums">
                      {item.localCount}
                    </span>
                    <span className="col-span-2 text-right font-mono text-[#172121] tabular-nums">
                      {item.cloudCount}
                    </span>
                    <span className="col-span-2 text-right">
                      {item.verified ? (
                        <span className="text-[#5E8371] font-medium">OK</span>
                      ) : (
                        <span className="text-[#9F4A4A] font-medium">Pend.</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#EFF2F1]">
              {(!report.ok || !report.allVerified) && (
                <button
                  type="button"
                  onClick={handleRunMigration}
                  disabled={running}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#135D66] text-[#135D66] text-xs font-medium hover:bg-[#ECF4F5] transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reintentar migración</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#135D66] text-white text-xs font-medium hover:bg-[#0E4950] transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
