import {
  Camera,
  CheckCircle2,
  Clock,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
  Star,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import React, { useState } from 'react';
import { patchComplaintAction, postComplaintComment } from '../services/complaintApi';
import {
  COMPLAINT_PRIORITIES,
  TECHNICIANS,
  type Complaint,
  type ComplaintPriority,
  type StudentProfile,
  type UserRole,
} from '../types';
import { compressImageFile, formatDateTime, formatSlaWindow } from '../utils/format';
import { ComplaintStatusLine } from './ComplaintStatusLine';
import { LifecycleStepper } from './LifecycleStepper';
import { SafeImage } from './SafeImage';

interface ComplaintDetailPanelProps {
  complaint: Complaint;
  activeRole: UserRole;
  studentProfile: StudentProfile;
  activeTechnicianId: string;
  onUpdated: (updated: Complaint) => void;
  onClose?: () => void;
}

export function ComplaintDetailPanel({
  complaint,
  activeRole,
  studentProfile,
  activeTechnicianId,
  onUpdated,
  onClose,
}: ComplaintDetailPanelProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Warden controls
  const [wardenPriority, setWardenPriority] = useState<ComplaintPriority>(complaint.priority);
  const [slaHours, setSlaHours] = useState<number>(24);
  const [selectedTechId, setSelectedTechId] = useState<string>(
    complaint.assignedTechnician?.id || TECHNICIANS[0].id
  );
  const [wardenNote, setWardenNote] = useState('');

  // Technician controls
  const [techNote, setTechNote] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolutionPhotoUrl, setResolutionPhotoUrl] = useState<string | undefined>(undefined);
  const [uploadingProof, setUploadingProof] = useState(false);

  // Student confirmation controls
  const [rating, setRating] = useState<number>(5);
  const [confirmFeedback, setConfirmFeedback] = useState('');
  const [reopenMode, setReopenMode] = useState(false);

  // Follow-up comment
  const [commentText, setCommentText] = useState('');

  const sla = formatSlaWindow(complaint.expectedResolutionBy);

  const handleAcknowledge = async () => {
    setBusy(true);
    setError(null);
    try {
      const updated = await patchComplaintAction(complaint.id, 'acknowledge', {
        priority: wardenPriority,
        slaHours,
        note: wardenNote.trim() || undefined,
        actorName: 'Warden Meera Iyer',
      });
      onUpdated(updated);
      setWardenNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async () => {
    setBusy(true);
    setError(null);
    try {
      const updated = await patchComplaintAction(complaint.id, 'assign', {
        technicianId: selectedTechId,
        priority: wardenPriority,
        slaHours,
        note: wardenNote.trim() || undefined,
        actorName: 'Warden Meera Iyer',
      });
      onUpdated(updated);
      setWardenNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleStartProgress = async () => {
    const activeTech = TECHNICIANS.find((t) => t.id === activeTechnicianId);
    setBusy(true);
    setError(null);
    try {
      const updated = await patchComplaintAction(complaint.id, 'progress', {
        actorName: complaint.assignedTechnician?.name || activeTech?.name || 'Maintenance Technician',
        note: techNote.trim() || undefined,
      });
      onUpdated(updated);
      setTechNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setResolutionPhotoUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process completion photo.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleCompleteRepair = async () => {
    const activeTech = TECHNICIANS.find((t) => t.id === activeTechnicianId);
    setBusy(true);
    setError(null);
    try {
      const updated = await patchComplaintAction(complaint.id, 'complete', {
        actorName: complaint.assignedTechnician?.name || activeTech?.name || 'Maintenance Technician',
        resolutionNotes: resolutionNotes.trim() || undefined,
        resolutionPhotoUrl,
      });
      onUpdated(updated);
      setResolutionNotes('');
      setResolutionPhotoUrl(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleStudentDecision = async (approved: boolean) => {
    if (!approved && !confirmFeedback.trim()) {
      setError('Please describe what is still wrong before reopening.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await patchComplaintAction(complaint.id, 'confirm', {
        approved,
        rating,
        feedback: confirmFeedback.trim() || undefined,
        actorName: studentProfile.name,
      });
      onUpdated(updated);
      setConfirmFeedback('');
      setReopenMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const activeTech = TECHNICIANS.find((t) => t.id === activeTechnicianId);
    const actorName =
      activeRole === 'warden'
        ? 'Warden Meera Iyer'
        : activeRole === 'technician'
          ? activeTech?.name || 'Maintenance Technician'
          : studentProfile.name;

    setBusy(true);
    setError(null);
    try {
      const updated = await postComplaintComment(complaint.id, {
        note: commentText.trim(),
        actorName,
        actorRole: activeRole,
      });
      onUpdated(updated);
      setCommentText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span className="font-semibold text-slate-900">{complaint.id}</span>
            <span aria-hidden="true">·</span>
            <span>{complaint.hostelBlock}</span>
            <span aria-hidden="true">·</span>
            <span>Room {complaint.roomNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{complaint.category}</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 mt-1 text-balance leading-snug">
            {complaint.title}
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <ComplaintStatusLine status={complaint.status} priority={complaint.priority} />
            {sla && complaint.status !== 'Resolved' && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums ${
                  sla.overdue ? 'text-red-700 font-semibold' : 'text-slate-600'
                }`}
              >
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                {sla.label}
              </span>
            )}
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close complaint details"
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="p-6 space-y-6">
        {error && (
          <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Lifecycle Progress */}
        <section>
          <div className="flex items-center justify-between mb-1">
            <h3 className="text-xs font-semibold text-slate-500">Live Resolution Stage</h3>
            <span className="text-xs text-slate-500 tabular-nums">
              Updated {formatDateTime(complaint.updatedAt)}
            </span>
          </div>
          <LifecycleStepper status={complaint.status} />
        </section>

        {/* Description & Metadata */}
        <section className="pt-4 border-t border-slate-100 space-y-3">
          <p className="text-sm text-slate-700 leading-relaxed">{complaint.description}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            <span>
              Reported by <strong className="font-medium text-slate-800">{complaint.studentName}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Filed {formatDateTime(complaint.createdAt)}</span>
            {complaint.assignedTechnician && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                  <Wrench className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                  {complaint.assignedTechnician.name} ({complaint.assignedTechnician.trade})
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-slate-500 tabular-nums">
                  <Phone className="w-3 h-3" aria-hidden="true" />
                  {complaint.assignedTechnician.phone}
                </span>
              </>
            )}
          </div>
        </section>

        {/* Before & After Photos */}
        {(complaint.photoUrl || complaint.resolutionPhotoUrl) && (
          <section className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-500 mb-3">Visual Evidence &amp; Repair Proof</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {complaint.photoUrl && (
                <SafeImage
                  src={complaint.photoUrl}
                  alt={`Reported issue photo for ${complaint.id}`}
                  caption="Reported issue photo"
                  className="h-44"
                />
              )}
              {complaint.resolutionPhotoUrl && (
                <SafeImage
                  src={complaint.resolutionPhotoUrl}
                  alt={`Completion proof photo for ${complaint.id}`}
                  caption="Technician repair completion proof"
                  className="h-44"
                />
              )}
            </div>
          </section>
        )}

        {/* Resolution Notes / Student Rating */}
        {complaint.resolutionNotes && (
          <section className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Technician Repair Summary</h3>
            <p className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
              {complaint.resolutionNotes}
            </p>
          </section>
        )}

        {complaint.status === 'Resolved' && complaint.studentFeedback && (
          <section className="pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between mb-1.5">
              <h3 className="text-xs font-semibold text-emerald-700">Student Closure Confirmation</h3>
              {complaint.studentRating && (
                <div className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-slate-800 tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                  {complaint.studentRating}/5
                </div>
              )}
            </div>
            <p className="text-sm text-slate-700 bg-emerald-50/60 border border-emerald-200 rounded-lg px-4 py-3">
              {complaint.studentFeedback}
            </p>
          </section>
        )}

        {/* Role Action Panel: Student */}
        {activeRole === 'student' && complaint.status === 'Pending Confirmation' && (
          <section className="pt-4 border-t border-slate-200 bg-amber-50/50 -mx-6 px-6 py-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Repair Complete — Confirm to Close Complaint
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Inspect the repair or completion proof above. Confirm if fixed, or reopen if the issue persists.
              </p>
            </div>

            {!reopenMode ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-700">Service Rating:</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} out of 5`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Optional feedback on the repair..."
                  value={confirmFeedback}
                  onChange={(e) => setConfirmFeedback(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStudentDecision(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Confirm Fixed &amp; Close
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setReopenMode(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Not Fixed — Reopen
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <input
                  type="text"
                  placeholder="Explain what still needs fixing..."
                  value={confirmFeedback}
                  onChange={(e) => setConfirmFeedback(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-600"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStudentDecision(false)}
                    className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    Submit Reopen Request
                  </button>
                  <button
                    type="button"
                    onClick={() => setReopenMode(false)}
                    className="px-3 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Back
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Role Action Panel: Warden */}
        {activeRole === 'warden' && complaint.status !== 'Resolved' && (
          <section className="pt-4 border-t border-slate-200 bg-slate-50 -mx-6 px-6 py-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Warden Triage &amp; Technician Dispatch</h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Priority</label>
                <select
                  value={wardenPriority}
                  onChange={(e) => setWardenPriority(e.target.value as ComplaintPriority)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {COMPLAINT_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Resolution SLA</label>
                <select
                  value={slaHours}
                  onChange={(e) => setSlaHours(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value={6}>Within 6 hours</option>
                  <option value={12}>Within 12 hours</option>
                  <option value={24}>Within 24 hours</option>
                  <option value={48}>Within 48 hours</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Technician</label>
                <select
                  value={selectedTechId}
                  onChange={(e) => setSelectedTechId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {TECHNICIANS.map((tech) => (
                    <option key={tech.id} value={tech.id}>
                      {tech.name} — {tech.trade}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              type="text"
              placeholder="Optional warden instruction or acknowledgement note..."
              value={wardenNote}
              onChange={(e) => setWardenNote(e.target.value)}
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            />

            <div className="flex flex-wrap items-center gap-3">
              {(complaint.status === 'Submitted' || complaint.status === 'Reopened') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAcknowledge}
                  className="px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Acknowledge Ticket
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={handleAssign}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                {complaint.assignedTechnician ? 'Reassign Technician' : 'Assign Technician'}
              </button>
            </div>
          </section>
        )}

        {/* Role Action Panel: Technician */}
        {activeRole === 'technician' &&
          complaint.status !== 'Resolved' &&
          complaint.status !== 'Pending Confirmation' && (
            <section className="pt-4 border-t border-slate-200 bg-slate-50 -mx-6 px-6 py-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">Technician Field Update</h3>

              {complaint.status !== 'In Progress' && (
                <div className="space-y-2.5 pb-3 border-b border-slate-200">
                  <input
                    type="text"
                    placeholder="Field inspection note (e.g., Parts ordered, replacing regulator)..."
                    value={techNote}
                    onChange={(e) => setTechNote(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStartProgress}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                  >
                    <Wrench className="w-4 h-4" />
                    Mark In Progress
                  </button>
                </div>
              )}

              <div className="space-y-3">
                <textarea
                  rows={2}
                  placeholder="Describe repair completed (e.g., Replaced washer and sealed pipe joint)..."
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                    <Camera className="w-4 h-4 text-slate-500" />
                    <span>
                      {uploadingProof
                        ? 'Processing proof...'
                        : resolutionPhotoUrl
                          ? 'Proof Photo Attached'
                          : 'Attach Completion Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofUpload}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    disabled={busy || uploadingProof}
                    onClick={handleCompleteRepair}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark Ready for Confirmation
                  </button>
                </div>

                {resolutionPhotoUrl && (
                  <img
                    src={resolutionPhotoUrl}
                    alt="Completion proof preview"
                    className="w-48 h-32 object-cover rounded-lg border border-slate-200"
                  />
                )}
              </div>
            </section>
          )}

        {/* Audit Timeline & Live Comments */}
        <section className="pt-4 border-t border-slate-100 space-y-4">
          <h3 className="text-xs font-semibold text-slate-500">Activity Timeline</h3>

          <ol className="space-y-3.5">
            {complaint.timeline.map((entry) => (
              <li key={entry.id} className="flex items-start gap-3 text-sm">
                <div className="mt-1.5 w-2 h-2 rounded-full bg-slate-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                    <span className="font-semibold text-slate-900">{entry.actorName}</span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="capitalize text-slate-500">{entry.actorRole}</span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-medium text-teal-700">{entry.status}</span>
                    <span className="text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-slate-400 font-mono tabular-nums">
                      {formatDateTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-slate-700 mt-0.5 leading-snug">{entry.note}</p>
                </div>
              </li>
            ))}
          </ol>

          <form onSubmit={handlePostComment} className="flex items-center gap-2 pt-2">
            <div className="relative flex-1">
              <MessageSquare
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                maxLength={600}
                placeholder={`Post a live update as ${activeRole}...`}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !commentText.trim()}
              aria-label="Send comment"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40 rounded-lg cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
