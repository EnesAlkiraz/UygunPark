-- Sahte demo katalog. Gerçek kişi, kupon veya anahtar yok.

insert into public.rewards (id, title, token_cost, stock, active)
values
  ('a0000000-0000-4000-8000-000000000001', 'Demo içecek', 3, 20, true),
  ('a0000000-0000-4000-8000-000000000002', 'Demo market çeki', 5, 10, true)
on conflict (id) do nothing;
