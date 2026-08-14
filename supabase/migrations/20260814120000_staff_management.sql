alter table public.profiles
add column staff_access_enabled boolean not null default true;

create or replace function public.manage_staff_member(
  p_actor_id uuid,
  p_target_id uuid,
  p_role public.app_role,
  p_access_enabled boolean
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old public.profiles;
  v_new public.profiles;
  v_active_admins integer;
begin
  if not exists (
    select 1 from public.profiles
    where id = p_actor_id and role = 'admin' and staff_access_enabled
  ) then
    raise exception 'Only an active administrator can manage staff';
  end if;

  if p_role not in ('inventory_staff', 'manager', 'admin') then
    raise exception 'The selected role is not a staff role';
  end if;

  select * into v_old from public.profiles where id = p_target_id for update;
  if not found or v_old.role not in ('inventory_staff', 'manager', 'admin') then
    raise exception 'The selected profile is not a staff member';
  end if;

  if p_actor_id = p_target_id and not p_access_enabled then
    raise exception 'You cannot suspend your own staff access';
  end if;

  if v_old.role = 'admin' and v_old.staff_access_enabled
    and (p_role <> 'admin' or not p_access_enabled) then
    select count(*) into v_active_admins
    from public.profiles
    where role = 'admin' and staff_access_enabled;
    if v_active_admins <= 1 then
      raise exception 'The last active administrator cannot be demoted or suspended';
    end if;
  end if;

  update public.profiles
  set role = p_role, staff_access_enabled = p_access_enabled
  where id = p_target_id
  returning * into v_new;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id, old_values, new_values)
  values (
    p_actor_id, 'staff.updated', 'profile', p_target_id::text,
    jsonb_build_object('role', v_old.role, 'staff_access_enabled', v_old.staff_access_enabled),
    jsonb_build_object('role', v_new.role, 'staff_access_enabled', v_new.staff_access_enabled)
  );

  return v_new;
end;
$$;

revoke all on function public.manage_staff_member(uuid, uuid, public.app_role, boolean) from public;
grant execute on function public.manage_staff_member(uuid, uuid, public.app_role, boolean) to service_role;

comment on column public.profiles.staff_access_enabled is
  'Server-enforced soft suspension flag for staff accounts.';
