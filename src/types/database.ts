export type PropertyType = "apartment" | "house" | "multi_family" | "commercial";
export type UnitStatus = "vacant" | "occupied" | "renovating";
export type DocumentCategory = "contract" | "invoice" | "correspondence" | "insurance" | "tax" | "other";
export type RentIncreaseStatus = "planned" | "sent" | "accepted" | "rejected" | "historical";
export type EventType = "maintenance" | "contract_expiry" | "rent_increase" | "inspection" | "custom";
export type ExpenseCategory = "repair" | "insurance" | "tax" | "management" | "maintenance" | "utilities" | "energy" | "financing" | "other";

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
        Relationships: [];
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
          tight_housing_market: boolean;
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
          tight_housing_market?: boolean;
        };
        Update: {
          name?: string;
          street?: string;
          zip_code?: string;
          city?: string;
          type?: PropertyType;
          notes?: string | null;
          tight_housing_market?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "properties_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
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
          utilities_advance: number | null;
          deposit: number | null;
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
          utilities_advance?: number | null;
          deposit?: number | null;
          status?: UnitStatus;
        };
        Update: {
          name?: string;
          floor?: number | null;
          area_sqm?: number | null;
          rooms?: number | null;
          current_rent?: number | null;
          utilities_advance?: number | null;
          deposit?: number | null;
          status?: UnitStatus;
        };
        Relationships: [
          {
            foreignKeyName: "units_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          }
        ];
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
        Relationships: [
          {
            foreignKeyName: "tenants_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tenants_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          }
        ];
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
          source: string;
          extraction_metadata: Record<string, unknown> | null;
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
          source?: string;
          extraction_metadata?: Record<string, unknown> | null;
        };
        Update: {
          category?: DocumentCategory;
          title?: string;
          file_path?: string;
          file_size?: number;
          mime_type?: string;
          source?: string;
          extraction_metadata?: Record<string, unknown> | null;
        };
        Relationships: [
          {
            foreignKeyName: "documents_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "documents_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "documents_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "documents_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          }
        ];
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
        Relationships: [
          {
            foreignKeyName: "rent_increases_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "rent_increases_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "rent_increases_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          }
        ];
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
        Relationships: [
          {
            foreignKeyName: "events_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_unit_id_fkey";
            columns: ["unit_id"];
            isOneToOne: false;
            referencedRelation: "units";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "events_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          }
        ];
      };
      expenses: {
        Row: {
          id: string;
          owner_id: string;
          property_id: string | null;
          category: ExpenseCategory;
          title: string;
          amount: number;
          expense_date: string;
          notes: string | null;
          is_recoverable: boolean;
          receipt_path: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          property_id?: string | null;
          category: ExpenseCategory;
          title: string;
          amount: number;
          expense_date: string;
          notes?: string | null;
          is_recoverable?: boolean;
          receipt_path?: string | null;
        };
        Update: {
          category?: ExpenseCategory;
          title?: string;
          amount?: number;
          expense_date?: string;
          notes?: string | null;
          is_recoverable?: boolean;
          receipt_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      property_type: PropertyType;
      unit_status: UnitStatus;
      document_category: DocumentCategory;
      rent_increase_status: RentIncreaseStatus;
      event_type: EventType;
      expense_category: ExpenseCategory;
    };
    CompositeTypes: Record<string, never>;
  };
}
