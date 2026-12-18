-- Sahte demo katalog. Gerçek kişi, kupon veya anahtar yok.

insert into public.rewards (id, title, token_cost, stock, active, valid_until)
values
  (
    'b1000000-0000-4000-8000-000000000001',
    'Akaryakıt kuponu (50 TL)',
    8,
    3,
    true,
    pg_catalog.now() + interval '365 days'
  ),
  (
    'b1000000-0000-4000-8000-000000000002',
    'Yemeksepeti kuponu (75 TL)',
    6,
    3,
    true,
    pg_catalog.now() + interval '365 days'
  ),
  (
    'b1000000-0000-4000-8000-000000000003',
    'Spotify Premium (1 ay)',
    10,
    2,
    true,
    pg_catalog.now() + interval '365 days'
  )
on conflict (id) do nothing;