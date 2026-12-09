import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  RotateCcw,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type { ComplaintPriority, ComplaintStatus } from '../types';
import { getPriorityAccent, getStatusAccent } from '../utils/format';

interface ComplaintStatusLineProps {
  status: ComplaintStatus;
  priority?: ComplaintPriority;
}

export function ComplaintStatusLine({ status, priority }: ComplaintStatusLineProps) {
  const accent = getStatusAccent(status);

  const renderIcon = () => {
    switch (status) {
      case 'Submitted':
        return <Inbox className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'Acknowledged':
        return <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'Assigned':
        return <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'In Progress':
        return <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'Pending Confirmation':
        return <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'Resolved':
        return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
      case 'Reopened':
        return <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <div className="inline-flex items-center gap-2 text-xs whitespace-nowrap shrink-0">
      <span className={`inline-flex items-center gap-1.5 font-medium ${accent.textClass}`}>
        {renderIcon()}
        <span>{status}</span>
      </span>
      {priority && (
        <>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className={getPriorityAccent(priority)}>{priority} Priority</span>
        </>
      )}
    </div>
  );
}
