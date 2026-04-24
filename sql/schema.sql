-- ============================================================
-- AX Revenue OS — Supabase Schema v1.0
-- AI Solution Contract & Revenue Operating System
-- ============================================================

-- 1. Categories (AX비즈/덴탈/마케팅/에듀) — 확장형
create table if not exists public.categories (
  id bigserial primary key,
  code text unique not null,
  name_ko text not null,
  name_en text,
  color_hex text default '#4F46E5',
  icon text,
  display_order int default 100,
  is_active bool default true,
  created_at timestamptz default now()
);

insert into public.categories (code, name_ko, name_en, color_hex, icon, display_order) values
  ('biz',       'AX비즈',     'AX Biz',       '#4F46E5', '💼', 10),
  ('dental',    'AX덴탈',     'AX Dental',    '#06B6D4', '🦷', 20),
  ('marketing', 'AX마케팅',   'AX Marketing', '#EC4899', '📣', 30),
  ('edu',       'AX에듀',     'AX Edu',       '#F59E0B', '🎓', 40)
on conflict (code) do nothing;

-- 2. Solutions (브랜드 레벨) — GPT-4o 마케팅, 파이어 내비 등
create table if not exists public.solutions (
  id bigserial primary key,
  category_id bigint references public.categories(id) on delete restrict,
  code text unique not null,
  name text not null,
  tagline text,
  base_price numeric default 0,
  pricing_model text default 'monthly' check (pricing_model in ('monthly','quarterly','annual','onetime')),
  kpi_config jsonb default '{"targets":{}}'::jsonb,
  is_active bool default true,
  created_at timestamptz default now()
);

-- 3. Customers (고객사)
create table if not exists public.customers (
  id bigserial primary key,
  company_name text not null,
  business_reg_no text,
  representative text,
  contact_email text,
  contact_phone text,
  address text,
  industry text,
  size_category text check (size_category in ('Startup','SMB','Mid','Enterprise')),
  memo text,
  created_at timestamptz default now(),
  unique (company_name)
);

-- 4. Contracts (핵심 엔티티)
create table if not exists public.contracts (
  id bigserial primary key,
  contract_no text unique not null,
  customer_id bigint references public.customers(id) on delete cascade,
  solution_id bigint references public.solutions(id) on delete restrict,
  status text default 'draft' check (status in ('draft','active','ended','cancelled')),
  stage text default 'lead' check (stage in ('lead','negotiation','signed','live','ended')),
  signed_date date,
  start_date date,
  end_date date,
  total_amount numeric default 0,
  currency text default 'KRW',
  is_tax_included bool default false,
  payment_cycle text default 'monthly' check (payment_cycle in ('monthly','quarterly','annual','onetime')),
  payment_day int,
  first_payment_date date,
  next_payment_date date,
  auto_renewal bool default false,
  notice_period_days int,
  contract_file_url text,
  parsed_data jsonb,
  memo text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_contracts_status on public.contracts(status);
create index if not exists idx_contracts_next_payment on public.contracts(next_payment_date) where status = 'active';
create index if not exists idx_contracts_end_date on public.contracts(end_date) where status = 'active';
create index if not exists idx_contracts_customer on public.contracts(customer_id);

-- 5. Payments (지불 이력)
create table if not exists public.payments (
  id bigserial primary key,
  contract_id bigint references public.contracts(id) on delete cascade,
  due_date date not null,
  paid_date date,
  amount numeric not null,
  currency text default 'KRW',
  status text default 'scheduled' check (status in ('scheduled','invoiced','paid','overdue','cancelled')),
  invoice_no text,
  memo text,
  created_at timestamptz default now()
);

create index if not exists idx_payments_due on public.payments(due_date);
create index if not exists idx_payments_status on public.payments(status);

-- 6. KPI Metrics (Solution별 월별 측정값)
create table if not exists public.kpi_metrics (
  id bigserial primary key,
  solution_id bigint references public.solutions(id) on delete cascade,
  customer_id bigint references public.customers(id) on delete cascade,
  contract_id bigint references public.contracts(id) on delete set null,
  period_month text not null, -- 'YYYY-MM'
  raw_data jsonb default '{}'::jsonb,
  metrics jsonb default '{}'::jsonb,
  overall_score int,
  captured_at timestamptz default now(),
  unique (solution_id, customer_id, period_month)
);

create index if not exists idx_kpi_period on public.kpi_metrics(period_month);
create index if not exists idx_kpi_solution on public.kpi_metrics(solution_id);

-- 7. Alerts
create table if not exists public.alerts (
  id bigserial primary key,
  type text not null check (type in ('payment_due','payment_overdue','contract_ending','kpi_anomaly','custom')),
  severity text default 'info' check (severity in ('info','warning','urgent')),
  contract_id bigint references public.contracts(id) on delete cascade,
  due_date date,
  title text not null,
  body text,
  is_read bool default false,
  is_dismissed bool default false,
  created_at timestamptz default now()
);

create index if not exists idx_alerts_unread on public.alerts(is_dismissed, is_read) where is_dismissed = false;

-- 8. AI Insights (전략 어드바이저 결과 캐시)
create table if not exists public.ai_insights (
  id bigserial primary key,
  period_month text not null,
  input_hash text,
  result jsonb not null,
  created_at timestamptz default now(),
  unique (period_month, input_hash)
);

-- 9. RAG Knowledge Base (챗봇용)
create table if not exists public.kb_documents (
  id bigserial primary key,
  title text not null,
  content text,
  tags text[],
  category_id bigint references public.categories(id) on delete set null,
  embedding vector(768),  -- pgvector (Gemini 임베딩)
  created_at timestamptz default now()
);

-- ============================================================
-- Auto-update trigger: contracts.updated_at
-- ============================================================
create or replace function public.touch_contract() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end; $$ language plpgsql;

drop trigger if exists trg_contracts_touch on public.contracts;
create trigger trg_contracts_touch
  before update on public.contracts
  for each row execute function public.touch_contract();

-- ============================================================
-- Auto-compute: next_payment_date
-- ============================================================
create or replace function public.compute_next_payment(c public.contracts) returns date as $$
declare
  base_date date;
  today date := current_date;
begin
  if c.status <> 'active' then return null; end if;
  if c.payment_cycle = 'onetime' then return null; end if;

  -- 기준일: first_payment_date 혹은 start_date
  base_date := coalesce(c.first_payment_date, c.start_date);
  if base_date is null then return null; end if;

  -- 주기만큼 더하면서 오늘 이후 첫 날짜 찾기
  while base_date < today loop
    if c.payment_cycle = 'monthly' then base_date := base_date + interval '1 month';
    elsif c.payment_cycle = 'quarterly' then base_date := base_date + interval '3 months';
    elsif c.payment_cycle = 'annual' then base_date := base_date + interval '1 year';
    end if;
  end loop;
  return base_date;
end; $$ language plpgsql;

-- ============================================================
-- RLS (Row Level Security) - 단일 사용자 프로토타입: 모두 허용
-- 프로덕션에서는 auth.uid() 기반 정책 추가 필요
-- ============================================================
alter table public.categories enable row level security;
alter table public.solutions enable row level security;
alter table public.customers enable row level security;
alter table public.contracts enable row level security;
alter table public.payments enable row level security;
alter table public.kpi_metrics enable row level security;
alter table public.alerts enable row level security;
alter table public.ai_insights enable row level security;
alter table public.kb_documents enable row level security;

do $$ begin
  create policy "allow_anon_select" on public.categories for select using (true);
  create policy "allow_anon_select" on public.solutions for select using (true);
  create policy "allow_anon_all" on public.customers for all using (true) with check (true);
  create policy "allow_anon_all" on public.contracts for all using (true) with check (true);
  create policy "allow_anon_all" on public.payments for all using (true) with check (true);
  create policy "allow_anon_all" on public.kpi_metrics for all using (true) with check (true);
  create policy "allow_anon_all" on public.alerts for all using (true) with check (true);
  create policy "allow_anon_all" on public.ai_insights for all using (true) with check (true);
  create policy "allow_anon_all" on public.kb_documents for all using (true) with check (true);
exception when duplicate_object then null;
end $$;

-- ============================================================
-- Seed Solutions (샘플)
-- ============================================================
insert into public.solutions (category_id, code, name, tagline, base_price, pricing_model, kpi_config) values
  (1, 'biz_gpt4o',    'GPT-4o 오피스',    '사무 자동화',      990000,  'monthly', '{"targets":{"automation_rate":0.7,"saved_hours":40,"roi":3,"mau_rate":0.8}}'),
  (1, 'biz_workflow', 'AX 워크플로우',    '업무 봇 빌더',    1500000, 'monthly', '{"targets":{"automation_rate":0.75,"saved_hours":60,"roi":3.5,"mau_rate":0.85}}'),
  (2, 'dental_sv',    '스마일비전 AI',    '라미네이트 시뮬레이터', 2900000, 'monthly', '{"targets":{"consult_conversion":0.35,"revenue_per_patient":150000,"revisit_rate":0.6,"ai_adoption":0.5}}'),
  (2, 'dental_fire',  '파이어 내비',      '치과 상담 네비게이터', 1200000, 'monthly', '{"targets":{"consult_conversion":0.4,"revenue_per_patient":180000,"revisit_rate":0.65,"ai_adoption":0.55}}'),
  (3, 'mkt_gpt4o',    'GPT-4o 마케팅',    '콘텐츠 자동 생성', 1800000, 'monthly', '{"targets":{"cac_reduction":0.3,"content_output":100,"ctr_lift":0.02,"revenue_contribution":0.3}}'),
  (3, 'mkt_artdir',   '아트디렉터 AI',    '브랜드 비주얼',    2200000, 'monthly', '{"targets":{"cac_reduction":0.25,"content_output":80,"ctr_lift":0.025,"revenue_contribution":0.28}}'),
  (4, 'edu_vibe',     '바이브 튜터',      'AI 학습 튜터',     690000,  'monthly', '{"targets":{"completion_rate":0.7,"weekly_study_minutes":180,"tutor_usage":0.6,"satisfaction_score":4.5}}'),
  (4, 'edu_cube',     '에듀큐브',         '완강률 부스터',     990000,  'monthly', '{"targets":{"completion_rate":0.75,"weekly_study_minutes":200,"tutor_usage":0.65,"satisfaction_score":4.6}}')
on conflict (code) do nothing;
