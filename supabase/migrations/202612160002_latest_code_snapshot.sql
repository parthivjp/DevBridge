delete from public.code_snapshots older
using public.code_snapshots newer
where older.session_id = newer.session_id
  and (
    older.created_at < newer.created_at
    or (older.created_at = newer.created_at and older.id < newer.id)
  );

create unique index if not exists code_snapshots_one_per_session_idx
  on public.code_snapshots(session_id);
