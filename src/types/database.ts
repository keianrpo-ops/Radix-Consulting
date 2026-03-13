// RADIX ERP - Database Types

export type AppRole = 'super_admin' | 'socio' | 'operador';
export type WalletType = 'banco' | 'billetera_virtual' | 'efectivo';
export type OrderStatus = 'entregado' | 'devuelto' | 'transito' | 'pendiente' | 'cancelado';
export type TransactionType = 'ingreso' | 'egreso' | 'transferencia';
export type ExpenseCategory = 
  | 'publicidad_tiktok' 
  | 'publicidad_facebook' 
  | 'publicidad_google' 
  | 'nomina' 
  | 'software' 
  | 'papeleria' 
  | 'servicios' 
  | 'logistica' 
  | 'otros';
export type LoanStatus = 'activo' | 'pagado' | 'mora';
export type PayableStatus = 'pendiente' | 'parcial' | 'pagado' | 'vencido';

export interface Country {
  id: string;
  code: string;
  name: string;
  currency_code: string;
  currency_symbol: string;
  tax_rate: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Partner {
  id: string;
  user_id: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  profit_share: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Store {
  id: string;
  country_id: string;
  partner_id: string | null;
  name: string;
  shopify_store_url: string | null;
  shopify_api_key: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  country?: Country;
  partner?: Partner;
}

export interface Wallet {
  id: string;
  country_id: string;
  name: string;
  type: WalletType;
  bank_name: string | null;
  account_number: string | null;
  balance: number;
  currency_code: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  country?: Country;
}

export interface Order {
  id: string;
  store_id: string;
  external_order_id: string;
  status: OrderStatus;
  revenue: number;
  profit: number;
  shipping_cost: number;
  return_cost: number;
  cpa_cost: number;
  tracking_number: string | null;
  carrier: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  order_date: string | null;
  delivery_date: string | null;
  currency_code: string;
  exchange_rate_at_order: number | null;
  imported_at: string;
  created_at: string;
  updated_at: string;
  store?: Store;
}

export interface Expense {
  id: string;
  store_id: string | null;
  country_id: string;
  wallet_id: string | null;
  category: ExpenseCategory;
  amount: number;
  amount_cop: number | null;
  exchange_rate: number | null;
  description: string | null;
  expense_date: string;
  receipt_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Loan {
  id: string;
  borrower_id: string | null;
  borrower_user_id: string | null;
  borrower_name: string;
  borrower_type: string;
  principal_amount: number;
  current_balance: number;
  interest_rate: number;
  status: LoanStatus;
  disbursement_date: string;
  disbursement_wallet_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoanPayment {
  id: string;
  loan_id: string;
  amount: number;
  interest_paid: number;
  principal_paid: number;
  payment_date: string;
  wallet_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Payable {
  id: string;
  country_id: string;
  creditor_name: string;
  creditor_type: string;
  original_amount: number;
  current_balance: number;
  currency_code: string;
  due_date: string | null;
  status: PayableStatus;
  description: string | null;
  receipt_url: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  external_product_id: string | null;
  name: string;
  sku: string | null;
  cost: number;
  price: number;
  ad_id: string | null;
  total_sales: number;
  total_revenue: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  avatar_url: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

// Dashboard KPI types
export interface DashboardKPIs {
  totalCapital: number;
  netProfit: number;
  totalRevenue: number;
  roas: number;
  deliveryRate: number;
  totalOrders: number;
  deliveredOrders: number;
  returnedOrders: number;
  adSpend: number;
}

export interface WalletBalance {
  wallet: Wallet;
  balanceCOP: number;
}
