import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { createSeedComplaints, TECHNICIAN_DIRECTORY } from './src/data/seedComplaints.ts';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  TimelineEntry,
  UserRole,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const LOCAL_DATA_FILE = path.resolve(__dirname, '.data', 'hostel-complaints.json');
const TMP_DATA_FILE = path.join(os.tmpdir(), 'hostelloop-complaints.json');

let activeDataFile: string | null = LOCAL_DATA_FILE;

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function tryReadJsonFile(filePath: string): Complaint[] | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function tryWriteJsonFile(filePath: string, list: Complaint[]): boolean {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(list, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}

function loadComplaints(): Complaint[] {
  const fromLocal = tryReadJsonFile(LOCAL_DATA_FILE);
  if (fromLocal) {
    activeDataFile = LOCAL_DATA_FILE;
    return fromLocal;
  }

  const fromTmp = tryReadJsonFile(TMP_DATA_FILE);
  if (fromTmp) {
    activeDataFile = TMP_DATA_FILE;
    return fromTmp;
  }

  const seed = createSeedComplaints();
  if (tryWriteJsonFile(LOCAL_DATA_FILE, seed)) {
    activeDataFile = LOCAL_DATA_FILE;
  } else if (tryWriteJsonFile(TMP_DATA_FILE, seed)) {
    activeDataFile = TMP_DATA_FILE;
  } else {
    activeDataFile = null;
  }
  return seed;
}

function saveComplaints(list: Complaint[]): void {
  if (!activeDataFile) return;
  if (!tryWriteJsonFile(activeDataFile, list)) {
    if (activeDataFile !== TMP_DATA_FILE && tryWriteJsonFile(TMP_DATA_FILE, list)) {
      activeDataFile = TMP_DATA_FILE;
    } else {
      activeDataFile = null;
    }
  }
}

let complaints: Complaint[] = loadComplaints();

const sseClients = new Set<express.Response>();

function broadcastEvent(eventName: string, payload: unknown): void {
  const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(serialized);
    } catch {
      sseClients.delete(client);
    }
  }
}

function nextComplaintId(): string {
  const maxNum = complaints.reduce((max, item) => {
    const match = /^CMP-(\d+)$/.exec(item.id);
    if (!match) return max;
    const num = Number.parseInt(match[1], 10);
    return Number.isFinite(num) && num > max ? num : max;
  }, 2046);
  return `CMP-${maxNum + 1}`;
}

function createTimelineEntry(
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

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizePhoto(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:image/') && trimmed.length <= 2_500_000) {
    return trimmed;
  }
  if (trimmed.startsWith('/src/assets/images/') && trimmed.length <= 300) {
    return trimmed;
  }
  return undefined;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, count: complaints.length });
  });

  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write('retry: 3000\n\n');
    res.write(`event: init\ndata: ${JSON.stringify(complaints)}\n\n`);

    sseClients.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/complaints', (_req, res) => {
    const sorted = [...complaints].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    res.json(sorted);
  });

  app.post('/api/complaints', (req, res) => {
    const title = sanitizeText(req.body?.title, 140);
    const description = sanitizeText(req.body?.description, 1500);
    const category = sanitizeText(req.body?.category, 60) as ComplaintCategory;
    const hostelBlock = sanitizeText(req.body?.hostelBlock, 40);
    const roomNumber = sanitizeText(req.body?.roomNumber, 40);
    const studentName = sanitizeText(req.body?.studentName, 80);
    const studentId = sanitizeText(req.body?.studentId, 40) || 'STU-24108';
    const priority = (sanitizeText(req.body?.priority, 20) || 'Medium') as ComplaintPriority;
    const photoUrl = sanitizePhoto(req.body?.photoUrl);

    if (!title || !description || !hostelBlock || !roomNumber || !studentName) {
      res.status(400).json({ error: 'Title, description, block, room number, and student name are required.' });
      return;
    }

    const now = new Date().toISOString();
    const id = nextComplaintId();
    const created: Complaint = {
      id,
      title,
      description,
      category: category || 'Other',
      hostelBlock,
      roomNumber,
      studentName,
      studentId,
      priority,
      status: 'Submitted',
      ...(photoUrl ? { photoUrl } : {}),
      createdAt: now,
      updatedAt: now,
      timeline: [
        createTimelineEntry(
          'Submitted',
          studentName,
          'student',
          `Complaint submitted for ${hostelBlock}, ${roomNumber}.`,
          photoUrl
        ),
      ],
    };

    complaints = [created, ...complaints];
    saveComplaints(complaints);
    broadcastEvent('complaint:created', created);
    res.status(201).json(created);
  });

  app.patch('/api/complaints/:id/acknowledge', (req, res) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const existing = complaints[idx];
    const priority = (sanitizeText(req.body?.priority, 20) || existing.priority) as ComplaintPriority;
    const slaHours = Math.min(Math.max(Number(req.body?.slaHours) || 24, 2), 168);
    const note =
      sanitizeText(req.body?.note, 400) ||
      `Acknowledged by Warden Office. Expected resolution within ${slaHours} hours.`;
    const actorName = sanitizeText(req.body?.actorName, 80) || 'Warden Meera Iyer';

    const now = new Date().toISOString();
    const updated: Complaint = {
      ...existing,
      priority,
      status: existing.status === 'Submitted' || existing.status === 'Reopened' ? 'Acknowledged' : existing.status,
      expectedResolutionBy: hoursFromNow(slaHours),
      updatedAt: now,
      timeline: [
        ...existing.timeline,
        createTimelineEntry('Acknowledged', actorName, 'warden', note),
      ],
    };

    complaints[idx] = updated;
    saveComplaints(complaints);
    broadcastEvent('complaint:updated', updated);
    res.json(updated);
  });

  app.patch('/api/complaints/:id/assign', (req, res) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const technicianId = sanitizeText(req.body?.technicianId, 40);
    const tech = TECHNICIAN_DIRECTORY.find((t) => t.id === technicianId);
    if (!tech) {
      res.status(400).json({ error: 'Valid technician selection is required.' });
      return;
    }

    const existing = complaints[idx];
    const slaHours = Number(req.body?.slaHours);
    const priority = (sanitizeText(req.body?.priority, 20) || existing.priority) as ComplaintPriority;
    const actorName = sanitizeText(req.body?.actorName, 80) || 'Warden Meera Iyer';
    const note =
      sanitizeText(req.body?.note, 400) ||
      `Assigned to ${tech.name} (${tech.trade}).`;

    const now = new Date().toISOString();
    const updated: Complaint = {
      ...existing,
      priority,
      status: 'Assigned',
      assignedTechnician: tech,
      expectedResolutionBy:
        Number.isFinite(slaHours) && slaHours >= 2
          ? hoursFromNow(Math.min(slaHours, 168))
          : existing.expectedResolutionBy || hoursFromNow(24),
      updatedAt: now,
      timeline: [
        ...existing.timeline,
        createTimelineEntry('Assigned', actorName, 'warden', note),
      ],
    };

    complaints[idx] = updated;
    saveComplaints(complaints);
    broadcastEvent('complaint:updated', updated);
    res.json(updated);
  });

  app.patch('/api/complaints/:id/progress', (req, res) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const existing = complaints[idx];
    const actorName =
      sanitizeText(req.body?.actorName, 80) ||
      existing.assignedTechnician?.name ||
      'Maintenance Technician';
    const note =
      sanitizeText(req.body?.note, 500) ||
      'Technician arrived at location and started repair work.';
    const photoUrl = sanitizePhoto(req.body?.photoUrl);

    const now = new Date().toISOString();
    const updated: Complaint = {
      ...existing,
      status: 'In Progress',
      updatedAt: now,
      timeline: [
        ...existing.timeline,
        createTimelineEntry('In Progress', actorName, 'technician', note, photoUrl),
      ],
    };

    complaints[idx] = updated;
    saveComplaints(complaints);
    broadcastEvent('complaint:updated', updated);
    res.json(updated);
  });

  app.patch('/api/complaints/:id/complete', (req, res) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const existing = complaints[idx];
    const actorName =
      sanitizeText(req.body?.actorName, 80) ||
      existing.assignedTechnician?.name ||
      'Maintenance Technician';
    const resolutionNotes =
      sanitizeText(req.body?.resolutionNotes, 800) ||
      'Repair completed and verified on-site.';
    const resolutionPhotoUrl = sanitizePhoto(req.body?.resolutionPhotoUrl);

    const now = new Date().toISOString();
    const updated: Complaint = {
      ...existing,
      status: 'Pending Confirmation',
      resolutionNotes,
      ...(resolutionPhotoUrl ? { resolutionPhotoUrl } : {}),
      updatedAt: now,
      timeline: [
        ...existing.timeline,
        createTimelineEntry(
          'Pending Confirmation',
          actorName,
          'technician',
          `${resolutionNotes} Awaiting student confirmation.`,
          resolutionPhotoUrl
        ),
      ],
    };

    complaints[idx] = updated;
    saveComplaints(complaints);
    broadcastEvent('complaint:updated', updated);
    res.json(updated);
  });

  app.patch('/api/complaints/:id/confirm', (req, res) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const existing = complaints[idx];
    const approved = Boolean(req.body?.approved);
    const feedback = sanitizeText(req.body?.feedback, 600);
    const rating = Math.min(Math.max(Number(req.body?.rating) || 5, 1), 5);
    const actorName = sanitizeText(req.body?.actorName, 80) || existing.studentName;
    const now = new Date().toISOString();

    if (approved) {
      const updated: Complaint = {
        ...existing,
        status: 'Resolved',
        studentRating: rating,
        studentFeedback: feedback || 'Confirmed issue resolved satisfactorily.',
        resolvedAt: now,
        updatedAt: now,
        timeline: [
          ...existing.timeline,
          createTimelineEntry(
            'Resolved',
            actorName,
            'student',
            `Student confirmed resolution (${rating}/5)${feedback ? `: ${feedback}` : '.'}`
          ),
        ],
      };

      complaints[idx] = updated;
      saveComplaints(complaints);
      broadcastEvent('complaint:updated', updated);
      res.json(updated);
      return;
    }

    const reason = feedback || 'Issue still persists after repair check; reopened by student.';
    const updated: Complaint = {
      ...existing,
      status: 'Reopened',
      studentFeedback: reason,
      updatedAt: now,
      timeline: [
        ...existing.timeline,
        createTimelineEntry('Reopened', actorName, 'student', `Reopened by student: ${reason}`),
      ],
    };

    complaints[idx] = updated;
    saveComplaints(complaints);
    broadcastEvent('complaint:updated', updated);
    res.json(updated);
  });

  app.post('/api/complaints/:id/comments', (req, res) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const note = sanitizeText(req.body?.note, 600);
    const actorName = sanitizeText(req.body?.actorName, 80) || 'Student';
    const actorRoleRaw = sanitizeText(req.body?.actorRole, 20);
    const actorRole: UserRole =
      actorRoleRaw === 'warden' || actorRoleRaw === 'technician' ? actorRoleRaw : 'student';

    if (!note) {
      res.status(400).json({ error: 'Comment message cannot be empty.' });
      return;
    }

    const existing = complaints[idx];
    const now = new Date().toISOString();
    const updated: Complaint = {
      ...existing,
      updatedAt: now,
      timeline: [
        ...existing.timeline,
        createTimelineEntry('Comment', actorName, actorRole, note),
      ],
    };

    complaints[idx] = updated;
    saveComplaints(complaints);
    broadcastEvent('complaint:updated', updated);
    res.json(updated);
  });

  app.delete('/api/complaints/:id', (req, res) => {
    const idx = complaints.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const [removed] = complaints.splice(idx, 1);
    saveComplaints(complaints);
    broadcastEvent('complaint:deleted', { id: removed.id });
    res.json({ ok: true, id: removed.id });
  });

  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start' ||
    Boolean(process.env.K_SERVICE);

  if (isProd && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.use((_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HostelLoop server listening on http://localhost:${PORT}`);
  });
}

startServer();
