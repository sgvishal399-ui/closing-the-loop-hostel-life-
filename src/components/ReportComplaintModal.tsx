import { Upload, X } from 'lucide-react';
import React, { useState } from 'react';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  HOSTEL_BLOCKS,
  type Complaint,
  type ComplaintCategory,
  type ComplaintPriority,
  type StudentProfile,
} from '../types';
import { compressImageFile } from '../utils/format';

interface ReportComplaintModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentProfile: StudentProfile;
  onCreated: (complaint: Complaint) => void;
}

export function ReportComplaintModal({
  isOpen,
  onClose,
  studentProfile,
  onCreated,
}: ReportComplaintModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Plumbing');
  const [priority, setPriority] = useState<ComplaintPriority>('Medium');
  const [hostelBlock, setHostelBlock] = useState(studentProfile.hostelBlock);
  const [roomNumber, setRoomNumber] = useState(studentProfile.roomNumber);
  const [studentName, setStudentName] = useState(studentProfile.name);
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim() || !description.trim() || !roomNumber.trim() || !studentName.trim()) {
      setError('Please complete all required fields before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
          priority,
          hostelBlock,
          roomNumber: roomNumber.trim(),
          studentName: studentName.trim(),
          studentId: studentProfile.studentId,
          photoUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit complaint.');
      }

      setTitle('');
      setDescription('');
      setPhotoUrl(undefined);
      onCreated(data as Complaint);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error submitting complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="report-modal-title" className="text-lg font-bold text-slate-900">
              Report Maintenance Issue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generates a trackable complaint ID and notifies the hostel warden immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="issue-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Issue Summary <span className="text-red-600">*</span>
            </label>
            <input
              id="issue-title"
              type="text"
              maxLength={140}
              required
              placeholder="e.g., Leaking sink pipe under bathroom basin"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="issue-category" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="issue-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {COMPLAINT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="issue-priority" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Urgency Level
              </label>
              <select
                id="issue-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {COMPLAINT_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="issue-block" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hostel Block <span className="text-red-600">*</span>
              </label>
              <select
                id="issue-block"
                value={hostelBlock}
                onChange={(e) => setHostelBlock(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {HOSTEL_BLOCKS.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="issue-room" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Room / Location <span className="text-red-600">*</span>
              </label>
              <input
                id="issue-room"
                type="text"
                maxLength={40}
                required
                placeholder="e.g., B-204"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label htmlFor="issue-student" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Reported By <span className="text-red-600">*</span>
              </label>
              <input
                id="issue-student"
                type="text"
                maxLength={80}
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="issue-description" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Detailed Description <span className="text-red-600">*</span>
            </label>
            <textarea
              id="issue-description"
              rows={3}
              maxLength={1500}
              required
              placeholder="Describe what is malfunctioning, when it started, and any safety hazards..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 resize-y"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Photo Evidence (Optional, speeds up technician prep)
            </span>
            {photoUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={photoUrl}
                  alt="Issue preview"
                  className="w-full max-h-48 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl(undefined)}
                  className="absolute top-2 right-2 px-2.5 py-1 text-xs font-medium bg-slate-900/80 text-white rounded-md hover:bg-slate-900 cursor-pointer"
                >
                  Remove Photo
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2.5 px-4 py-4 border border-dashed border-slate-300 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer">
                <Upload className="w-4 h-4 text-slate-500" />
                <span className="text-sm text-slate-600">
                  {uploadingPhoto ? 'Processing photo...' : 'Upload a photo of the problem (JPG/PNG)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingPhoto}
              className="px-5 py-2 text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
