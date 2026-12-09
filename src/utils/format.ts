import type { ComplaintPriority, ComplaintStatus } from '../types';

export function formatRelativeTime(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatSlaWindow(isoString?: string): { label: string; overdue: boolean } | null {
  if (!isoString) return null;
  const target = new Date(isoString).getTime();
  const diffMs = target - Date.now();
  const diffMin = Math.round(diffMs / 60000);

  if (diffMin < 0) {
    const overdueHr = Math.max(1, Math.round(Math.abs(diffMin) / 60));
    return { label: `Overdue by ${overdueHr}h`, overdue: true };
  }
  if (diffMin < 60) {
    return { label: `Due in ${Math.max(1, diffMin)}m`, overdue: false };
  }
  const hours = Math.round(diffMin / 60);
  if (hours < 48) {
    return { label: `Due in ${hours}h`, overdue: false };
  }
  const days = Math.round(hours / 24);
  return { label: `Due in ${days}d`, overdue: false };
}

export function getStatusAccent(status: ComplaintStatus): {
  textClass: string;
  dotClass: string;
  shortNote: string;
} {
  switch (status) {
    case 'Submitted':
      return {
        textClass: 'text-slate-700',
        dotClass: 'bg-slate-500',
        shortNote: 'Awaiting warden review',
      };
    case 'Acknowledged':
      return {
        textClass: 'text-blue-700',
        dotClass: 'bg-blue-600',
        shortNote: 'Queued for dispatch',
      };
    case 'Assigned':
      return {
        textClass: 'text-indigo-700',
        dotClass: 'bg-indigo-600',
        shortNote: 'Technician assigned',
      };
    case 'In Progress':
      return {
        textClass: 'text-teal-700',
        dotClass: 'bg-teal-600',
        shortNote: 'Repair underway',
      };
    case 'Pending Confirmation':
      return {
        textClass: 'text-amber-700',
        dotClass: 'bg-amber-600',
        shortNote: 'Verify repair to close',
      };
    case 'Resolved':
      return {
        textClass: 'text-emerald-700',
        dotClass: 'bg-emerald-600',
        shortNote: 'Confirmed closed',
      };
    case 'Reopened':
      return {
        textClass: 'text-red-700',
        dotClass: 'bg-red-600',
        shortNote: 'Needs follow-up repair',
      };
  }
}

export function getPriorityAccent(priority: ComplaintPriority): string {
  switch (priority) {
    case 'Low':
      return 'text-slate-600';
    case 'Medium':
      return 'text-blue-700';
    case 'High':
      return 'text-amber-700 font-semibold';
    case 'Urgent':
      return 'text-red-700 font-semibold';
  }
}

export async function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
