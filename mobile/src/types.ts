export type JobStatus = 'confirmed' | 'on_the_way' | 'in_progress' | 'completed' | 'cancelled';
export type Phase = 'before' | 'after';
export type Kind = 'photo' | 'video';

export interface Job {
  ref: string;
  status: JobStatus;
  serviceTitle: string;
  frequency: string;
  rooms: Record<string, number>;
  addons: { id: string; name: string; qty?: number }[];
  date: string;
  startMin: number;
  durationMin: number;
  street: string;
  city: string;
  postcode: string;
  accessMethod: string;
  accessNotes: string;
  hasPets: boolean;
  notes: string;
  customer?: { id: number; name: string; phone: string };
  evidence: { before: number; after: number };
}

export interface Me {
  id: number;
  name: string;
  email: string;
  phone: string;
}

export interface MediaItem {
  id: number;
  phase: Phase;
  kind: Kind;
  capturedAt: string;
  uploadedAt: string;
}
