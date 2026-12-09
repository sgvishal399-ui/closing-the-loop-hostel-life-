import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  Plus,
  Radio,
  Search,
  Wrench,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ComplaintDetailPanel } from './components/ComplaintDetailPanel';
import { ComplaintStatusLine } from './components/ComplaintStatusLine';
import { Header, type NavSection } from './components/Header';
import { ReportComplaintModal } from './components/ReportComplaintModal';
import { fetchComplaints } from './services/complaintApi';
import {
  COMPLAINT_CATEGORIES,
  HOSTEL_BLOCKS,
  TECHNICIANS,
  type Complaint,
  type StudentProfile,
  type UserRole,
} from './types';
import { formatRelativeTime, formatSlaWindow } from './utils/format';

type QueueFilter = 'all' | 'active' | 'pending_confirm' | 'resolved';

const PROFILE_STORAGE_KEY = 'hostelloop_student_profile_v1';

const DEFAULT_PROFILE: StudentProfile = {
  name: 'Aarav Sharma',
  studentId: 'STU-24108',
  hostelBlock: 'Block B',
  roomNumber: 'B-204',
};

function loadSavedProfile(): StudentProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.name === 'string' && typeof parsed.roomNumber === 'string') {
        return {
          name: parsed.name || DEFAULT_PROFILE.name,
          studentId: parsed.studentId || DEFAULT_PROFILE.studentId,
          hostelBlock: parsed.hostelBlock || DEFAULT_PROFILE.hostelBlock,
          roomNumber: parsed.roomNumber || DEFAULT_PROFILE.roomNumber,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_PROFILE;
}

function sortByRecent(items: Complaint[]): Complaint[] {
  return [...items].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export default function App() {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncState, setSyncState] = useState<'connected' | 'reconnecting'>('reconnecting');

  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [activeRole, setActiveRole] = useState<UserRole>('student');
  const [activeTechnicianId, setActiveTechnicianId] = useState<string>(TECHNICIANS[0].id);

  const [studentProfile, setStudentProfile] = useState<StudentProfile>(loadSavedProfile);
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftProfile, setDraftProfile] = useState<StudentProfile>(studentProfile);

  const [queueFilter, setQueueFilter] = useState<QueueFilter>('all');
  const [blockFilter, setBlockFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(studentProfile));
    } catch {
      // Ignore storage write errors
    }
  }, [studentProfile]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = setTimeout(() => setLiveToast(null), 4000);
    return () => clearTimeout(timer);
  }, [liveToast]);

  useEffect(() => {
    let cancelled = false;
    let source: EventSource | null = null;
    let channel: BroadcastChannel | null = null;

    fetchComplaints().then(({ items, mode }) => {
      if (cancelled) return;
      const sorted = sortByRecent(items);
      setComplaints(sorted);
      setSelectedId((prev) => prev || sorted[0]?.id || null);
      setLoading(false);

      if (mode === 'local') {
        setSyncState('connected');
        if (typeof BroadcastChannel !== 'undefined') {
          channel = new BroadcastChannel('hostelloop_complaints_sync');
          channel.onmessage = (ev) => {
            if (cancelled) return;
            const msg = ev.data as { type: string; complaint?: Complaint };
            if (!msg?.complaint) return;
            const item = msg.complaint;
            setComplaints((prev) => {
              const exists = prev.some((c) => c.id === item.id);
              const next = exists
                ? prev.map((c) => (c.id === item.id ? item : c))
                : [item, ...prev];
              return sortByRecent(next);
            });
          };
        }
        return;
      }

      source = new EventSource('/api/events');

      source.onopen = () => {
        if (!cancelled) setSyncState('connected');
      };

      source.onerror = () => {
        if (!cancelled) setSyncState('reconnecting');
      };

      source.addEventListener('init', (event) => {
        if (cancelled) return;
        try {
          const list = JSON.parse((event as MessageEvent).data) as Complaint[];
          const sortedList = sortByRecent(list);
          setComplaints(sortedList);
          setSelectedId((prev) => prev || sortedList[0]?.id || null);
          setSyncState('connected');
          setLoading(false);
        } catch {
          // Ignore parse error
        }
      });

      source.addEventListener('complaint:created', (event) => {
        if (cancelled) return;
        try {
          const created = JSON.parse((event as MessageEvent).data) as Complaint;
          setComplaints((prev) => {
            if (prev.some((c) => c.id === created.id)) return prev;
            return sortByRecent([created, ...prev]);
          });
          setLiveToast(`New complaint logged: ${created.id} (${created.roomNumber})`);
        } catch {
          // Ignore parse error
        }
      });

      source.addEventListener('complaint:updated', (event) => {
        if (cancelled) return;
        try {
          const updated = JSON.parse((event as MessageEvent).data) as Complaint;
          setComplaints((prev) => {
            const exists = prev.some((c) => c.id === updated.id);
            const next = exists
              ? prev.map((c) => (c.id === updated.id ? updated : c))
              : [updated, ...prev];
            return sortByRecent(next);
          });
          setLiveToast(`${updated.id} updated · ${updated.status}`);
        } catch {
          // Ignore parse error
        }
      });

      source.addEventListener('complaint:deleted', (event) => {
        if (cancelled) return;
        try {
          const payload = JSON.parse((event as MessageEvent).data) as { id: string };
          setComplaints((prev) => prev.filter((c) => c.id !== payload.id));
        } catch {
          // Ignore parse error
        }
      });
    });

    return () => {
      cancelled = true;
      source?.close();
      channel?.close();
    };
  }, []);

  const handleNavChange = (nav: NavSection) => {
    setActiveNav(nav);
    if (nav === 'pending-verify') {
      setQueueFilter('pending_confirm');
    } else if (nav === 'overview' || nav === 'live-board' || nav === 'my-room') {
      setQueueFilter('all');
    }
  };

  const upsertComplaintLocally = (item: Complaint) => {
    setComplaints((prev) => {
      const exists = prev.some((c) => c.id === item.id);
      const next = exists ? prev.map((c) => (c.id === item.id ? item : c)) : [item, ...prev];
      return sortByRecent(next);
    });
    setSelectedId(item.id);
  };

  const metrics = useMemo(() => {
    const openCount = complaints.filter((c) => c.status !== 'Resolved').length;
    const pendingConfirmCount = complaints.filter((c) => c.status === 'Pending Confirmation').length;
    const inRepairCount = complaints.filter(
      (c) => c.status === 'Assigned' || c.status === 'In Progress'
    ).length;
    const resolvedItems = complaints.filter((c) => c.status === 'Resolved');
    const resolvedDurations = resolvedItems
      .filter((c) => c.resolvedAt)
      .map((c) => (new Date(c.resolvedAt!).getTime() - new Date(c.createdAt).getTime()) / 3600000);
    const avgHours =
      resolvedDurations.length > 0
        ? Math.round(resolvedDurations.reduce((sum, h) => sum + h, 0) / resolvedDurations.length)
        : null;

    return {
      total: complaints.length,
      openCount,
      pendingConfirmCount,
      inRepairCount,
      resolvedCount: resolvedItems.length,
      avgHours,
    };
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const roomNeedle = studentProfile.roomNumber.trim().toLowerCase();

    return complaints.filter((item) => {
      if (activeNav === 'my-room') {
        const matchesRoom =
          item.roomNumber.toLowerCase().includes(roomNeedle) ||
          item.studentName.toLowerCase() === studentProfile.name.toLowerCase();
        if (!matchesRoom) return false;
      }

      if (queueFilter === 'active' && item.status === 'Resolved') return false;
      if (queueFilter === 'pending_confirm' && item.status !== 'Pending Confirmation') return false;
      if (queueFilter === 'resolved' && item.status !== 'Resolved') return false;

      if (blockFilter !== 'ALL' && item.hostelBlock !== blockFilter) return false;
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;

      if (q) {
        const haystack = `${item.id} ${item.title} ${item.roomNumber} ${item.hostelBlock} ${item.studentName} ${item.category}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    complaints,
    activeNav,
    activeRole,
    activeTechnicianId,
    queueFilter,
    blockFilter,
    categoryFilter,
    searchQuery,
    studentProfile,
  ]);

  const selectedComplaint = useMemo(() => {
    if (filteredComplaints.length === 0) return null;
    return (
      filteredComplaints.find((c) => c.id === selectedId) ||
      complaints.find((c) => c.id === selectedId) ||
      filteredComplaints[0]
    );
  }, [filteredComplaints, complaints, selectedId]);

  const pageHeading =
    activeNav === 'my-room'
      ? `My Room (${studentProfile.roomNumber})`
      : activeNav === 'pending-verify'
        ? 'Pending Resolution Confirmation'
        : activeNav === 'live-board'
          ? 'Hostel-Wide Maintenance Board'
          : 'Maintenance Dashboard';

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftProfile.name.trim() || !draftProfile.roomNumber.trim()) return;
    setStudentProfile({
      ...draftProfile,
      name: draftProfile.name.trim(),
      roomNumber: draftProfile.roomNumber.trim(),
    });
    setEditingProfile(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        activeNav={activeNav}
        onSelectNav={handleNavChange}
        onOpenReportModal={() => setReportModalOpen(true)}
      />

      {/* Mobile Navigation Strip */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {(
          [
            { id: 'overview', label: 'Dashboard' },
            { id: 'my-room', label: 'My Room' },
            { id: 'pending-verify', label: 'Confirmations' },
            { id: 'live-board', label: 'Hostel Board' },
          ] as { id: NavSection; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => handleNavChange(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === tab.id
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col lg:flex-row gap-6">
        {/* Workspace Sidebar */}
        <aside className="w-full lg:w-64 shrink-0 space-y-5">
          {/* Role Perspective Switcher */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Workspace Role</span>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                  syncState === 'connected' ? 'text-teal-700' : 'text-amber-700'
                }`}
              >
                <Radio className="w-3 h-3" aria-hidden="true" />
                {syncState === 'connected' ? 'Live Sync' : 'Syncing'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'student', label: 'Student' },
                  { id: 'warden', label: 'Warden' },
                  { id: 'technician', label: 'Tech' },
                ] as { id: UserRole; label: string }[]
              ).map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setActiveRole(role.id)}
                  className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeRole === role.id
                      ? 'bg-white text-slate-900 shadow-sm font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {role.label}
                </button>
              ))}
            </div>

            {/* Active Role Identity */}
            {activeRole === 'student' && (
              <div className="pt-2 border-t border-slate-100">
                {editingProfile ? (
                  <form onSubmit={handleSaveProfile} className="space-y-2">
                    <input
                      type="text"
                      value={draftProfile.name}
                      onChange={(e) => setDraftProfile({ ...draftProfile, name: e.target.value })}
                      placeholder="Student Name"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={draftProfile.hostelBlock}
                        onChange={(e) =>
                          setDraftProfile({ ...draftProfile, hostelBlock: e.target.value })
                        }
                        className="px-2 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {HOSTEL_BLOCKS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={draftProfile.roomNumber}
                        onChange={(e) =>
                          setDraftProfile({ ...draftProfile, roomNumber: e.target.value })
                        }
                        placeholder="Room"
                        className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftProfile(studentProfile);
                          setEditingProfile(false);
                        }}
                        className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {studentProfile.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {studentProfile.hostelBlock} · Room {studentProfile.roomNumber}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftProfile(studentProfile);
                        setEditingProfile(true);
                      }}
                      aria-label="Edit room and student details"
                      className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeRole === 'warden' && (
              <div className="pt-2 border-t border-slate-100">
                <div className="text-sm font-semibold text-slate-900">Warden Meera Iyer</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Hostel Maintenance Office · Triage &amp; Dispatch
                </div>
              </div>
            )}

            {activeRole === 'technician' && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5">
                <label htmlFor="tech-select" className="block text-xs font-medium text-slate-600">
                  Signed-in Technician
                </label>
                <select
                  id="tech-select"
                  value={activeTechnicianId}
                  onChange={(e) => setActiveTechnicianId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                >
                  {TECHNICIANS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.trade.split(' ')[0]})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Queue Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-1">
            <div className="px-2 py-1 text-xs font-semibold text-slate-500">Issue Queues</div>
            {(
              [
                { id: 'all', label: 'All Complaints', count: metrics.total },
                { id: 'active', label: 'Open & Active', count: metrics.openCount },
                {
                  id: 'pending_confirm',
                  label: 'Awaiting Confirmation',
                  count: metrics.pendingConfirmCount,
                },
                { id: 'resolved', label: 'Resolved & Closed', count: metrics.resolvedCount },
              ] as { id: QueueFilter; label: string; count: number }[]
            ).map((q) => {
              const active = queueFilter === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQueueFilter(q.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white font-medium'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{q.label}</span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {q.count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Context Title Row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight text-balance">
                {pageHeading}
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Track every complaint from submission and technician assignment through verified closure.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReportModalOpen(true)}
              className="sm:hidden inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-orange-600 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Report New Issue
            </button>
          </div>

          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setQueueFilter('active')}
              className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Open Issues</span>
                <ClipboardList className="w-4 h-4 text-slate-400" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {metrics.openCount}
              </div>
              <div className="mt-1 text-xs text-slate-500">Active across all blocks</div>
            </button>

            <button
              type="button"
              onClick={() => setQueueFilter('pending_confirm')}
              className="text-left bg-white border border-slate-200 hover:border-amber-300 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Needs Confirmation</span>
                <CheckCircle2 className="w-4 h-4 text-amber-600" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-bold text-amber-700 font-mono tabular-nums">
                {metrics.pendingConfirmCount}
              </div>
              <div className="mt-1 text-xs text-slate-500">Repaired, awaiting sign-off</div>
            </button>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>In Repair Now</span>
                <Wrench className="w-4 h-4 text-teal-600" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-bold text-teal-700 font-mono tabular-nums">
                {metrics.inRepairCount}
              </div>
              <div className="mt-1 text-xs text-slate-500">Assigned or on-site</div>
            </div>

            <button
              type="button"
              onClick={() => setQueueFilter('resolved')}
              className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Resolved</span>
                <Clock className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {metrics.resolvedCount}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {metrics.avgHours !== null ? `Avg. turnaround ${metrics.avgHours}h` : 'Verified closures'}
              </div>
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                placeholder="Search by complaint ID, room (e.g. B-204), issue, or student..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Filter by hostel block"
                value={blockFilter}
                onChange={(e) => setBlockFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">All Blocks</option>
                {HOSTEL_BLOCKS.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">All Categories</option>
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Master-Detail Split Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Complaint List */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">
                  Complaints ({filteredComplaints.length})
                </span>
                <span className="text-xs text-slate-400">Sorted by latest update</span>
              </div>

              {loading ? (
                <div className="divide-y divide-slate-100">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="p-4 space-y-2 animate-pulse">
                      <div className="h-3 w-24 bg-slate-200 rounded" />
                      <div className="h-4 w-3/4 bg-slate-200 rounded" />
                      <div className="h-3 w-1/2 bg-slate-100 rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredComplaints.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <p className="text-sm font-medium text-slate-800">
                    No matching maintenance complaints
                  </p>
                  <p className="text-xs text-slate-500">
                    Adjust your search filters or report a new hostel issue to start tracking it live.
                  </p>
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Report New Issue
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-[760px] overflow-y-auto">
                  {filteredComplaints.map((item) => {
                    const isSelected = selectedComplaint?.id === item.id;
                    const sla = formatSlaWindow(item.expectedResolutionBy);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(item.id);
                            setMobileDetailOpen(true);
                          }}
                          className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:bg-slate-50 ${
                            isSelected ? 'bg-slate-50 ring-1 ring-inset ring-slate-300' : 'hover:bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-mono tabular-nums">
                            <span>
                              <strong className="font-semibold text-slate-800">{item.id}</strong> ·{' '}
                              {item.roomNumber} · {item.category}
                            </span>
                            <span className="shrink-0">{formatRelativeTime(item.updatedAt)}</span>
                          </div>

                          <div className="mt-1 text-sm font-semibold text-slate-900 line-clamp-1">
                            {item.title}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <ComplaintStatusLine status={item.status} priority={item.priority} />
                            {sla && item.status !== 'Resolved' && (
                              <span
                                className={`text-[11px] font-mono tabular-nums ${
                                  sla.overdue ? 'text-red-700 font-semibold' : 'text-slate-500'
                                }`}
                              >
                                {sla.label}
                              </span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Live Tracker Detail Pane (Desktop) */}
            <div className="hidden lg:block lg:col-span-7">
              {selectedComplaint ? (
                <ComplaintDetailPanel
                  key={selectedComplaint.id}
                  complaint={selectedComplaint}
                  activeRole={activeRole}
                  studentProfile={studentProfile}
                  activeTechnicianId={activeTechnicianId}
                  onUpdated={upsertComplaintLocally}
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    Select any complaint from the list to inspect its live repair timeline.
                  </p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Mobile Detail Drawer */}
      {mobileDetailOpen && selectedComplaint && (
        <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/50 overflow-y-auto p-3 sm:p-6">
          <div className="max-w-2xl mx-auto my-4">
            <ComplaintDetailPanel
              key={`mobile-${selectedComplaint.id}`}
              complaint={selectedComplaint}
              activeRole={activeRole}
              studentProfile={studentProfile}
              activeTechnicianId={activeTechnicianId}
              onUpdated={upsertComplaintLocally}
              onClose={() => setMobileDetailOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Report Modal */}
      <ReportComplaintModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        studentProfile={studentProfile}
        onCreated={(created) => {
          upsertComplaintLocally(created);
          setActiveNav('overview');
          setQueueFilter('all');
          setMobileDetailOpen(true);
        }}
      />

      {/* Non-intrusive Real-Time Toast */}
      {liveToast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg border border-slate-800"
        >
          {liveToast}
        </div>
      )}
    </div>
  );
}
