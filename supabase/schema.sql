-- JuhasMed — Medical Clinic Inventory Control Database Schema
-- PostgreSQL / Supabase with strict Row Level Security (RLS)

-- Enable UUID generation extension
create extension if not exists "pgcrypto";

-- ============================================================================
-- 0. CLINICS & MULTI-USER MEMBERSHIPS (RBAC: admin | operator)
-- ============================================================================
create table if not exists public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.clinic_members (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  role text not null default 'operator' check (role in ('admin', 'operator')),
  created_at timestamptz not null default now(),
  constraint clinic_members_clinic_email_unique unique (clinic_id, email)
);

create index if not exists idx_clinic_members_clinic_id on public.clinic_members (clinic_id);
create index if not exists idx_clinic_members_user_id on public.clinic_members (user_id);

-- Helper functions for clean, reusable RLS checks
create or replace function public.is_clinic_member(target_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clinic_members cm
    where cm.clinic_id = target_clinic_id
      and (cm.user_id = auth.uid() or lower(cm.email) = lower(auth.jwt() ->> 'email'))
  );
$$;

create or replace function public.is_clinic_admin(target_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clinic_members cm
    where cm.clinic_id = target_clinic_id
      and cm.role = 'admin'
      and (cm.user_id = auth.uid() or lower(cm.email) = lower(auth.jwt() ->> 'email'))
  );
$$;

alter table public.clinics enable row level security;
alter table public.clinic_members enable row level security;

create policy "Clinic members can view their clinic"
  on public.clinics for select
  using (owner_id = auth.uid() or public.is_clinic_member(id));

create policy "Authenticated users can create a clinic"
  on public.clinics for insert
  with check (owner_id = auth.uid());

create policy "Clinic admins can update their clinic"
  on public.clinics for update
  using (public.is_clinic_admin(id))
  with check (public.is_clinic_admin(id));

create policy "Clinic members can view team roster"
  on public.clinic_members for select
  using (public.is_clinic_member(clinic_id));

create policy "Clinic admins can manage team members"
  on public.clinic_members for insert
  with check (public.is_clinic_admin(clinic_id));

create policy "Clinic admins can update team members"
  on public.clinic_members for update
  using (public.is_clinic_admin(clinic_id))
  with check (public.is_clinic_admin(clinic_id));

create policy "Clinic admins can remove team members"
  on public.clinic_members for delete
  using (public.is_clinic_admin(clinic_id));

-- Auto-link invited clinic_members rows when the invited user completes signup
create or replace function public.link_invited_clinic_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.clinic_members
  set user_id = new.id
  where user_id is null
    and lower(email) = lower(new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_link_member on auth.users;
create trigger on_auth_user_created_link_member
  after insert on auth.users
  for each row execute function public.link_invited_clinic_member();

-- ============================================================================
-- 1. CATEGORIES
-- ============================================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default 'sky',
  icon text not null default 'package',
  created_at timestamptz not null default now(),
  constraint categories_user_name_unique unique (user_id, name)
);

create index if not exists idx_categories_user_id on public.categories (user_id);

alter table public.categories enable row level security;

create policy "Users can view their own categories"
  on public.categories for select
  using (auth.uid() = user_id);

create policy "Users can insert their own categories"
  on public.categories for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own categories"
  on public.categories for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own categories"
  on public.categories for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 2. INVENTORY ITEMS
-- ============================================================================
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  sku text not null,
  name text not null,
  unit text not null default 'un' check (unit in ('un', 'cx', 'ml', 'frasco', 'pct')),
  min_stock numeric(12, 2) not null default 0 check (min_stock >= 0),
  current_stock numeric(12, 2) not null default 0 check (current_stock >= 0),
  unit_cost numeric(12, 2) not null default 0 check (unit_cost >= 0),
  storage_location text not null default '',
  supplier text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint inventory_items_user_sku_unique unique (user_id, sku)
);

create index if not exists idx_inventory_items_user_id on public.inventory_items (user_id);
create index if not exists idx_inventory_items_category_id on public.inventory_items (category_id);
create index if not exists idx_inventory_items_active on public.inventory_items (user_id, is_active);

alter table public.inventory_items enable row level security;

create policy "Users can view their own inventory items"
  on public.inventory_items for select
  using (auth.uid() = user_id);

create policy "Users can insert their own inventory items"
  on public.inventory_items for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own inventory items"
  on public.inventory_items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own inventory items"
  on public.inventory_items for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 3. INVENTORY BATCHES (FEFO Lot & Expiration Tracking)
-- ============================================================================
create table if not exists public.inventory_batches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  lot_number text not null,
  expiration_date date not null,
  quantity numeric(12, 2) not null default 0 check (quantity >= 0),
  created_at timestamptz not null default now(),
  constraint inventory_batches_item_lot_unique unique (user_id, item_id, lot_number)
);

create index if not exists idx_inventory_batches_user_id on public.inventory_batches (user_id);
create index if not exists idx_inventory_batches_item_id on public.inventory_batches (item_id);
create index if not exists idx_inventory_batches_expiration on public.inventory_batches (user_id, expiration_date);

alter table public.inventory_batches enable row level security;

create policy "Users can view their own inventory batches"
  on public.inventory_batches for select
  using (auth.uid() = user_id);

create policy "Users can insert their own inventory batches"
  on public.inventory_batches for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own inventory batches"
  on public.inventory_batches for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own inventory batches"
  on public.inventory_batches for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. OPERATIONS / PROCEDURE TEMPLATES & EXECUTIONS
-- ============================================================================
create table if not exists public.operations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint operations_user_name_unique unique (user_id, name)
);

create index if not exists idx_operations_user_id on public.operations (user_id);

alter table public.operations enable row level security;

create policy "Users can view their own operations"
  on public.operations for select
  using (auth.uid() = user_id);

create policy "Users can insert their own operations"
  on public.operations for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own operations"
  on public.operations for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own operations"
  on public.operations for delete
  using (auth.uid() = user_id);

create table if not exists public.operation_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null references public.operations(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  default_quantity numeric(12, 2) not null check (default_quantity > 0),
  created_at timestamptz not null default now(),
  constraint operation_items_unique unique (operation_id, item_id)
);

create index if not exists idx_operation_items_operation_id on public.operation_items (operation_id);
create index if not exists idx_operation_items_user_id on public.operation_items (user_id);

alter table public.operation_items enable row level security;

create policy "Users can view their own operation items"
  on public.operation_items for select
  using (auth.uid() = user_id);

create policy "Users can insert their own operation items"
  on public.operation_items for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own operation items"
  on public.operation_items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own operation items"
  on public.operation_items for delete
  using (auth.uid() = user_id);

create table if not exists public.operation_executions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid references public.operations(id) on delete set null,
  operation_name text not null,
  total_cost numeric(12, 2) not null default 0 check (total_cost >= 0),
  notes text not null default '',
  performed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_operation_executions_user_id on public.operation_executions (user_id);
create index if not exists idx_operation_executions_performed_at on public.operation_executions (user_id, performed_at desc);

alter table public.operation_executions enable row level security;

create policy "Users can view their own operation executions"
  on public.operation_executions for select
  using (auth.uid() = user_id);

create policy "Users can insert their own operation executions"
  on public.operation_executions for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own operation executions"
  on public.operation_executions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own operation executions"
  on public.operation_executions for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 5. STOCK MOVEMENTS
-- ============================================================================
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete cascade,
  batch_id uuid references public.inventory_batches(id) on delete set null,
  operation_execution_id uuid references public.operation_executions(id) on delete set null,
  type text not null check (type in ('in', 'out', 'adjustment', 'expired')),
  quantity numeric(12, 2) not null check (quantity > 0),
  unit_cost numeric(12, 2) not null default 0 check (unit_cost >= 0),
  reason text not null default '',
  notes text not null default '',
  performed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_stock_movements_user_id on public.stock_movements (user_id);
create index if not exists idx_stock_movements_item_id on public.stock_movements (item_id);
create index if not exists idx_stock_movements_performed_at on public.stock_movements (user_id, performed_at desc);
create index if not exists idx_stock_movements_type on public.stock_movements (user_id, type);

alter table public.stock_movements enable row level security;

create policy "Users can view their own stock movements"
  on public.stock_movements for select
  using (auth.uid() = user_id);

create policy "Users can insert their own stock movements"
  on public.stock_movements for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own stock movements"
  on public.stock_movements for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own stock movements"
  on public.stock_movements for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 6. DOCTORS / CLINICIANS
-- ============================================================================
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  specialty text not null default '',
  license_number text not null default '',
  phone text not null default '',
  email text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_doctors_user_id on public.doctors (user_id);

alter table public.doctors enable row level security;

create policy "Users can view their own doctors"
  on public.doctors for select
  using (auth.uid() = user_id);

create policy "Users can insert their own doctors"
  on public.doctors for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own doctors"
  on public.doctors for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own doctors"
  on public.doctors for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 7. PATIENTS / CLIENTS
-- ============================================================================
create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  phone text not null default '',
  email text not null default '',
  document_id text not null default '',
  birth_date date,
  notes text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_patients_user_id on public.patients (user_id);

alter table public.patients enable row level security;

create policy "Users can view their own patients"
  on public.patients for select
  using (auth.uid() = user_id);

create policy "Users can insert their own patients"
  on public.patients for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own patients"
  on public.patients for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own patients"
  on public.patients for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- 8. APPOINTMENTS / CONSULTATIONS
-- ============================================================================
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  doctor_id uuid references public.doctors(id) on delete set null,
  operation_id uuid references public.operations(id) on delete set null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 30 check (duration_minutes > 0),
  status text not null default 'scheduled' check (status in ('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_appointments_user_id on public.appointments (user_id);
create index if not exists idx_appointments_scheduled_at on public.appointments (user_id, scheduled_at);
create index if not exists idx_appointments_doctor_id on public.appointments (doctor_id);

alter table public.appointments enable row level security;

create policy "Users can view their own appointments"
  on public.appointments for select
  using (auth.uid() = user_id);

create policy "Users can insert their own appointments"
  on public.appointments for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own appointments"
  on public.appointments for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete their own appointments"
  on public.appointments for delete
  using (auth.uid() = user_id);
