-- Rincian struk: tempat, barang, pajak, cara bayar, dan lain-lain. Aturan akses tabel yang sudah ada otomatis berlaku.
alter table public.transaksi add column if not exists rincian jsonb
  check (rincian is null or (jsonb_typeof(rincian) = 'object' and octet_length(rincian::text) <= 50000));
