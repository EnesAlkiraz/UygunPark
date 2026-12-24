-- Ödül kataloğu: 1 jeton = 10 TL.

update public.rewards
set
  title = 'Akaryakıt kuponu (1000 TL)',
  token_cost = 100
where id = 'b1000000-0000-4000-8000-000000000001';

update public.rewards
set
  title = 'Yemeksepeti kuponu (200 TL)',
  token_cost = 20
where id = 'b1000000-0000-4000-8000-000000000002';

update public.rewards
set
  title = 'Spotify Premium (1 ay, 100 TL)',
  token_cost = 10
where id = 'b1000000-0000-4000-8000-000000000003';
