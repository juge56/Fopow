-- How a post's photo or video sits in its card, chosen when posting:
-- {"w":720,"h":1280,"fx":0.5,"fy":0.4,"fit":false}
--   w,h   the media's own size (to work out the crop)
--   fx,fy which part stays in view when it fills the card (0 = left/top, 1 = right/bottom)
--   fit   true to show the whole thing with bars instead of filling the card
alter table public.posts add column frame jsonb;
