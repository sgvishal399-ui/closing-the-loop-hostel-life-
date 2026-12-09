export type ComplaintCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Carpentry & Windows'
  | 'HVAC & Fans'
  | 'Water & Sanitation'
  | 'Network & Wi-Fi'
  | 'Other';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type ComplaintStatus =
  | 'Submitted'
  | 'Acknowledged'
  | 'Assigned'
  | 'In Progress'
  | 'Pending Confirmation'
  | 'Resolved'
  | 'Reopened';

export type UserRole = 'student' | 'warden' | 'technician';

export interface TechnicianProfile {
  id: string;
  name: string;
  trade: string;
  phone: string;
}

export interface TimelineEntry {
  id: string;
  status: ComplaintStatus | 'Comment';
  actorName: string;
  actorRole: UserRole;
  note: string;
  timestamp: string;
  photoUrl?: string;
}

export interface Complaint {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  hostelBlock: string;
  roomNumber: string;
  studentName: string;
  studentId: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  photoUrl?: string;
  resolutionPhotoUrl?: string;
  resolutionNotes?: string;
  assignedTechnician?: TechnicianProfile;
  expectedResolutionBy?: string;
  studentRating?: number;
  studentFeedback?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  timeline: TimelineEntry[];
}

export interface StudentProfile {
  name: string;
  studentId: string;
  hostelBlock: string;
  roomNumber: string;
}

export const HOSTEL_BLOCKS = ['Block A', 'Block B', 'Block C', 'Girls Wing'] as const;

export const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  'Plumbing',
  'Electrical',
  'Carpentry & Windows',
  'HVAC & Fans',
  'Water & Sanitation',
  'Network & Wi-Fi',
  'Other',
];

export const COMPLAINT_PRIORITIES: ComplaintPriority[] = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

export const TECHNICIANS: TechnicianProfile[] = [
  { id: 'tech-1', name: 'Rajesh Kumar', trade: 'Plumbing & Waterworks', phone: 'Ext. 4102' },
  { id: 'tech-2', name: 'Vikram Singh', trade: 'Electrical & Lighting', phone: 'Ext. 4105' },
  { id: 'tech-3', name: 'Manoj Patel', trade: 'Carpentry, Doors & Windows', phone: 'Ext. 4108' },
  { id: 'tech-4', name: 'Suresh Verma', trade: 'HVAC, Fans & Geysers', phone: 'Ext. 4112' },
  { id: 'tech-5', name: 'Ankit Nair', trade: 'Campus Network & Wi-Fi', phone: 'Ext. 4119' },
];
