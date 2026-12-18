insert into public.universities values ('uog','University of Greenwich') on conflict do nothing;
insert into public.domains values ('gre.ac.uk','uog') on conflict do nothing;
insert into public.campuses values ('greenwich','uog','Greenwich Campus','Europe/London') on conflict do nothing;
insert into public.facilities values
  ('library','greenwich','Stockwell Street Library','https://libcal.gre.ac.uk/hours'),
  ('dreadnought','greenwich','Dreadnought Building','https://www.gre.ac.uk/contact'),
  ('king','greenwich','King William Building','https://www.gre.ac.uk/__data/assets/pdf_file/0033/348657/greenwich-campus-map.pdf'),
  ('anne','greenwich','Queen Anne Court','https://www.gre.ac.uk/__data/assets/pdf_file/0033/348657/greenwich-campus-map.pdf')
on conflict do nothing;
