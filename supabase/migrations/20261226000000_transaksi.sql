-- Rapikas: satu tabel transaksi, setiap pengguna hanya bisa membuka datanya sendiri.
create table public.transaksi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jumlah bigint not null check (jumlah > 0 and jumlah <= 9007199254740991), -- rupiah bulat
  jenis text not null check (jenis in ('masuk', 'keluar', 'pindah')),
  kategori text not null check (char_length(kategori) <= 40),
  tanggal date not null,
  pihak text not null default '' check (char_length(pihak) <= 120),
  referensi text not null default '' check (char_length(referensi) <= 80),
  catatan text not null default '' check (char_length(catatan) <= 200),
  dibuat timestamptz not null default now()
);

create index transaksi_user_tanggal on public.transaksi (user_id, tanggal desc);

alter table public.transaksi enable row level security;

create policy "Pengguna mengelola transaksinya sendiri" on public.transaksi
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.transaksi from anon, authenticated;
grant select, insert, update, delete on public.transaksi to authenticated;
