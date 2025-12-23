export interface User {
  id: number;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  phone_number?: string;
  role: 'leader' | 'member';
  created_at: Date;
  updated_at: Date;
}

export interface TeamRelationship {
  id: number;
  leader_id: number;
  member_id: number;
  invited_at: Date;
}

export interface Invitation {
  id: number;
  leader_id: number;
  contact_name: string;
  contact_phone: string;
  status: 'pending' | 'accepted' | 'declined';
  invitation_code: string;
  created_at: Date;
  updated_at: Date;
}

export interface Task {
  id: number;
  title: string;
  description?: string;
  assigned_by: number;
  assigned_to: number;
  status: 'pending' | 'in_progress' | 'completed';
  due_date?: Date;
  completed_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface AuthRequest extends Express.Request {
  user?: {
    id: number;
    email: string;
    role: string;
  };
}

