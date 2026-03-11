export type PropertyType = "apartment" | "house" | "multi_family" | "commercial";
export type UnitStatus = "vacant" | "occupied" | "renovating";
export type DocumentCategory = "contract" | "invoice" | "correspondence" | "insurance" | "tax" | "other";
export type RentIncreaseStatus = "planned" | "sent" | "accepted" | "rejected";
export type EventType = "maintenance" | "contract_expiry" | "rent_increase" | "inspection" | "custom";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          first_name: string;
          last_name: string;
          phone: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          first_name: string;
          last_name: string;
          phone?: string | null;
        };
        Update: {
          first_name?: string;
          last_name?: string;
          phone?: string | null;
        };
      };
      properties: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          street: string;
          zip_code: string;
          city: string;
          type: PropertyType;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          street: string;
          zip_code: string;
          city: string;
          type: PropertyType;
          notes?: string | null;
        };
        Update: {
          name?: string;
          street?: string;
          zip_code?: string;
          city?: string;
          type?: PropertyType;
          notes?: string | null;
        };
      };
      units: {
        Row: {
          id: string;
          property_id: string;
          name: string;
          floor: number | null;
          area_sqm: number | null;
          rooms: number | null;
          current_rent: number | null;
          status: UnitStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          property_id: string;
          name: string;
          floor?: number | null;
          area_sqm?: number | null;
          rooms?: number | null;
          current_rent?: number | null;
          status?: UnitStatus;
        };
        Update: {
          name?: string;
          floor?: number | null;
          area_sqm?: number | null;
          rooms?: number | null;
          current_rent?: number | null;
          status?: UnitStatus;
        };
      };
      tenants: {
        Row: {
          id: string;
          owner_id: string;
          unit_id: string;
          first_name: string;
          last_name: string;
          email: string | null;
          phone: string | null;
          move_in_date: string;
          move_out_date: string | null;
          contract_start: string;
          contract_end: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          unit_id: string;
          first_name: string;
          last_name: string;
          email?: string | null;
          phone?: string | null;
          move_in_date: string;
          move_out_date?: string | null;
          contract_start: string;
          contract_end?: string | null;
        };
        Update: {
          first_name?: string;
          last_name?: string;
          email?: string | null;
          phone?: string | null;
          move_in_date?: string;
          move_out_date?: string | null;
          contract_start?: string;
          contract_end?: string | null;
        };
      };
      documents: {
        Row: {
          id: string;
          owner_id: string;
          property_id: string | null;
          unit_id: string | null;
          tenant_id: string | null;
          category: DocumentCategory;
          title: string;
          file_path: string;
          file_size: number;
          mime_type: string;
          uploaded_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          property_id?: string | null;
          unit_id?: string | null;
          tenant_id?: string | null;
          category: DocumentCategory;
          title: string;
          file_path: string;
          file_size: number;
          mime_type: string;
        };
        Update: {
          category?: DocumentCategory;
          title?: string;
          file_path?: string;
          file_size?: number;
          mime_type?: string;
        };
      };
      rent_increases: {
        Row: {
          id: string;
          owner_id: string;
          unit_id: string;
          tenant_id: string;
          old_rent: number;
          new_rent: number;
          increase_date: string;
          legal_basis: string | null;
          status: RentIncreaseStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          unit_id: string;
          tenant_id: string;
          old_rent: number;
          new_rent: number;
          increase_date: string;
          legal_basis?: string | null;
          status?: RentIncreaseStatus;
        };
        Update: {
          old_rent?: number;
          new_rent?: number;
          increase_date?: string;
          legal_basis?: string | null;
          status?: RentIncreaseStatus;
        };
      };
      events: {
        Row: {
          id: string;
          owner_id: string;
          property_id: string | null;
          unit_id: string | null;
          tenant_id: string | null;
          title: string;
          description: string | null;
          event_date: string;
          event_type: EventType;
          reminder_days: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          property_id?: string | null;
          unit_id?: string | null;
          tenant_id?: string | null;
          title: string;
          description?: string | null;
          event_date: string;
          event_type: EventType;
          reminder_days?: number;
        };
        Update: {
          title?: string;
          description?: string | null;
          event_date?: string;
          event_type?: EventType;
          reminder_days?: number;
        };
      };
    };
  };
}
