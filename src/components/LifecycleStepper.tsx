import { Check } from 'lucide-react';
import type { ComplaintStatus } from '../types';

interface LifecycleStepperProps {
  status: ComplaintStatus;
}

const STAGES: { key: ComplaintStatus; label: string }[] = [
  { key: 'Submitted', label: 'Reported' },
  { key: 'Acknowledged', label: 'Acknowledged' },
  { key: 'Assigned', label: 'Assigned' },
  { key: 'In Progress', label: 'In Repair' },
  { key: 'Resolved', label: 'Confirmed' },
];

function getStageIndex(status: ComplaintStatus): number {
  switch (status) {
    case 'Submitted':
      return 0;
    case 'Acknowledged':
      return 1;
    case 'Assigned':
      return 2;
    case 'In Progress':
    case 'Reopened':
      return 3;
    case 'Pending Confirmation':
      return 4;
    case 'Resolved':
      return 5;
  }
}

export function LifecycleStepper({ status }: LifecycleStepperProps) {
  const currentIdx = getStageIndex(status);
  const isWaitingConfirmation = status === 'Pending Confirmation';
  const isReopened = status === 'Reopened';

  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-2">
        {STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx;
          const isCurrent =
            idx === currentIdx ||
            (isWaitingConfirmation && idx === 4) ||
            (isReopened && idx === 3);

          const circleClass = isCompleted
            ? 'bg-teal-600 border-teal-600 text-white'
            : isCurrent
              ? isWaitingConfirmation
                ? 'bg-amber-50 border-amber-600 text-amber-700'
                : isReopened
                  ? 'bg-red-50 border-red-600 text-red-700'
                  : 'bg-slate-900 border-slate-900 text-white'
              : 'bg-white border-slate-300 text-slate-400';

          const labelClass = isCompleted
            ? 'text-teal-700 font-medium'
            : isCurrent
              ? isWaitingConfirmation
                ? 'text-amber-700 font-semibold'
                : isReopened
                  ? 'text-red-700 font-semibold'
                  : 'text-slate-900 font-semibold'
              : 'text-slate-400';

          return (
            <div key={stage.key} className="flex-1 flex flex-col items-center relative">
              {idx > 0 && (
                <div
                  className={`absolute top-3.5 right-1/2 w-full h-[2px] -z-0 ${
                    idx <= currentIdx ? 'bg-teal-600' : 'bg-slate-200'
                  }`}
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative z-10 w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-mono tabular-nums transition-colors ${circleClass}`}
              >
                {isCompleted ? <Check className="w-3.5 h-3.5" /> : idx + 1}
              </div>
              <span className={`mt-1.5 text-[11px] text-center leading-tight ${labelClass}`}>
                {idx === 4 && isWaitingConfirmation ? 'Verify Fix' : stage.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
