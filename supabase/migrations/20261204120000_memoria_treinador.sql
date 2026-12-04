-- Memória do Treinador: o que o app "sabe" sobre cada pessoa (lesões, preferências, restrições, observações).
create table if not exists public.memoria_treinador (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null default 'observacao' check (tipo in ('lesao','preferencia','restricao','equipamento','observacao')),
  conteudo text not null check (char_length(conteudo) between 1 and 500),
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists memoria_treinador_user_idx on public.memoria_treinador(user_id) where ativo;
alter table public.memoria_treinador enable row level security;
drop policy if exists "memoria_select_own" on public.memoria_treinador;
drop policy if exists "memoria_write_own" on public.memoria_treinador;
create policy "memoria_select_own" on public.memoria_treinador for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'::app_role));
create policy "memoria_write_own" on public.memoria_treinador for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
