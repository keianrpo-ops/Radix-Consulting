-- RADIX ERP - Complete Database Schema
-- Multi-tenant financial architecture for international dropshipping

-- ============================================
-- 1. ENUMS
-- ============================================

CREATE TYPE public.app_role AS ENUM ('super_admin', 'socio', 'operador');
CREATE TYPE public.wallet_type AS ENUM ('banco', 'billetera_virtual', 'efectivo');
CREATE TYPE public.order_status AS ENUM ('entregado', 'devuelto', 'transito', 'pendiente', 'cancelado');
CREATE TYPE public.transaction_type AS ENUM ('ingreso', 'egreso', 'transferencia');
CREATE TYPE public.expense_category AS ENUM ('publicidad_tiktok', 'publicidad_facebook', 'publicidad_google', 'nomina', 'software', 'papeleria', 'servicios', 'logistica', 'otros');
CREATE TYPE public.loan_status AS ENUM ('activo', 'pagado', 'mora');
CREATE TYPE public.payable_status AS ENUM ('pendiente', 'parcial', 'pagado', 'vencido');

-- ============================================
-- 2. PROFILES & USER ROLES (Auth)
-- ============================================

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    avatar_url TEXT,
    phone TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role app_role NOT NULL DEFAULT 'operador',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, role)
);

-- ============================================
-- 3. COUNTRIES & CURRENCIES
-- ============================================

CREATE TABLE public.countries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    currency_code TEXT NOT NULL,
    currency_symbol TEXT NOT NULL,
    tax_rate DECIMAL(5,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.exchange_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_currency TEXT NOT NULL,
    to_currency TEXT NOT NULL DEFAULT 'COP',
    rate DECIMAL(18,6) NOT NULL,
    effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (from_currency, to_currency, effective_date)
);

-- ============================================
-- 4. PARTNERS (SOCIOS)
-- ============================================

CREATE TABLE public.partners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    profit_share DECIMAL(5,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 5. STORES (TIENDAS)
-- ============================================

CREATE TABLE public.stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_id UUID REFERENCES public.countries(id) ON DELETE RESTRICT NOT NULL,
    partner_id UUID REFERENCES public.partners(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    shopify_store_url TEXT,
    shopify_api_key TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 6. WALLETS (BÓVEDAS)
-- ============================================

CREATE TABLE public.wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_id UUID REFERENCES public.countries(id) ON DELETE RESTRICT NOT NULL,
    name TEXT NOT NULL,
    type wallet_type NOT NULL,
    bank_name TEXT,
    account_number TEXT,
    balance DECIMAL(18,2) DEFAULT 0,
    currency_code TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 7. TRANSACTIONS (MOVIMIENTOS)
-- ============================================

CREATE TABLE public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id UUID REFERENCES public.wallets(id) ON DELETE RESTRICT NOT NULL,
    type transaction_type NOT NULL,
    amount DECIMAL(18,2) NOT NULL,
    amount_cop DECIMAL(18,2),
    exchange_rate DECIMAL(18,6),
    description TEXT,
    reference TEXT,
    category TEXT,
    related_order_id UUID,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 8. ORDERS (ÓRDENES DROPI)
-- ============================================

CREATE TABLE public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE RESTRICT NOT NULL,
    external_order_id TEXT NOT NULL,
    status order_status NOT NULL DEFAULT 'pendiente',
    revenue DECIMAL(18,2) NOT NULL DEFAULT 0,
    profit DECIMAL(18,2) NOT NULL DEFAULT 0,
    shipping_cost DECIMAL(18,2) DEFAULT 0,
    return_cost DECIMAL(18,2) DEFAULT 0,
    cpa_cost DECIMAL(18,2) DEFAULT 0,
    tracking_number TEXT,
    carrier TEXT,
    customer_name TEXT,
    customer_phone TEXT,
    order_date DATE,
    delivery_date DATE,
    currency_code TEXT NOT NULL,
    exchange_rate_at_order DECIMAL(18,6),
    imported_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (store_id, external_order_id)
);

-- ============================================
-- 9. EXPENSES (GASTOS)
-- ============================================

CREATE TABLE public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
    country_id UUID REFERENCES public.countries(id) ON DELETE RESTRICT NOT NULL,
    wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
    category expense_category NOT NULL,
    amount DECIMAL(18,2) NOT NULL,
    amount_cop DECIMAL(18,2),
    exchange_rate DECIMAL(18,6),
    description TEXT,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    receipt_url TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 10. LOANS (PRÉSTAMOS)
-- ============================================

CREATE TABLE public.loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    borrower_id UUID REFERENCES public.partners(id) ON DELETE RESTRICT,
    borrower_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    borrower_name TEXT NOT NULL,
    borrower_type TEXT NOT NULL DEFAULT 'empleado',
    principal_amount DECIMAL(18,2) NOT NULL,
    current_balance DECIMAL(18,2) NOT NULL,
    interest_rate DECIMAL(5,4) NOT NULL DEFAULT 0.02,
    status loan_status NOT NULL DEFAULT 'activo',
    disbursement_date DATE NOT NULL DEFAULT CURRENT_DATE,
    disbursement_wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.loan_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID REFERENCES public.loans(id) ON DELETE CASCADE NOT NULL,
    amount DECIMAL(18,2) NOT NULL,
    interest_paid DECIMAL(18,2) DEFAULT 0,
    principal_paid DECIMAL(18,2) DEFAULT 0,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.loan_interest_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID REFERENCES public.loans(id) ON DELETE CASCADE NOT NULL,
    interest_amount DECIMAL(18,2) NOT NULL,
    was_capitalized BOOLEAN DEFAULT false,
    calculation_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 11. ACCOUNTS PAYABLE (CUENTAS POR PAGAR)
-- ============================================

CREATE TABLE public.payables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    country_id UUID REFERENCES public.countries(id) ON DELETE RESTRICT NOT NULL,
    creditor_name TEXT NOT NULL,
    creditor_type TEXT NOT NULL DEFAULT 'proveedor',
    original_amount DECIMAL(18,2) NOT NULL,
    current_balance DECIMAL(18,2) NOT NULL,
    currency_code TEXT NOT NULL,
    due_date DATE,
    status payable_status NOT NULL DEFAULT 'pendiente',
    description TEXT,
    receipt_url TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.payable_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payable_id UUID REFERENCES public.payables(id) ON DELETE CASCADE NOT NULL,
    amount DECIMAL(18,2) NOT NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    wallet_id UUID REFERENCES public.wallets(id) ON DELETE SET NULL,
    receipt_url TEXT,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 12. PRODUCTS (PRODUCTOS)
-- ============================================

CREATE TABLE public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE NOT NULL,
    external_product_id TEXT,
    name TEXT NOT NULL,
    sku TEXT,
    cost DECIMAL(18,2) DEFAULT 0,
    price DECIMAL(18,2) DEFAULT 0,
    ad_id TEXT,
    total_sales INTEGER DEFAULT 0,
    total_revenue DECIMAL(18,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 13. AUDIT LOGS
-- ============================================

CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    table_name TEXT NOT NULL,
    record_id UUID,
    old_data JSONB,
    new_data JSONB,
    ip_address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- 14. INDEXES
-- ============================================

CREATE INDEX idx_orders_store_id ON public.orders(store_id);
CREATE INDEX idx_orders_status ON public.orders(status);
CREATE INDEX idx_orders_order_date ON public.orders(order_date);
CREATE INDEX idx_transactions_wallet_id ON public.transactions(wallet_id);
CREATE INDEX idx_transactions_created_at ON public.transactions(created_at);
CREATE INDEX idx_expenses_country_id ON public.expenses(country_id);
CREATE INDEX idx_expenses_store_id ON public.expenses(store_id);
CREATE INDEX idx_expenses_expense_date ON public.expenses(expense_date);
CREATE INDEX idx_loans_status ON public.loans(status);
CREATE INDEX idx_payables_status ON public.payables(status);
CREATE INDEX idx_payables_due_date ON public.payables(due_date);
CREATE INDEX idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at);

-- ============================================
-- 15. ENABLE RLS
-- ============================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_interest_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payable_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 16. SECURITY DEFINER FUNCTION FOR ROLES
-- ============================================

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'super_admin'
  )
$$;

-- ============================================
-- 17. RLS POLICIES
-- ============================================

-- Profiles
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.is_admin(auth.uid()));

-- User roles (only admins can manage)
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);

-- Countries (public read, admin write)
CREATE POLICY "Anyone can view countries" ON public.countries FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage countries" ON public.countries FOR ALL USING (public.is_admin(auth.uid()));

-- Exchange rates (public read, admin write)
CREATE POLICY "Anyone can view exchange rates" ON public.exchange_rates FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage exchange rates" ON public.exchange_rates FOR ALL USING (public.is_admin(auth.uid()));

-- Partners
CREATE POLICY "Admins can manage partners" ON public.partners FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Partners can view self" ON public.partners FOR SELECT USING (user_id = auth.uid());

-- Stores
CREATE POLICY "Admins can manage stores" ON public.stores FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Partners can view their stores" ON public.stores FOR SELECT USING (
  partner_id IN (SELECT id FROM public.partners WHERE user_id = auth.uid())
);

-- Wallets
CREATE POLICY "Admins can manage wallets" ON public.wallets FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Authenticated users can view wallets" ON public.wallets FOR SELECT TO authenticated USING (true);

-- Transactions
CREATE POLICY "Admins can manage transactions" ON public.transactions FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Authenticated users can view transactions" ON public.transactions FOR SELECT TO authenticated USING (true);

-- Orders
CREATE POLICY "Admins can manage orders" ON public.orders FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Users can view orders" ON public.orders FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert orders" ON public.orders FOR INSERT TO authenticated WITH CHECK (true);

-- Expenses
CREATE POLICY "Admins can manage expenses" ON public.expenses FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Users can view expenses" ON public.expenses FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert expenses" ON public.expenses FOR INSERT TO authenticated WITH CHECK (true);

-- Loans
CREATE POLICY "Admins can manage loans" ON public.loans FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Users can view own loans" ON public.loans FOR SELECT USING (borrower_user_id = auth.uid());

-- Loan payments
CREATE POLICY "Admins can manage loan payments" ON public.loan_payments FOR ALL USING (public.is_admin(auth.uid()));

-- Loan interest logs
CREATE POLICY "Admins can manage interest logs" ON public.loan_interest_logs FOR ALL USING (public.is_admin(auth.uid()));

-- Payables
CREATE POLICY "Admins can manage payables" ON public.payables FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Users can view payables" ON public.payables FOR SELECT TO authenticated USING (true);

-- Payable payments
CREATE POLICY "Admins can manage payable payments" ON public.payable_payments FOR ALL USING (public.is_admin(auth.uid()));

-- Products
CREATE POLICY "Admins can manage products" ON public.products FOR ALL USING (public.is_admin(auth.uid()));
CREATE POLICY "Users can view products" ON public.products FOR SELECT TO authenticated USING (true);

-- Audit logs
CREATE POLICY "Admins can view audit logs" ON public.audit_logs FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY "System can insert audit logs" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (true);

-- ============================================
-- 18. FUNCTIONS & TRIGGERS
-- ============================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_countries_updated_at BEFORE UPDATE ON public.countries FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_partners_updated_at BEFORE UPDATE ON public.partners FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_stores_updated_at BEFORE UPDATE ON public.stores FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_wallets_updated_at BEFORE UPDATE ON public.wallets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_loans_updated_at BEFORE UPDATE ON public.loans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_payables_updated_at BEFORE UPDATE ON public.payables FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Profile creation trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', 'Usuario'), NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 19. SEED DATA - Initial Countries
-- ============================================

INSERT INTO public.countries (code, name, currency_code, currency_symbol, tax_rate) VALUES
('CO', 'Colombia', 'COP', '$', 19.00),
('PA', 'Panamá', 'USD', '$', 7.00),
('CL', 'Chile', 'CLP', '$', 19.00),
('GT', 'Guatemala', 'GTQ', 'Q', 12.00);

-- Initial exchange rates (to COP master currency)
INSERT INTO public.exchange_rates (from_currency, to_currency, rate) VALUES
('COP', 'COP', 1.000000),
('USD', 'COP', 4200.000000),
('CLP', 'COP', 4.500000),
('GTQ', 'COP', 540.000000);