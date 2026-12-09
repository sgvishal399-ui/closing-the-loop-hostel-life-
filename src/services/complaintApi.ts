import { createSeedComplaints } from '../data/seedComplaints';
import {
  TECHNICIANS,
  type Complaint,
  type ComplaintCategory,
  type ComplaintPriority,
  type TimelineEntry,
  type UserRole,
} from '../types';

const STORAGE_KEY = 'hostelloop_complaints_fallback_v1';
const CHANNEL_NAME = 'hostelloop_complaints_sync';

let useLocalFallback = false;

function readLocalComplaints(): Complaint[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage error
  }
  const seeded = createSeedComplaints();
  writeLocalComplaints(seeded);
  return seeded;
}

function writeLocalComplaints(list: Complaint[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage error
  }
}

function broadcastLocal(type: 'created' | 'updated', complaint: Complaint): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type, complaint });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailability
  }
}

function makeTimeline(
  status: TimelineEntry['status'],
  actorName: string,
  actorRole: UserRole,
  note: string,
  photoUrl?: string
): TimelineEntry {
  return {
    id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    status,
    actorName,
    actorRole,
    note,
    timestamp: new Date().toISOString(),
    ...(photoUrl ? { photoUrl } : {}),
  };
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('BACKEND_UNAVAILABLE');
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Request failed');
  }
  return data as T;
}

export async function fetchComplaints(): Promise<{ items: Complaint[]; mode: 'server' | 'local' }> {
  if (useLocalFallback) {
    return { items: readLocalComplaints(), mode: 'local' };
  }
  try {
    const items = await apiRequest<Complaint[]>('/api/complaints');
    return { items, mode: 'server' };
  } catch (err) {
    if (err instanceof Error && err.message === 'BACKEND_UNAVAILABLE') {
      useLocalFallback = true;
      return { items: readLocalComplaints(), mode: 'local' };
    }
    useLocalFallback = true;
    return { items: readLocalComplaints(), mode: 'local' };
  }
}

export async function createComplaint(payload: {
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  hostelBlock: string;
  roomNumber: string;
  studentName: string;
  studentId: string;
  photoUrl?: string;
}): Promise<Complaint> {
  if (!useLocalFallback) {
    try {
      return await apiRequest<Complaint>('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (!(err instanceof Error && err.message === 'BACKEND_UNAVAILABLE')) {
        throw err;
      }
      useLocalFallback = true;
    }
  }

  const list = readLocalComplaints();
  const maxNum = list.reduce((max, item) => {
    const match = /^CMP-(\d+)$/.exec(item.id);
    const num = match ? Number.parseInt(match[1], 10) : 0;
    return num > max ? num : max;
  }, 2046);
  const now = new Date().toISOString();
  const created: Complaint = {
    id: `CMP-${maxNum + 1}`,
    title: payload.title,
    description: payload.description,
    category: payload.category,
    hostelBlock: payload.hostelBlock,
    roomNumber: payload.roomNumber,
    studentName: payload.studentName,
    studentId: payload.studentId,
    priority: payload.priority,
    status: 'Submitted',
    ...(payload.photoUrl ? { photoUrl: payload.photoUrl } : {}),
    createdAt: now,
    updatedAt: now,
    timeline: [
      makeTimeline(
        'Submitted',
        payload.studentName,
        'student',
        `Complaint submitted for ${payload.hostelBlock}, ${payload.roomNumber}.`,
        payload.photoUrl
      ),
    ],
  };
  writeLocalComplaints([created, ...list]);
  broadcastLocal('created', created);
  return created;
}

export async function patchComplaintAction(
  id: string,
  action: 'acknowledge' | 'assign' | 'progress' | 'complete' | 'confirm',
  body: Record<string, unknown>
): Promise<Complaint> {
  if (!useLocalFallback) {
    try {
      return await apiRequest<Complaint>(`/api/complaints/${id}/${action}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (err) {
      if (!(err instanceof Error && err.message === 'BACKEND_UNAVAILABLE')) {
        throw err;
      }
      useLocalFallback = true;
    }
  }

  const list = readLocalComplaints();
  const idx = list.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error('Complaint not found.');
  const existing = list[idx];
  const now = new Date().toISOString();
  let updated = existing;

  if (action === 'acknowledge') {
    const slaHours = Number(body.slaHours) || 24;
    const priority = (body.priority as ComplaintPriority) || existing.priority;
    const note =
      (typeof body.note === 'string' && body.note) ||
      `Acknowledged by Warden Office. Expected resolution within ${slaHours} hours.`;
    updated = {
      ...existing,
      priority,
      status:
        existing.status === 'Submitted' || existing.status === 'Reopened'
          ? 'Acknowledged'
          : existing.status,
      expectedResolutionBy: new Date(Date.now() + slaHours * 3600000).toISOString(),
      updatedAt: now,
      timeline: [...existing.timeline, makeTimeline('Acknowledged', 'Warden Meera Iyer', 'warden', note)],
    };
  } else if (action === 'assign') {
    const tech = TECHNICIANS.find((t) => t.id === body.technicianId) || TECHNICIANS[0];
    const slaHours = Number(body.slaHours) || 24;
    const priority = (body.priority as ComplaintPriority) || existing.priority;
    const note =
      (typeof body.note === 'string' && body.note) ||
      `Assigned to ${tech.name} (${tech.trade}).`;
    updated = {
      ...existing,
      priority,
      status: 'Assigned',
      assignedTechnician: tech,
      expectedResolutionBy: new Date(Date.now() + slaHours * 3600000).toISOString(),
      updatedAt: now,
      timeline: [...existing.timeline, makeTimeline('Assigned', 'Warden Meera Iyer', 'warden', note)],
    };
  } else if (action === 'progress') {
    const actorName = String(body.actorName || existing.assignedTechnician?.name || 'Technician');
    const note = String(body.note || 'Technician arrived at location and started repair work.');
    updated = {
      ...existing,
      status: 'In Progress',
      updatedAt: now,
      timeline: [...existing.timeline, makeTimeline('In Progress', actorName, 'technician', note)],
    };
  } else if (action === 'complete') {
    const actorName = String(body.actorName || existing.assignedTechnician?.name || 'Technician');
    const resolutionNotes = String(body.resolutionNotes || 'Repair completed and verified on-site.');
    const resolutionPhotoUrl =
      typeof body.resolutionPhotoUrl === 'string' ? body.resolutionPhotoUrl : undefined;
    updated = {
      ...existing,
      status: 'Pending Confirmation',
      resolutionNotes,
      ...(resolutionPhotoUrl ? { resolutionPhotoUrl } : {}),
      updatedAt: now,
      timeline: [
        ...existing.timeline,
        makeTimeline(
          'Pending Confirmation',
          actorName,
          'technician',
          `${resolutionNotes} Awaiting student confirmation.`,
          resolutionPhotoUrl
        ),
      ],
    };
  } else if (action === 'confirm') {
    const approved = Boolean(body.approved);
    const rating = Number(body.rating) || 5;
    const feedback = typeof body.feedback === 'string' ? body.feedback : '';
    const actorName = String(body.actorName || existing.studentName);
    if (approved) {
      updated = {
        ...existing,
        status: 'Resolved',
        studentRating: rating,
        studentFeedback: feedback || 'Confirmed issue resolved satisfactorily.',
        resolvedAt: now,
        updatedAt: now,
        timeline: [
          ...existing.timeline,
          makeTimeline(
            'Resolved',
            actorName,
            'student',
            `Student confirmed resolution (${rating}/5)${feedback ? `: ${feedback}` : '.'}`
          ),
        ],
      };
    } else {
      const reason = feedback || 'Issue still persists after repair check; reopened by student.';
      updated = {
        ...existing,
        status: 'Reopened',
        studentFeedback: reason,
        updatedAt: now,
        timeline: [
          ...existing.timeline,
          makeTimeline('Reopened', actorName, 'student', `Reopened by student: ${reason}`),
        ],
      };
    }
  }

  list[idx] = updated;
  writeLocalComplaints(list);
  broadcastLocal('updated', updated);
  return updated;
}

export async function postComplaintComment(
  id: string,
  payload: { note: string; actorName: string; actorRole: UserRole }
): Promise<Complaint> {
  if (!useLocalFallback) {
    try {
      return await apiRequest<Complaint>(`/api/complaints/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (!(err instanceof Error && err.message === 'BACKEND_UNAVAILABLE')) {
        throw err;
      }
      useLocalFallback = true;
    }
  }

  const list = readLocalComplaints();
  const idx = list.findIndex((c) => c.id === id);
  if (idx === -1) throw new Error('Complaint not found.');
  const existing = list[idx];
  const updated: Complaint = {
    ...existing,
    updatedAt: new Date().toISOString(),
    timeline: [
      ...existing.timeline,
      makeTimeline('Comment', payload.actorName, payload.actorRole, payload.note),
    ],
  };
  list[idx] = updated;
  writeLocalComplaints(list);
  broadcastLocal('updated', updated);
  return updated;
}
