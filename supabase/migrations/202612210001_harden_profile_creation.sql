create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  profile_role text;
  profile_display_name text;
begin
  profile_role := case
    when new.raw_user_meta_data->>'role' in ('mentor', 'student')
      then new.raw_user_meta_data->>'role'
    else 'student'
  end;

  profile_display_name := left(
    coalesce(
      nullif(btrim(regexp_replace(coalesce(new.raw_user_meta_data->>'display_name', ''), '[[:cntrl:]]', '', 'g')), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'New member'
    ),
    80
  );

  insert into public.profiles(id, role, display_name)
  values (new.id, profile_role, profile_display_name)
  on conflict (id) do update
    set role = excluded.role,
        display_name = excluded.display_name;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
