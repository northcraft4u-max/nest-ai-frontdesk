create extension if not exists vector;
create extension if not exists pgcrypto;

create table if not exists public.sessions (
  id text primary key,
  client_id text not null,
  project text not null,
  channel text not null default 'web',
  room_name text not null,
  caller jsonb not null default '{}'::jsonb,
  language text not null default 'en-CA',
  intent text,
  urgency text not null default 'normal',
  agent_state text not null default 'idle',
  intake jsonb not null default '{}'::jsonb,
  consent jsonb not null default '{}'::jsonb,
  booking jsonb not null default '{}'::jsonb,
  handoff jsonb not null default '{}'::jsonb,
  transcript jsonb not null default '[]'::jsonb,
  snapshots jsonb not null default '[]'::jsonb,
  events jsonb not null default '[]'::jsonb,
  knowledge_citations jsonb not null default '[]'::jsonb,
  recording_url text,
  summary text,
  latency jsonb not null default '{}'::jsonb,
  outcome text not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sessions_client_created
  on public.sessions (client_id, created_at desc);

create table if not exists public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  project text not null,
  title text not null,
  source_filename text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.knowledge_documents(id) on delete cascade,
  client_id text not null,
  project text not null,
  doc_title text not null,
  section_title text not null default 'General',
  chunk_index int not null default 0,
  chunk_text text not null,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

create index if not exists idx_knowledge_chunks_client
  on public.knowledge_chunks (client_id, project);

create table if not exists public.unanswered_questions (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  project text not null,
  session_id text,
  question text not null,
  created_at timestamptz not null default now()
);

create or replace function public.match_knowledge_chunks(
  query_embedding vector(1536),
  match_client_id text,
  match_project text,
  match_count int default 4
)
returns table (
  id uuid,
  doc_title text,
  section_title text,
  chunk_text text,
  similarity float
)
language sql
stable
as $$ select kc.id, kc.doc_title, kc.section_title, kc.chunk_text, 1 - (kc.embedding <=> query_embedding) as similarity from public.knowledge_chunks kc where kc.client_id = match_client_id and kc.project = match_project and kc.embedding is not null order by kc.embedding <=> query_embedding limit match_count; $$;
