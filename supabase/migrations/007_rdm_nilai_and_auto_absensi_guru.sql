-- =============================================================================
-- MIGRASI 007: FORMAT RDM KURIKULUM MERDEKA (public.nilai),
--              OTOMATISASI absensi_guru DARI jurnal_mengajar,
--              PEMBATASAN RLS absensi_guru (4 ROLE), & AKSES BACA SELURUH JADWAL
-- Aman dijalankan ulang (idempotent)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- A. UPGRADE public.nilai -> RDM KURIKULUM MERDEKA (nilai_lm JSONB + nilai_sas)
-- -----------------------------------------------------------------------------
alter table public.nilai
  alter column nilai_akhir drop expression if exists;

alter table public.nilai
  alter column nilai_akhir set default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'nilai_akhir_range_check'
      and conrelid = 'public.nilai'::regclass
  ) then
    alter table public.nilai
      add constraint nilai_akhir_range_check
      check (nilai_akhir between 0 and 100);
  end if;
end $$;

alter table public.nilai
  add column if not exists nilai_lm jsonb not null default '[]'::jsonb;

alter table public.nilai
  add column if not exists nilai_sas numeric(5,2);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'nilai_sas_range_check'
      and conrelid = 'public.nilai'::regclass
  ) then
    alter table public.nilai
      add constraint nilai_sas_range_check
      check (nilai_sas is null or (nilai_sas between 0 and 100));
  end if;
end $$;

-- Backfill baris lama (tugas/uts/uas -> nilai_lm & nilai_sas) bila masih kosong
update public.nilai
set
  nilai_sas = coalesce(nilai_sas, uas),
  nilai_lm = jsonb_build_array(
    jsonb_build_object('id', 'lm-1', 'kode', 'LM 1', 'nama', 'Lingkup Materi 1', 'nilai', tugas),
    jsonb_build_object('id', 'lm-2', 'kode', 'LM 2', 'nama', 'Lingkup Materi 2', 'nilai', uts)
  )
where (nilai_lm is null or nilai_lm = '[]'::jsonb)
  and (coalesce(tugas, 0) > 0 or coalesce(uts, 0) > 0 or coalesce(uas, 0) > 0);

-- -----------------------------------------------------------------------------
-- B. HELPER MULTI-MAPEL UNTUK RLS public.nilai
--    Guru boleh mengakses mapel jika cocok dengan salah satu token koma di
--    pengguna.mapel_ampu ATAU tercatat pada public.jadwal miliknya.
-- -----------------------------------------------------------------------------
create or replace function private.can_teacher_access_mapel(target_mapel text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    nullif(trim(coalesce(target_mapel, '')), '') is not null
    and exists (
      select 1
      from public.pengguna p
      left join public.guru g on g.id = p.guru_id
      where p.id = (select auth.uid())
        and p.is_active = true
        and (
          exists (
            select 1
            from unnest(string_to_array(coalesce(p.mapel_ampu, ''), ',')) as token
            where lower(trim(token)) = lower(trim(target_mapel))
              and trim(token) <> ''
          )
          or exists (
            select 1
            from public.jadwal j
            where lower(trim(j.mapel)) = lower(trim(target_mapel))
              and (
                (g.nama is not null and lower(trim(j.guru_nama)) = lower(trim(g.nama)))
                or lower(trim(j.guru_nama)) = lower(trim(p.nama))
              )
          )
        )
    );
$$;

revoke all on function private.can_teacher_access_mapel(text) from public, anon;
grant execute on function private.can_teacher_access_mapel(text) to authenticated, service_role;

drop policy if exists "nilai_select_scoped" on public.nilai;
create policy "nilai_select_scoped"
  on public.nilai for select to authenticated
  using (
    private.has_any_role(array['admin', 'kepsek', 'waka_kurikulum', 'waka_kesiswaan'])
    or private.is_wali_kelas_of_siswa(siswa_id)
    or (
      private.has_any_role(array['guru'])
      and private.can_teacher_access_mapel(mapel)
    )
  );

drop policy if exists "nilai_insert_scoped" on public.nilai;
create policy "nilai_insert_scoped"
  on public.nilai for insert to authenticated
  with check (
    private.has_any_role(array['admin', 'waka_kurikulum'])
    or private.is_wali_kelas_of_siswa(siswa_id)
    or (
      private.has_any_role(array['guru'])
      and private.can_teacher_access_mapel(mapel)
    )
  );

drop policy if exists "nilai_update_scoped" on public.nilai;
create policy "nilai_update_scoped"
  on public.nilai for update to authenticated
  using (
    private.has_any_role(array['admin', 'waka_kurikulum'])
    or private.is_wali_kelas_of_siswa(siswa_id)
    or (
      private.has_any_role(array['guru'])
      and private.can_teacher_access_mapel(mapel)
    )
  )
  with check (
    private.has_any_role(array['admin', 'waka_kurikulum'])
    or private.is_wali_kelas_of_siswa(siswa_id)
    or (
      private.has_any_role(array['guru'])
      and private.can_teacher_access_mapel(mapel)
    )
  );

drop policy if exists "nilai_delete_scoped" on public.nilai;
create policy "nilai_delete_scoped"
  on public.nilai for delete to authenticated
  using (
    private.has_any_role(array['admin', 'waka_kurikulum'])
    or private.is_wali_kelas_of_siswa(siswa_id)
    or (
      private.has_any_role(array['guru'])
      and private.can_teacher_access_mapel(mapel)
    )
  );

-- -----------------------------------------------------------------------------
-- C. TRIGGER OTOMATIS absensi_guru DARI jurnal_mengajar + RLS KETAT 4 ROLE
-- -----------------------------------------------------------------------------
create or replace function private.auto_record_absensi_guru_from_jurnal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_guru_id bigint;
  v_jam_wib text;
begin
  v_guru_id := coalesce(
    new.guru_id,
    (
      select g.id
      from public.guru g
      where lower(trim(g.nama)) = lower(trim(new.guru_nama))
      limit 1
    )
  );

  if v_guru_id is null then
    return new;
  end if;

  v_jam_wib := to_char(timezone('Asia/Jakarta', now()), 'HH24:MI');

  insert into public.absensi_guru (
    tanggal,
    guru_id,
    jam_masuk,
    status,
    keterangan,
    created_by
  )
  values (
    new.tanggal,
    v_guru_id,
    v_jam_wib,
    'Hadir',
    'Otomatis dari Jurnal Mengajar (' || new.mapel || ')',
    new.created_by
  )
  on conflict (tanggal, guru_id) do update
  set
    status = 'Hadir',
    jam_masuk = case
      when nullif(trim(public.absensi_guru.jam_masuk), '') is not null
        then public.absensi_guru.jam_masuk
      else excluded.jam_masuk
    end,
    keterangan = case
      when nullif(trim(public.absensi_guru.keterangan), '') is not null
        then public.absensi_guru.keterangan
      else excluded.keterangan
    end;

  return new;
end;
$$;

revoke all on function private.auto_record_absensi_guru_from_jurnal() from public, anon, authenticated;

drop trigger if exists trg_jurnal_auto_absensi_guru on public.jurnal_mengajar;
create trigger trg_jurnal_auto_absensi_guru
  after insert or update on public.jurnal_mengajar
  for each row execute function private.auto_record_absensi_guru_from_jurnal();

-- Batasi akses baca/tulis Rekap Kehadiran Guru hanya untuk 4 role pimpinan/TU
drop policy if exists "absensi_guru_select_active" on public.absensi_guru;
drop policy if exists "absensi_guru_select_privileged" on public.absensi_guru;
create policy "absensi_guru_select_privileged"
  on public.absensi_guru for select to authenticated
  using (private.has_any_role(array['admin', 'kepsek', 'waka_kurikulum', 'waka_kesiswaan']));

drop policy if exists "absensi_guru_insert_scoped" on public.absensi_guru;
drop policy if exists "absensi_guru_insert_privileged" on public.absensi_guru;
create policy "absensi_guru_insert_privileged"
  on public.absensi_guru for insert to authenticated
  with check (private.has_any_role(array['admin', 'waka_kurikulum', 'waka_kesiswaan']));

drop policy if exists "absensi_guru_update_scoped" on public.absensi_guru;
drop policy if exists "absensi_guru_update_privileged" on public.absensi_guru;
create policy "absensi_guru_update_privileged"
  on public.absensi_guru for update to authenticated
  using (private.has_any_role(array['admin', 'waka_kurikulum', 'waka_kesiswaan']))
  with check (private.has_any_role(array['admin', 'waka_kurikulum', 'waka_kesiswaan']));

drop policy if exists "absensi_guru_delete_authorized" on public.absensi_guru;
create policy "absensi_guru_delete_authorized"
  on public.absensi_guru for delete to authenticated
  using (private.has_any_role(array['admin', 'waka_kurikulum']));

-- -----------------------------------------------------------------------------
-- D. BUKA AKSES BACA SELURUH JADWAL (TAB "SELURUH JADWAL" X.1–XII.3)
-- -----------------------------------------------------------------------------
drop policy if exists "jadwal_select_scoped" on public.jadwal;
create policy "jadwal_select_scoped"
  on public.jadwal for select to authenticated
  using (private.current_user_role() is not null);
