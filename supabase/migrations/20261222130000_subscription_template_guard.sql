-- Server-enforced template entitlements for resume writes.
create or replace function public.enforce_resume_template_entitlement()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  required_tier text;
  current_tier text := 'free';
  template_id text;
begin
  if auth.uid() is null or auth.uid() <> new.user_id then
    raise exception 'Authenticated resume owner required' using errcode = '42501';
  end if;
  template_id := coalesce(new.template, 'atlas');
  select min_tier into required_tier
  from (values
    ('atlas','free'),('meridian','free'),('vertex','free'),('folio','free'),('mono','free'),('column','free'),
    ('nova','pro'),('horizon','pro'),('slate','pro'),('swiss','pro'),('elevate','pro'),('techpro','pro'),('editorial','pro'),('verdant','pro'),('clarity','pro'),
    ('monarch','premium'),('prestige','premium'),('canvas','premium'),('global','premium'),('vogue','premium'),('prism','premium'),('sterling','premium'),('scholar','premium'),('impact','premium')
  ) as catalog(id,min_tier) where id=template_id;
  if required_tier is null then
    raise exception 'Unknown resume template' using errcode = '22023';
  end if;
  select tier into current_tier from public.user_subscriptions
  where user_id = auth.uid() and status in ('authenticated','active')
    and (current_end is null or current_end > now())
  order by updated_at desc limit 1;
  if (case current_tier when 'premium' then 2 when 'pro' then 1 else 0 end)
     < (case required_tier when 'premium' then 2 when 'pro' then 1 else 0 end) then
    raise exception 'Upgrade required for this resume template' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists resumes_template_entitlement_guard on public.resumes;
create trigger resumes_template_entitlement_guard
before insert or update of template, user_id on public.resumes
for each row execute function public.enforce_resume_template_entitlement();
