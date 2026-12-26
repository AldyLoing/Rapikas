-- Bank atau dompet yang dipakai, misalnya Danamon, BNI, atau ShopeePay.
alter table public.transaksi add column if not exists sumber text not null default '' check (char_length(sumber) <= 40);
