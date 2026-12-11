create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create policy "Users can read their own roles"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()));

create index user_roles_user_id_idx on public.user_roles (user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  )
$$;

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  issuer text not null default '',
  topics text[] not null default '{}',
  date text not null default '',
  image_url text not null default '',
  url text not null default '',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select on public.certificates to anon, authenticated;
grant insert, update, delete on public.certificates to authenticated;
grant all on public.certificates to service_role;
alter table public.certificates enable row level security;

create policy "Anyone can view certificates"
on public.certificates for select to anon, authenticated
using (true);

create policy "Admins can add certificates"
on public.certificates for insert to authenticated
with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can edit certificates"
on public.certificates for update to authenticated
using ((select public.has_role((select auth.uid()), 'admin')))
with check ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can delete certificates"
on public.certificates for delete to authenticated
using ((select public.has_role((select auth.uid()), 'admin')));

create index certificates_position_idx on public.certificates (position, created_at);

create policy "Admins can read certificate files"
on storage.objects for select to authenticated
using (bucket_id = 'certificate-files' and (select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can upload certificate files"
on storage.objects for insert to authenticated
with check (bucket_id = 'certificate-files' and (select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can replace certificate files"
on storage.objects for update to authenticated
using (bucket_id = 'certificate-files' and (select public.has_role((select auth.uid()), 'admin')))
with check (bucket_id = 'certificate-files' and (select public.has_role((select auth.uid()), 'admin')));

create policy "Admins can delete certificate files"
on storage.objects for delete to authenticated
using (bucket_id = 'certificate-files' and (select public.has_role((select auth.uid()), 'admin')));

do $$
begin
  if exists (select 1 from pg_policies where roles && array['public', 'anon']::name[] and concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)has_role\(') then
    raise exception 'a policy that calls has_role still applies to anon';
  end if;
end $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_roles (user_id, role)
  values (new.id, case when lower(new.email) = 'abhinivesh437@gmail.com' then 'admin'::public.app_role else 'user'::public.app_role end)
  on conflict do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.certificates (title, issuer, topics, date, image_url, url, position) values
  ('Ansys Course Completion – Structural Dynamics', 'Ansys', ARRAY['Engineering']::text[], 'Nov 2026', '/__l5e/assets-v1/ed690d31-0f5b-492a-bfd2-d69aabd3fbad/cert-ansys-structural-dynamics.jpg', '/__l5e/assets-v1/9b60cf94-f1e8-417a-a54f-90ffd95a6a99/cert-ansys-structural-dynamics.pdf', 0),
  ('International Hackathon 5.0 – Round 1 Participation', 'KIT – KalaignarKarunanidhi Institute of Technology', ARRAY['Hackathons']::text[], 'Nov 2026', '/__l5e/assets-v1/43b38494-7107-4501-b69e-efdf90e6309a/cert-international-hackathon-5.jpg', '/__l5e/assets-v1/02b4ae7e-771b-4f86-93a6-ba97e28f4986/cert-international-hackathon-5.pdf', 10),
  ('From Problem Statement to AI Solution – Build with Adaption (Pre-Hackathon Workshop)', 'ECLearnix EdTech LLC', ARRAY['AI & ML', 'Hackathons']::text[], 'Nov 2026', '/__l5e/assets-v1/2ad9dac4-16d5-4818-af63-840f7345a9bd/cert-adaption-ai-workshop.jpg', '/__l5e/assets-v1/669e1e4e-9e08-437d-a483-3e26e0cae5c3/cert-adaption-ai-workshop.pdf', 20),
  ('AI Fundamentals: Foundations for Understanding AI', 'IBM SkillsBuild', ARRAY['AI & ML']::text[], 'Nov 2026', '/__l5e/assets-v1/721a6b61-a910-4c1c-9745-47386e5920dc/cert-ibm-ai-fundamentals.jpg', '/__l5e/assets-v1/04bbd095-6fbb-417d-b59a-5d97a96934fa/cert-ibm-ai-fundamentals.pdf', 30),
  ('MATLAB Onramp', 'MathWorks', ARRAY['Programming & Tools']::text[], 'Nov 2026', '/__l5e/assets-v1/e0062fa9-152f-44c4-8120-73864aceca66/cert-matlab-onramp.jpg', '/__l5e/assets-v1/c19de05f-cce7-4ba4-8c4a-d85aa0bd7694/cert-matlab-onramp.pdf', 40),
  ('Gemini Certified Student', 'Google for Education', ARRAY['AI & ML']::text[], 'Nov 2026', '/__l5e/assets-v1/2537b137-7f0a-42ce-9794-5a441e4dd842/cert-gemini-certified-student.jpg', '/__l5e/assets-v1/cee706cd-72dd-4123-9552-8b619ba223e9/cert-gemini-certified-student.pdf', 50),
  ('Hands-Only CPR Participation Certificate', 'American Heart Association', ARRAY['Health & Safety']::text[], 'Oct 2026', '/__l5e/assets-v1/255cd69d-d76f-4369-834f-865c6c667d38/cert-hands-only-cpr.jpg', '/__l5e/assets-v1/0caa7e90-5663-4a0a-a7a8-537778f25965/cert-hands-only-cpr.pdf', 60),
  ('Smart India Hackathon 2026 – Internal Hackathon Participation', 'KPR Institute of Engineering and Technology', ARRAY['Hackathons']::text[], 'Sep 2026', '/__l5e/assets-v1/967dec35-a7e6-4125-a91b-3057cdcbe3c2/cert-sih-internal-hackathon.jpg', '/__l5e/assets-v1/cad3d9ac-1ce0-41f0-ba20-5f18b907937f/cert-sih-internal-hackathon.pdf', 70),
  ('Integrated Circuits & Biomedical Innovations – Webinar Participation', 'EduCare Taiwan', ARRAY['Engineering']::text[], 'Nov 2026', '/__l5e/assets-v1/d61865aa-7712-4eaa-8c3b-ae836fead909/cert-educare-taiwan-webinar.jpg', '/__l5e/assets-v1/bd688fa0-957a-45c7-943e-3a82a976fbd8/cert-educare-taiwan-webinar.pdf', 80),
  ('Dr. Kalam Young Achiever Award 2026', 'World Youth Federation', ARRAY['Awards']::text[], 'Sep 2026', '/__l5e/assets-v1/034e4276-1993-4bd1-aaa3-1a8e5cf50edb/cert-dr-kalam-young-achiever.jpg', '/__l5e/assets-v1/98bfba8d-38f0-497e-8732-d0d03d007100/cert-dr-kalam-young-achiever.pdf', 90),
  ('Smart Move Hackathon – Participation', 'KIT – KalaignarKarunanidhi Institute of Technology', ARRAY['Hackathons']::text[], 'Sep 2026', '/__l5e/assets-v1/1ca0adfd-6939-4cfd-9446-e75d0ef3853b/cert-smart-move-hackathon.jpg', '/__l5e/assets-v1/1ca0adfd-6939-4cfd-9446-e75d0ef3853b/cert-smart-move-hackathon.jpg', 100),
  ('Project Expo – Coconut Shell Toy & DIY Waste Bulb', 'KPR Institute of Engineering and Technology', ARRAY['Projects & Expos']::text[], 'Sep 2026', '/__l5e/assets-v1/4c9791e0-0a4c-4bfa-8260-b67c43ae89ba/cert-project-expo-kpriet.jpg', '/__l5e/assets-v1/3e33659e-1a1a-4be1-8f00-9e7ea6d57129/cert-project-expo-kpriet.pdf', 110),
  ('Hack an AI Agent Live (When AI Trusts AI) – Webinar', '', ARRAY['AI & ML']::text[], 'Sep 2026', '/__l5e/assets-v1/a73fe8b8-4485-44c0-ba52-ec9c8af93f85/cert-ai-agent-webinar.jpg', '/__l5e/assets-v1/99d33702-da27-4b9c-9ade-8c7499db6cbd/cert-ai-agent-webinar.pdf', 120),
  ('Ansys Course Completion – 3D Conduction', 'Ansys', ARRAY['Engineering']::text[], 'Nov 2026', '/__l5e/assets-v1/15884ddf-5908-48bf-aeeb-41089e491679/cert-ansys-3d-conduction.jpg', '/__l5e/assets-v1/7de85062-278b-4a37-9e9c-5e8bb9a9f86e/cert-ansys-3d-conduction.pdf', 130);