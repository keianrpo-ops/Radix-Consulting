export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          ip_address: string | null
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      countries: {
        Row: {
          code: string
          created_at: string
          currency_code: string
          currency_symbol: string
          id: string
          is_active: boolean | null
          name: string
          tax_rate: number | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          currency_code: string
          currency_symbol: string
          id?: string
          is_active?: boolean | null
          name: string
          tax_rate?: number | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          currency_code?: string
          currency_symbol?: string
          id?: string
          is_active?: boolean | null
          name?: string
          tax_rate?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      exchange_rates: {
        Row: {
          created_at: string
          effective_date: string
          from_currency: string
          id: string
          rate: number
          to_currency: string
        }
        Insert: {
          created_at?: string
          effective_date?: string
          from_currency: string
          id?: string
          rate: number
          to_currency?: string
        }
        Update: {
          created_at?: string
          effective_date?: string
          from_currency?: string
          id?: string
          rate?: number
          to_currency?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          amount_cop: number | null
          category: Database["public"]["Enums"]["expense_category"]
          country_id: string
          created_at: string
          created_by: string | null
          description: string | null
          exchange_rate: number | null
          expense_date: string
          id: string
          receipt_url: string | null
          store_id: string | null
          updated_at: string
          wallet_id: string | null
        }
        Insert: {
          amount: number
          amount_cop?: number | null
          category: Database["public"]["Enums"]["expense_category"]
          country_id: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          exchange_rate?: number | null
          expense_date?: string
          id?: string
          receipt_url?: string | null
          store_id?: string | null
          updated_at?: string
          wallet_id?: string | null
        }
        Update: {
          amount?: number
          amount_cop?: number | null
          category?: Database["public"]["Enums"]["expense_category"]
          country_id?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          exchange_rate?: number | null
          expense_date?: string
          id?: string
          receipt_url?: string | null
          store_id?: string | null
          updated_at?: string
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_interest_logs: {
        Row: {
          calculation_date: string
          created_at: string
          id: string
          interest_amount: number
          loan_id: string
          was_capitalized: boolean | null
        }
        Insert: {
          calculation_date: string
          created_at?: string
          id?: string
          interest_amount: number
          loan_id: string
          was_capitalized?: boolean | null
        }
        Update: {
          calculation_date?: string
          created_at?: string
          id?: string
          interest_amount?: number
          loan_id?: string
          was_capitalized?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "loan_interest_logs_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
        ]
      }
      loan_payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          interest_paid: number | null
          loan_id: string
          notes: string | null
          payment_date: string
          principal_paid: number | null
          wallet_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          interest_paid?: number | null
          loan_id: string
          notes?: string | null
          payment_date?: string
          principal_paid?: number | null
          wallet_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          interest_paid?: number | null
          loan_id?: string
          notes?: string | null
          payment_date?: string
          principal_paid?: number | null
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loan_payments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_payments_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          borrower_id: string | null
          borrower_name: string
          borrower_type: string
          borrower_user_id: string | null
          created_at: string
          created_by: string | null
          current_balance: number
          disbursement_date: string
          disbursement_wallet_id: string | null
          id: string
          interest_rate: number
          notes: string | null
          principal_amount: number
          status: Database["public"]["Enums"]["loan_status"]
          updated_at: string
        }
        Insert: {
          borrower_id?: string | null
          borrower_name: string
          borrower_type?: string
          borrower_user_id?: string | null
          created_at?: string
          created_by?: string | null
          current_balance: number
          disbursement_date?: string
          disbursement_wallet_id?: string | null
          id?: string
          interest_rate?: number
          notes?: string | null
          principal_amount: number
          status?: Database["public"]["Enums"]["loan_status"]
          updated_at?: string
        }
        Update: {
          borrower_id?: string | null
          borrower_name?: string
          borrower_type?: string
          borrower_user_id?: string | null
          created_at?: string
          created_by?: string | null
          current_balance?: number
          disbursement_date?: string
          disbursement_wallet_id?: string | null
          id?: string
          interest_rate?: number
          notes?: string | null
          principal_amount?: number
          status?: Database["public"]["Enums"]["loan_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_borrower_id_fkey"
            columns: ["borrower_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loans_disbursement_wallet_id_fkey"
            columns: ["disbursement_wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          carrier: string | null
          cpa_cost: number | null
          created_at: string
          currency_code: string
          customer_name: string | null
          customer_phone: string | null
          delivery_date: string | null
          exchange_rate_at_order: number | null
          external_order_id: string
          id: string
          imported_at: string | null
          order_date: string | null
          profit: number
          return_cost: number | null
          revenue: number
          shipping_cost: number | null
          status: Database["public"]["Enums"]["order_status"]
          store_id: string
          tracking_number: string | null
          updated_at: string
        }
        Insert: {
          carrier?: string | null
          cpa_cost?: number | null
          created_at?: string
          currency_code: string
          customer_name?: string | null
          customer_phone?: string | null
          delivery_date?: string | null
          exchange_rate_at_order?: number | null
          external_order_id: string
          id?: string
          imported_at?: string | null
          order_date?: string | null
          profit?: number
          return_cost?: number | null
          revenue?: number
          shipping_cost?: number | null
          status?: Database["public"]["Enums"]["order_status"]
          store_id: string
          tracking_number?: string | null
          updated_at?: string
        }
        Update: {
          carrier?: string | null
          cpa_cost?: number | null
          created_at?: string
          currency_code?: string
          customer_name?: string | null
          customer_phone?: string | null
          delivery_date?: string | null
          exchange_rate_at_order?: number | null
          external_order_id?: string
          id?: string
          imported_at?: string | null
          order_date?: string | null
          profit?: number
          return_cost?: number | null
          revenue?: number
          shipping_cost?: number | null
          status?: Database["public"]["Enums"]["order_status"]
          store_id?: string
          tracking_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          created_at: string
          email: string | null
          id: string
          is_active: boolean | null
          name: string
          phone: string | null
          profit_share: number | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          phone?: string | null
          profit_share?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          phone?: string | null
          profit_share?: number | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      payable_payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          payable_id: string
          payment_date: string
          receipt_url: string | null
          wallet_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payable_id: string
          payment_date?: string
          receipt_url?: string | null
          wallet_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          payable_id?: string
          payment_date?: string
          receipt_url?: string | null
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payable_payments_payable_id_fkey"
            columns: ["payable_id"]
            isOneToOne: false
            referencedRelation: "payables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payable_payments_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      payables: {
        Row: {
          country_id: string
          created_at: string
          created_by: string | null
          creditor_name: string
          creditor_type: string
          currency_code: string
          current_balance: number
          description: string | null
          due_date: string | null
          id: string
          original_amount: number
          receipt_url: string | null
          status: Database["public"]["Enums"]["payable_status"]
          updated_at: string
        }
        Insert: {
          country_id: string
          created_at?: string
          created_by?: string | null
          creditor_name: string
          creditor_type?: string
          currency_code: string
          current_balance: number
          description?: string | null
          due_date?: string | null
          id?: string
          original_amount: number
          receipt_url?: string | null
          status?: Database["public"]["Enums"]["payable_status"]
          updated_at?: string
        }
        Update: {
          country_id?: string
          created_at?: string
          created_by?: string | null
          creditor_name?: string
          creditor_type?: string
          currency_code?: string
          current_balance?: number
          description?: string | null
          due_date?: string | null
          id?: string
          original_amount?: number
          receipt_url?: string | null
          status?: Database["public"]["Enums"]["payable_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payables_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          ad_id: string | null
          cost: number | null
          created_at: string
          external_product_id: string | null
          id: string
          is_active: boolean | null
          name: string
          price: number | null
          sku: string | null
          store_id: string
          total_revenue: number | null
          total_sales: number | null
          updated_at: string
        }
        Insert: {
          ad_id?: string | null
          cost?: number | null
          created_at?: string
          external_product_id?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          price?: number | null
          sku?: string | null
          store_id: string
          total_revenue?: number | null
          total_sales?: number | null
          updated_at?: string
        }
        Update: {
          ad_id?: string | null
          cost?: number | null
          created_at?: string
          external_product_id?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          price?: number | null
          sku?: string | null
          store_id?: string
          total_revenue?: number | null
          total_sales?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_store_id_fkey"
            columns: ["store_id"]
            isOneToOne: false
            referencedRelation: "stores"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stores: {
        Row: {
          country_id: string
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          partner_id: string | null
          shopify_api_key: string | null
          shopify_store_url: string | null
          updated_at: string
        }
        Insert: {
          country_id: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          partner_id?: string | null
          shopify_api_key?: string | null
          shopify_store_url?: string | null
          updated_at?: string
        }
        Update: {
          country_id?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          partner_id?: string | null
          shopify_api_key?: string | null
          shopify_store_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stores_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stores_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          amount_cop: number | null
          category: string | null
          created_at: string
          created_by: string | null
          description: string | null
          exchange_rate: number | null
          id: string
          reference: string | null
          related_order_id: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          wallet_id: string
        }
        Insert: {
          amount: number
          amount_cop?: number | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          exchange_rate?: number | null
          id?: string
          reference?: string | null
          related_order_id?: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          wallet_id: string
        }
        Update: {
          amount?: number
          amount_cop?: number | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          exchange_rate?: number | null
          id?: string
          reference?: string | null
          related_order_id?: string | null
          type?: Database["public"]["Enums"]["transaction_type"]
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          account_number: string | null
          balance: number | null
          bank_name: string | null
          country_id: string
          created_at: string
          currency_code: string
          id: string
          is_active: boolean | null
          name: string
          type: Database["public"]["Enums"]["wallet_type"]
          updated_at: string
        }
        Insert: {
          account_number?: string | null
          balance?: number | null
          bank_name?: string | null
          country_id: string
          created_at?: string
          currency_code: string
          id?: string
          is_active?: boolean | null
          name: string
          type: Database["public"]["Enums"]["wallet_type"]
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          balance?: number | null
          bank_name?: string | null
          country_id?: string
          created_at?: string
          currency_code?: string
          id?: string
          is_active?: boolean | null
          name?: string
          type?: Database["public"]["Enums"]["wallet_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "super_admin" | "socio" | "operador"
      expense_category:
        | "publicidad_tiktok"
        | "publicidad_facebook"
        | "publicidad_google"
        | "nomina"
        | "software"
        | "papeleria"
        | "servicios"
        | "logistica"
        | "otros"
      loan_status: "activo" | "pagado" | "mora"
      order_status:
        | "entregado"
        | "devuelto"
        | "transito"
        | "pendiente"
        | "cancelado"
      payable_status: "pendiente" | "parcial" | "pagado" | "vencido"
      transaction_type: "ingreso" | "egreso" | "transferencia"
      wallet_type: "banco" | "billetera_virtual" | "efectivo"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin", "socio", "operador"],
      expense_category: [
        "publicidad_tiktok",
        "publicidad_facebook",
        "publicidad_google",
        "nomina",
        "software",
        "papeleria",
        "servicios",
        "logistica",
        "otros",
      ],
      loan_status: ["activo", "pagado", "mora"],
      order_status: [
        "entregado",
        "devuelto",
        "transito",
        "pendiente",
        "cancelado",
      ],
      payable_status: ["pendiente", "parcial", "pagado", "vencido"],
      transaction_type: ["ingreso", "egreso", "transferencia"],
      wallet_type: ["banco", "billetera_virtual", "efectivo"],
    },
  },
} as const
