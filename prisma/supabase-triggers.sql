-- =============================================================
-- Trigger: sincroniza auth.users (Supabase) → public.users (Prisma)
-- Execute este arquivo no SQL Editor do Supabase:
--   Dashboard → SQL Editor → New query → colar e executar
-- =============================================================

-- Função chamada após INSERT ou UPDATE em auth.users
create or replace function public.handle_auth_user_upsert()
returns trigger as $$
begin
  insert into public.users ("id", "supabaseId", "email", "name", "avatarUrl", "createdAt")
  values (
    gen_random_uuid()::text,
    new.id::text,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url',
    now()
  )
  on conflict ("supabaseId") do update
    set
      "email"     = excluded."email",
      "name"      = excluded."name",
      "avatarUrl" = excluded."avatarUrl";
  return new;
end;
$$ language plpgsql security definer;

-- Trigger para novos usuários
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_auth_user_upsert();

-- Trigger para atualizações (ex: mudança de e-mail, nome via OAuth)
drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update on auth.users
  for each row execute procedure public.handle_auth_user_upsert();

-- =============================================================
-- Função chamada após DELETE em auth.users
-- =============================================================
create or replace function public.handle_auth_user_delete()
returns trigger as $$
begin
  delete from public.users where "supabaseId" = old.id::text;
  return old;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute procedure public.handle_auth_user_delete();
