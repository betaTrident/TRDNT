export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type UserRole = 'superadmin' | 'admin' | 'staff'

export type TaxTreatment = 'standard' | 'zero_rated' | 'exempt'
export type StockAdjustmentType = 'add' | 'subtract'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          role: UserRole
          role_id: string | null
          first_name: string
          last_name: string
          email: string
          phone: string | null
          position: string | null
          manager_pin_hash: string | null
          max_discount_pct: number
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          role?: UserRole
          role_id?: string | null
          first_name?: string
          last_name?: string
          email: string
          phone?: string | null
          position?: string | null
          manager_pin_hash?: string | null
          max_discount_pct?: number
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          role?: UserRole
          role_id?: string | null
          first_name?: string
          last_name?: string
          email?: string
          phone?: string | null
          position?: string | null
          manager_pin_hash?: string | null
          max_discount_pct?: number
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profiles_id_fkey'
            columns: ['id']
            isOneToOne: true
            referencedRelation: 'users'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profiles_role_id_fkey'
            columns: ['role_id']
            isOneToOne: false
            referencedRelation: 'roles'
            referencedColumns: ['id']
          },
        ]
      }
      roles: {
        Row: {
          id: string
          name: UserRole
          description: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: UserRole
          description?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: UserRole
          description?: string | null
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      permissions: {
        Row: {
          id: string
          module: string
          action: string
          description: string | null
          created_at: string
        }
        Insert: {
          id?: string
          module: string
          action: string
          description?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          module?: string
          action?: string
          description?: string | null
          created_at?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          id: string
          role_id: string
          permission_key: string
        }
        Insert: {
          id?: string
          role_id: string
          permission_key: string
        }
        Update: {
          id?: string
          role_id?: string
          permission_key?: string
        }
        Relationships: [
          {
            foreignKeyName: 'role_permissions_role_id_fkey'
            columns: ['role_id']
            isOneToOne: false
            referencedRelation: 'roles'
            referencedColumns: ['id']
          },
        ]
      }
      audit_logs: {
        Row: {
          id: string
          table_name: string
          record_pk: string | null
          action: 'INSERT' | 'UPDATE' | 'DELETE'
          old_values: Json | null
          new_values: Json | null
          changed_by_id: string | null
          ip_address: string | null
          user_agent: string | null
          created_at: string
        }
        Insert: {
          id?: string
          table_name: string
          record_pk?: string | null
          action: 'INSERT' | 'UPDATE' | 'DELETE'
          old_values?: Json | null
          new_values?: Json | null
          changed_by_id?: string | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          table_name?: string
          record_pk?: string | null
          action?: 'INSERT' | 'UPDATE' | 'DELETE'
          old_values?: Json | null
          new_values?: Json | null
          changed_by_id?: string | null
          ip_address?: string | null
          user_agent?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'audit_logs_changed_by_id_fkey'
            columns: ['changed_by_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      pin_rate_limits: {
        Row: {
          key: string
          attempt_count: number
          window_started_at: string
          updated_at: string
        }
        Insert: {
          key: string
          attempt_count?: number
          window_started_at?: string
          updated_at?: string
        }
        Update: {
          key?: string
          attempt_count?: number
          window_started_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      units_of_measure: {
        Row: {
          id: string
          code: string
          name: string
          description: string | null
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          description?: string | null
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          description?: string | null
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          id: string
          name: string
          slug: string
          logo_url: string | null
          country_origin: string | null
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          logo_url?: string | null
          country_origin?: string | null
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          logo_url?: string | null
          country_origin?: string | null
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: string
          parent_id: string | null
          name: string
          slug: string
          description: string | null
          sort_order: number
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          parent_id?: string | null
          name: string
          slug: string
          description?: string | null
          sort_order?: number
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          parent_id?: string | null
          name?: string
          slug?: string
          description?: string | null
          sort_order?: number
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'categories_parent_id_fkey'
            columns: ['parent_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
        ]
      }
      tax_rates: {
        Row: {
          id: string
          code: string
          name: string
          rate: number
          treatment: TaxTreatment
          is_active: boolean
          is_default: boolean
          version: number
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          rate?: number
          treatment: TaxTreatment
          is_active?: boolean
          is_default?: boolean
          version?: number
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          rate?: number
          treatment?: TaxTreatment
          is_active?: boolean
          is_default?: boolean
          version?: number
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          id: string
          category_id: string
          brand_id: string | null
          uom_id: string
          tax_rate_id: string
          sku: string
          name: string
          description: string | null
          part_number: string | null
          cost_price: number
          selling_price: number
          is_serialized: boolean
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          category_id: string
          brand_id?: string | null
          uom_id: string
          tax_rate_id: string
          sku: string
          name: string
          description?: string | null
          part_number?: string | null
          cost_price?: number
          selling_price?: number
          is_serialized?: boolean
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          category_id?: string
          brand_id?: string | null
          uom_id?: string
          tax_rate_id?: string
          sku?: string
          name?: string
          description?: string | null
          part_number?: string | null
          cost_price?: number
          selling_price?: number
          is_serialized?: boolean
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_uom_id_fkey'
            columns: ['uom_id']
            isOneToOne: false
            referencedRelation: 'units_of_measure'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_tax_rate_id_fkey'
            columns: ['tax_rate_id']
            isOneToOne: false
            referencedRelation: 'tax_rates'
            referencedColumns: ['id']
          },
        ]
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          variant_sku: string
          variant_name: string | null
          attributes: Json | null
          cost_price: number | null
          selling_price: number | null
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          product_id: string
          variant_sku: string
          variant_name?: string | null
          attributes?: Json | null
          cost_price?: number | null
          selling_price?: number | null
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          product_id?: string
          variant_sku?: string
          variant_name?: string | null
          attributes?: Json | null
          cost_price?: number | null
          selling_price?: number | null
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'product_variants_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
        ]
      }
      product_barcodes: {
        Row: {
          id: string
          product_variant_id: string
          barcode: string
          is_primary: boolean
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          product_variant_id: string
          barcode: string
          is_primary?: boolean
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          product_variant_id?: string
          barcode?: string
          is_primary?: boolean
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'product_barcodes_product_variant_id_fkey'
            columns: ['product_variant_id']
            isOneToOne: false
            referencedRelation: 'product_variants'
            referencedColumns: ['id']
          },
        ]
      }
      vehicle_makes: {
        Row: {
          id: string
          name: string
          slug: string
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          is_active?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      vehicle_models: {
        Row: {
          id: string
          make_id: string
          name: string
          slug: string
          is_active: boolean
          deleted_at: string | null
        }
        Insert: {
          id?: string
          make_id: string
          name: string
          slug: string
          is_active?: boolean
          deleted_at?: string | null
        }
        Update: {
          id?: string
          make_id?: string
          name?: string
          slug?: string
          is_active?: boolean
          deleted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'vehicle_models_make_id_fkey'
            columns: ['make_id']
            isOneToOne: false
            referencedRelation: 'vehicle_makes'
            referencedColumns: ['id']
          },
        ]
      }
      product_vehicle_fitments: {
        Row: {
          id: string
          product_id: string
          vehicle_model_id: string | null
          year_range: string | null
          fitment_notes: string | null
          is_active: boolean
          deleted_at: string | null
        }
        Insert: {
          id?: string
          product_id: string
          vehicle_model_id?: string | null
          year_range?: string | null
          fitment_notes?: string | null
          is_active?: boolean
          deleted_at?: string | null
        }
        Update: {
          id?: string
          product_id?: string
          vehicle_model_id?: string | null
          year_range?: string | null
          fitment_notes?: string | null
          is_active?: boolean
          deleted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'product_vehicle_fitments_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'product_vehicle_fitments_vehicle_model_id_fkey'
            columns: ['vehicle_model_id']
            isOneToOne: false
            referencedRelation: 'vehicle_models'
            referencedColumns: ['id']
          },
        ]
      }
      warehouses: {
        Row: {
          id: string
          code: string
          name: string
          address: string | null
          city: string | null
          is_pos_location: boolean
          is_active: boolean
          is_default: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          code: string
          name: string
          address?: string | null
          city?: string | null
          is_pos_location?: boolean
          is_active?: boolean
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          code?: string
          name?: string
          address?: string | null
          city?: string | null
          is_pos_location?: boolean
          is_active?: boolean
          is_default?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      inventory_stock: {
        Row: {
          id: string
          product_variant_id: string
          warehouse_id: string
          qty_on_hand: number
          qty_reserved: number
          reorder_point: number
          reorder_qty: number
          max_stock_level: number | null
          avg_cost: number
          last_counted_at: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          product_variant_id: string
          warehouse_id: string
          qty_on_hand?: number
          qty_reserved?: number
          reorder_point?: number
          reorder_qty?: number
          max_stock_level?: number | null
          avg_cost?: number
          last_counted_at?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          product_variant_id?: string
          warehouse_id?: string
          qty_on_hand?: number
          qty_reserved?: number
          reorder_point?: number
          reorder_qty?: number
          max_stock_level?: number | null
          avg_cost?: number
          last_counted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'inventory_stock_product_variant_id_fkey'
            columns: ['product_variant_id']
            isOneToOne: false
            referencedRelation: 'product_variants'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'inventory_stock_warehouse_id_fkey'
            columns: ['warehouse_id']
            isOneToOne: false
            referencedRelation: 'warehouses'
            referencedColumns: ['id']
          },
        ]
      }
      stock_movements: {
        Row: {
          id: string
          product_variant_id: string
          warehouse_id: string
          movement_type: string
          reference_type: string
          reference_id: string | null
          qty_before: number
          qty_change: number
          qty_after: number
          unit_cost: number | null
          notes: string | null
          performed_by_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          product_variant_id: string
          warehouse_id: string
          movement_type: string
          reference_type: string
          reference_id?: string | null
          qty_before: number
          qty_change: number
          qty_after: number
          unit_cost?: number | null
          notes?: string | null
          performed_by_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          product_variant_id?: string
          warehouse_id?: string
          movement_type?: string
          reference_type?: string
          reference_id?: string | null
          qty_before?: number
          qty_change?: number
          qty_after?: number
          unit_cost?: number | null
          notes?: string | null
          performed_by_id?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'stock_movements_product_variant_id_fkey'
            columns: ['product_variant_id']
            isOneToOne: false
            referencedRelation: 'product_variants'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_movements_warehouse_id_fkey'
            columns: ['warehouse_id']
            isOneToOne: false
            referencedRelation: 'warehouses'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_movements_performed_by_id_fkey'
            columns: ['performed_by_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      stock_adjustments: {
        Row: {
          id: string
          product_variant_id: string
          warehouse_id: string
          adjustment_type: StockAdjustmentType
          quantity: number
          reason: string
          notes: string | null
          performed_by_id: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          product_variant_id: string
          warehouse_id: string
          adjustment_type: StockAdjustmentType
          quantity: number
          reason: string
          notes?: string | null
          performed_by_id: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          product_variant_id?: string
          warehouse_id?: string
          adjustment_type?: StockAdjustmentType
          quantity?: number
          reason?: string
          notes?: string | null
          performed_by_id?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'stock_adjustments_product_variant_id_fkey'
            columns: ['product_variant_id']
            isOneToOne: false
            referencedRelation: 'product_variants'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_adjustments_warehouse_id_fkey'
            columns: ['warehouse_id']
            isOneToOne: false
            referencedRelation: 'warehouses'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'stock_adjustments_performed_by_id_fkey'
            columns: ['performed_by_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      products_with_cost_guard: {
        Row: {
          id: string
          category_id: string
          brand_id: string | null
          uom_id: string
          tax_rate_id: string
          sku: string
          name: string
          description: string | null
          part_number: string | null
          cost_price: number | null
          selling_price: number
          is_serialized: boolean
          is_active: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_uom_id_fkey'
            columns: ['uom_id']
            isOneToOne: false
            referencedRelation: 'units_of_measure'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_tax_rate_id_fkey'
            columns: ['tax_rate_id']
            isOneToOne: false
            referencedRelation: 'tax_rates'
            referencedColumns: ['id']
          },
        ]
      }
      inventory_stock_list: {
        Row: {
          id: string
          product_variant_id: string
          warehouse_id: string
          qty_on_hand: number
          qty_reserved: number
          reorder_point: number
          reorder_qty: number
          max_stock_level: number | null
          avg_cost: number | null
          last_counted_at: string | null
          updated_at: string
          product_name: string | null
          product_sku: string | null
          variant_sku: string | null
          warehouse_name: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'inventory_stock_product_variant_id_fkey'
            columns: ['product_variant_id']
            isOneToOne: false
            referencedRelation: 'product_variants'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'inventory_stock_warehouse_id_fkey'
            columns: ['warehouse_id']
            isOneToOne: false
            referencedRelation: 'warehouses'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      custom_access_token_hook: {
        Args: {
          event: Json
        }
        Returns: Json
      }
      handle_new_user: {
        Args: Record<string, never>
        Returns: undefined
      }
      handle_profile_role_sync: {
        Args: Record<string, never>
        Returns: undefined
      }
      adjust_stock: {
        Args: {
          _variant_id: string
          _warehouse_id: string
          _qty_change: number
          _reason: string
          _performed_by: string | null
        }
        Returns: Json
      }
      jwt_can_see_cost: {
        Args: Record<string, never>
        Returns: boolean
      }
      create_stock_on_variant_insert: {
        Args: Record<string, never>
        Returns: undefined
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
