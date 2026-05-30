export interface Classifier {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

export interface Zoo {
  id: number;
  name: string;
  phone_num?: string;
  contact_info?: Record<string, any> | null;
  description?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  city: Classifier;
  street?: Classifier;
  house?: Classifier;
  icon_filepath?: string | null;
  icon_url?: string | null;
  created_at?: string;
}


export interface Animal {
  id: number;
  kind: any;
  name: string;
  description: Record<string, any> | null;
  description_short: string | null;
  zoo_id: number;
  zoo?: Zoo;
  icon_filepath: string | null;

  created_at: string;
}
