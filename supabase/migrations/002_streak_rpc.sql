-- 002_streak_rpc.sql
-- Fungsi RPC kalkulasi streak (sistem api ala Duolingo) berbasis tanggal lokal pengguna

create or replace function public.recalculate_user_streak(p_local_today date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_completed_dates date[];
  v_completed_today boolean := false;
  v_check_date date;
  v_current_streak integer := 0;
  v_longest_streak integer := 0;
  v_last_completed date := null;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Kumpulkan semua tanggal unik di mana total vocab harian >= target_snapshot hari itu
  select array_agg(day_date order by day_date desc)
  into v_completed_dates
  from (
    select
      je.entry_date as day_date,
      sum(je.vocab_count) as total_vocab,
      max(je.target_snapshot) as day_target
    from public.journal_entries je
    where je.user_id = v_user_id
      and je.entry_date <= p_local_today
    group by je.entry_date
    having sum(je.vocab_count) >= max(je.target_snapshot)
  ) completed_days;

  if v_completed_dates is not null and array_length(v_completed_dates, 1) > 0 then
    v_last_completed := v_completed_dates[1];
    v_completed_today := (v_last_completed = p_local_today);

    -- Hitung current_streak: mulai dari hari ini jika sudah tercapai, atau dari kemarin (at-risk)
    if v_last_completed = p_local_today then
      v_check_date := p_local_today;
    elsif v_last_completed = (p_local_today - 1) then
      v_check_date := p_local_today - 1;
    else
      v_check_date := null;
    end if;

    if v_check_date is not null then
      while v_check_date = any(v_completed_dates) loop
        v_current_streak := v_current_streak + 1;
        v_check_date := v_check_date - 1;
      end loop;
    end if;

    -- Hitung longest_streak sepanjang riwayat menggunakan gap-and-island
    select coalesce(max(island_len), 0)
    into v_longest_streak
    from (
      select count(*)::integer as island_len
      from (
        select
          d,
          d - (row_number() over (order by d))::integer as grp
        from unnest(v_completed_dates) as t(d)
      ) grouped
      group by grp
    ) islands;
  end if;

  update public.profiles
  set
    current_streak = v_current_streak,
    longest_streak = v_longest_streak,
    last_completed_date = v_last_completed,
    updated_at = now()
  where id = v_user_id;

  return jsonb_build_object(
    'current_streak', v_current_streak,
    'longest_streak', v_longest_streak,
    'last_completed_date', v_last_completed,
    'completed_today', v_completed_today
  );
end;
$$;

grant execute on function public.recalculate_user_streak(date) to authenticated;
