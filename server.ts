import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  TechnicianProfile,
  TimelineEntry,
  UserRole,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.resolve(__dirname, '.data');
const DATA_FILE = path.join(DATA_DIR, 'hostel-complaints.json');

const TECHNICIAN_DIRECTORY: TechnicianProfile[] = [
  { id: 'tech-1', name: 'Rajesh Kumar', trade: 'Plumbing & Waterworks', phone: 'Ext. 4102' },
  { id: 'tech-2', name: 'Vikram Singh', trade: 'Electrical & Lighting', phone: 'Ext. 4105' },
  { id: 'tech-3', name: 'Manoj Patel', trade: 'Carpentry, Doors & Windows', phone: 'Ext. 4108' },
  { id: 'tech-4', name: 'Suresh Verma', trade: 'HVAC, Fans & Geysers', phone: 'Ext. 4112' },
  { id: 'tech-5', name: 'Ankit Nair', trade: 'Campus Network & Wi-Fi', phone: 'Ext. 4119' },
];

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

function createSeedComplaints(): Complaint[] {
  return [
    {
      id: 'CMP-2046',
      title: 'Broken sliding window latch in Room B-204',
      description:
        'The aluminum window locking latch snapped loose during last night’s wind, leaving the outer window unable to lock securely.',
      category: 'Carpentry & Windows',
      hostelBlock: 'Block B',
      roomNumber: 'B-204',
      studentName: 'Aarav Sharma',
      studentId: 'STU-24108',
      priority: 'High',
      status: 'Pending Confirmation',
      resolutionPhotoUrl: '/src/assets/images/hostel_window_repaired_1796801834158.jpg',
      resolutionNotes:
        'Replaced bent aluminum latch assembly with heavy-duty steel sliding lock and lubricated the track.',
      assignedTechnician: TECHNICIAN_DIRECTORY[2],
      expectedResolutionBy: hoursFromNow(2),
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(0.4),
      timeline: [
        {
          id: 'tl-2046-1',
          status: 'Submitted',
          actorName: 'Aarav Sharma',
          actorRole: 'student',
          note: 'Reported broken window latch in B-204; window cannot lock.',
          timestamp: hoursAgo(18),
        },
        {
          id: 'tl-2046-2',
          status: 'Acknowledged',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Verified security concern. Marked High priority with 24h resolution target.',
          timestamp: hoursAgo(16.5),
        },
        {
          id: 'tl-2046-3',
          status: 'Assigned',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Assigned job card to Manoj Patel (Carpentry, Doors & Windows).',
          timestamp: hoursAgo(16.2),
        },
        {
          id: 'tl-2046-4',
          status: 'In Progress',
          actorName: 'Manoj Patel',
          actorRole: 'technician',
          note: 'Inspected frame; installing new steel latch assembly.',
          timestamp: hoursAgo(2.5),
        },
        {
          id: 'tl-2046-5',
          status: 'Pending Confirmation',
          actorName: 'Manoj Patel',
          actorRole: 'technician',
          note: 'Repair completed and tested. Uploaded completion photo for student verification.',
          timestamp: hoursAgo(0.4),
          photoUrl: '/src/assets/images/hostel_window_repaired_1796801834158.jpg',
        },
      ],
    },
    {
      id: 'CMP-2045',
      title: 'Ceiling fan wobbling & speed regulator sparking',
      description:
        'Ceiling fan in Room B-204 makes a loud rhythmic knock at speed 3+ and the wall regulator emitted a small spark this morning.',
      category: 'HVAC & Fans',
      hostelBlock: 'Block B',
      roomNumber: 'B-204',
      studentName: 'Aarav Sharma',
      studentId: 'STU-24108',
      priority: 'Urgent',
      status: 'In Progress',
      photoUrl: '/src/assets/images/hostel_ceiling_fan_1796801834116.jpg',
      assignedTechnician: TECHNICIAN_DIRECTORY[3],
      expectedResolutionBy: hoursFromNow(3),
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(0.8),
      timeline: [
        {
          id: 'tl-2045-1',
          status: 'Submitted',
          actorName: 'Aarav Sharma',
          actorRole: 'student',
          note: 'Switched off fan breaker for safety and attached switchboard photo.',
          timestamp: hoursAgo(6),
          photoUrl: '/src/assets/images/hostel_ceiling_fan_1796801834116.jpg',
        },
        {
          id: 'tl-2045-2',
          status: 'Acknowledged',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Escalated to Urgent electrical/HVAC safety queue.',
          timestamp: hoursAgo(5.4),
        },
        {
          id: 'tl-2045-3',
          status: 'Assigned',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Dispatched Suresh Verma with replacement step regulator and capacitor.',
          timestamp: hoursAgo(5.1),
        },
        {
          id: 'tl-2045-4',
          status: 'In Progress',
          actorName: 'Suresh Verma',
          actorRole: 'technician',
          note: 'On-site in B-204: replacing burnt wall regulator module and balancing fan mount.',
          timestamp: hoursAgo(0.8),
        },
      ],
    },
    {
      id: 'CMP-2044',
      title: 'Continuous water drip from 2nd floor washroom sink tap',
      description:
        'Washbasin tap #2 in Block B second floor common washroom drips constantly even when shut tight, wasting water and pooling on the counter.',
      category: 'Plumbing',
      hostelBlock: 'Block B',
      roomNumber: 'B-211 (Washroom #2)',
      studentName: 'Rohan Mehta',
      studentId: 'STU-24219',
      priority: 'Medium',
      status: 'Assigned',
      photoUrl: '/src/assets/images/hostel_leaking_tap_1796801833491.jpg',
      assignedTechnician: TECHNICIAN_DIRECTORY[0],
      expectedResolutionBy: hoursFromNow(6),
      createdAt: hoursAgo(9),
      updatedAt: hoursAgo(4),
      timeline: [
        {
          id: 'tl-2044-1',
          status: 'Submitted',
          actorName: 'Rohan Mehta',
          actorRole: 'student',
          note: 'Logged dripping basin faucet with photo.',
          timestamp: hoursAgo(9),
          photoUrl: '/src/assets/images/hostel_leaking_tap_1796801833491.jpg',
        },
        {
          id: 'tl-2044-2',
          status: 'Acknowledged',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Confirmed plumbing ticket; scheduled for afternoon maintenance round.',
          timestamp: hoursAgo(7),
        },
        {
          id: 'tl-2044-3',
          status: 'Assigned',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Assigned to Rajesh Kumar (Plumbing & Waterworks).',
          timestamp: hoursAgo(4),
        },
      ],
    },
    {
      id: 'CMP-2043',
      title: 'Corridor LED batten flickering outside Room A-108',
      description:
        'The hallway fixture right outside A-108 flickers continuously after 7 PM, making the stairwell landing dim.',
      category: 'Electrical',
      hostelBlock: 'Block A',
      roomNumber: 'A-108 Corridor',
      studentName: 'Karan Verma',
      studentId: 'STU-23981',
      priority: 'Low',
      status: 'Submitted',
      createdAt: hoursAgo(1.5),
      updatedAt: hoursAgo(1.5),
      timeline: [
        {
          id: 'tl-2043-1',
          status: 'Submitted',
          actorName: 'Karan Verma',
          actorRole: 'student',
          note: 'Submitted lighting complaint for 1st floor Block A corridor.',
          timestamp: hoursAgo(1.5),
        },
      ],
    },
    {
      id: 'CMP-2042',
      title: 'Weak Wi-Fi signal & packet drops in Block C 3rd floor',
      description:
        'Access point C3-AP2 disconnects every 15 minutes for rooms C-301 through C-308 during evening study hours.',
      category: 'Network & Wi-Fi',
      hostelBlock: 'Block C',
      roomNumber: 'C-304',
      studentName: 'Priya Nair',
      studentId: 'STU-24055',
      priority: 'High',
      status: 'Acknowledged',
      expectedResolutionBy: hoursFromNow(12),
      createdAt: hoursAgo(11),
      updatedAt: hoursAgo(8),
      timeline: [
        {
          id: 'tl-2042-1',
          status: 'Submitted',
          actorName: 'Priya Nair',
          actorRole: 'student',
          note: 'Reported frequent AP drops affecting online quiz submissions.',
          timestamp: hoursAgo(11),
        },
        {
          id: 'tl-2042-2',
          status: 'Acknowledged',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Acknowledged ticket; preparing network diagnostics dispatch.',
          timestamp: hoursAgo(8),
        },
      ],
    },
    {
      id: 'CMP-2041',
      title: 'Bathroom exhaust fan jammed in Room A-202',
      description:
        'Exhaust fan motor hums without spinning, causing steam buildup after showers.',
      category: 'HVAC & Fans',
      hostelBlock: 'Block A',
      roomNumber: 'A-202',
      studentName: 'Siddharth Rao',
      studentId: 'STU-24301',
      priority: 'Medium',
      status: 'Resolved',
      resolutionNotes: 'Cleared lint obstruction, oiled bearing shaft, and tested airflow for 10 mins.',
      assignedTechnician: TECHNICIAN_DIRECTORY[3],
      expectedResolutionBy: hoursAgo(20),
      studentRating: 5,
      studentFeedback: 'Fixed the same afternoon and runs silently now. Thank you!',
      createdAt: hoursAgo(44),
      updatedAt: hoursAgo(22),
      resolvedAt: hoursAgo(22),
      timeline: [
        {
          id: 'tl-2041-1',
          status: 'Submitted',
          actorName: 'Siddharth Rao',
          actorRole: 'student',
          note: 'Exhaust fan blades stuck.',
          timestamp: hoursAgo(44),
        },
        {
          id: 'tl-2041-2',
          status: 'Acknowledged',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Logged with 24h SLA window.',
          timestamp: hoursAgo(42),
        },
        {
          id: 'tl-2041-3',
          status: 'Assigned',
          actorName: 'Warden Meera Iyer',
          actorRole: 'warden',
          note: 'Assigned to Suresh Verma.',
          timestamp: hoursAgo(41),
        },
        {
          id: 'tl-2041-4',
          status: 'In Progress',
          actorName: 'Suresh Verma',
          actorRole: 'technician',
          note: 'Disassembled exhaust housing and cleaned motor shaft.',
          timestamp: hoursAgo(30),
        },
        {
          id: 'tl-2041-5',
          status: 'Pending Confirmation',
          actorName: 'Suresh Verma',
          actorRole: 'technician',
          note: 'Fan spinning smoothly at full RPM.',
          timestamp: hoursAgo(28),
        },
        {
          id: 'tl-2041-6',
          status: 'Resolved',
          actorName: 'Siddharth Rao',
          actorRole: 'student',
          note: 'Confirmed fixed (5/5): Fixed the same afternoon and runs silently now.',
          timestamp: hoursAgo(22),
        },
      ],
    },
  ];
}

function loadComplaints(): Complaint[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      const seed = createSeedComplaints();
      fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch (err) {
    console.error('Failed to load complaints data, using seed:', err);
  }
  const fallback = createSeedComplaints();
  fs.writeFileSync(DATA_FILE, JSON.stringify(fallback, null, 2), 'utf8');
  return fallback;
}

function saveComplaints(list: Complaint[]): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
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

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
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
