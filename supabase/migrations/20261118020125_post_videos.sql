-- Posts can carry a video (public URL in the media bucket); `image` stays as its poster frame when there is one.
alter table public.posts add column video text;
-- Allow phone-length clips: 50 MB is the largest single upload on Supabase's free plan.
update storage.buckets set file_size_limit = 52428800 where id = 'media';
