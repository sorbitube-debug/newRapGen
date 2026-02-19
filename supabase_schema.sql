-- اسکیمای کامل Supabase برای RAPGEN
-- در Supabase Dashboard > SQL Editor اجرا کنید.

-- ========== ۱. پروفایل کاربران (موجودی، تم، افزونههای خریداریشده) ==========
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  credits INTEGER NOT NULL DEFAULT 100,
  avatar_url TEXT,
  owned_plugins TEXT[] DEFAULT '{}',
  theme TEXT DEFAULT 'dark' CHECK (theme IN ('dark', 'light', 'neon', 'classic'))
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
  ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- برای پروژههایی که قبلاً profiles ساختهاند، ستون theme را اضافه کنید:
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'dark';

-- ========== ۲. پیکربندی AI هر کاربر ==========
CREATE TABLE IF NOT EXISTS public.user_ai_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  provider TEXT NOT NULL DEFAULT 'gemini' CHECK (provider IN ('gemini', 'openai_compatible')),
  api_key TEXT,
  base_url TEXT,
  model_name TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.user_ai_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own ai_config"
  ON public.user_ai_config FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own ai_config"
  ON public.user_ai_config FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own ai_config"
  ON public.user_ai_config FOR UPDATE USING (auth.uid() = user_id);

-- ========== ۳. پروژههای لیریک (محتوا، آنالیز، راهنمای اجرا، ساختار تکنیکی) ==========
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  style TEXT NOT NULL,
  ai_analysis TEXT,
  suggested_bpm INTEGER,
  image_url TEXT,
  vocal_guide TEXT,
  structure_rules JSONB DEFAULT '[]',
  last_modified TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_user_id ON public.projects(user_id);
CREATE INDEX IF NOT EXISTS idx_projects_last_modified ON public.projects(last_modified DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own projects"
  ON public.projects FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own projects"
  ON public.projects FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own projects"
  ON public.projects FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own projects"
  ON public.projects FOR DELETE USING (auth.uid() = user_id);

-- ========== ۴. کامنتهای پروژه ==========
CREATE TABLE IF NOT EXISTS public.project_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  timestamp BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_project_comments_project_id ON public.project_comments(project_id);

ALTER TABLE public.project_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read comments of own projects"
  ON public.project_comments FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND user_id = auth.uid()));
CREATE POLICY "Users can insert comments on own projects"
  ON public.project_comments FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND user_id = auth.uid()));

-- ========== ۵. تلمتری (رویدادها) ==========
CREATE TABLE IF NOT EXISTS public.telemetry_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  variant TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_telemetry_user_id ON public.telemetry_events(user_id);
CREATE INDEX IF NOT EXISTS idx_telemetry_created_at ON public.telemetry_events(created_at DESC);

ALTER TABLE public.telemetry_events ENABLE ROW LEVEL SECURITY;

-- کاربران فقط رکورد خودشان را میبینند؛ درج برای همه (برای لاگ رویداد با user_id)
CREATE POLICY "Users can insert telemetry"
  ON public.telemetry_events FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can read own telemetry"
  ON public.telemetry_events FOR SELECT USING (auth.uid() = user_id);

-- Trigger to handle new user creation
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url, credits, owned_plugins, theme)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url', 100, '{}', 'dark');
  return new;
end;
$$ language plpgsql security definer;

-- Drop existing trigger if it exists to avoid conflicts or duplication
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
