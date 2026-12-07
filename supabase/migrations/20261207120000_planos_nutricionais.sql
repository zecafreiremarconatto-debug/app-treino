-- Plano alimentar ativo por usuário: objetivo com data, metas diárias e cardápio.
create table if not exists public.planos_nutricionais (
  user_id uuid primary key references auth.users(id) on delete cascade,
  objetivo text not null,
  peso_inicial numeric not null,
  peso_meta numeric,
  data_inicio date not null default current_date,
  data_alvo date,
  metas jsonb not null,
  preferencias jsonb not null default '{}'::jsonb,
  cardapio jsonb,
  updated_at timestamptz not null default now()
);

alter table public.planos_nutricionais enable row level security;
revoke all on public.planos_nutricionais from anon;
grant select, insert, update, delete on public.planos_nutricionais to authenticated;
grant all on public.planos_nutricionais to service_role;

create policy planos_nutricionais_acesso on public.planos_nutricionais
  for all to authenticated
  using (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::app_role) or public.e_personal_de(user_id))
  with check (auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::app_role) or public.e_personal_de(user_id));
