-- Self-test fixtures for orphans.sql, run in a scratch database only.
-- Composite foreign keys with columns declared in a DIFFERENT order than the
-- parent's key, MATCH SIMPLE and MATCH FULL, with partially-null rows.
-- Orphans are planted with triggers off (session_replication_role, superuser,
-- scratch database only) so orphans.sql must find them by itself.
\set ON_ERROR_STOP on
SET client_min_messages = warning;
CREATE TABLE public.p (a int, b int, PRIMARY KEY (a, b));
INSERT INTO public.p VALUES (1, 2), (3, 4);
-- FK (y, x) -> p (b, a): pairs y->b and x->a; an attnum-ordered pairing would mispair them.
CREATE TABLE public.c_simple (id int PRIMARY KEY, x int, y int,
  CONSTRAINT c_simple_fk FOREIGN KEY (y, x) REFERENCES public.p (b, a) MATCH SIMPLE);
CREATE TABLE public.c_full (id int PRIMARY KEY, x int, y int,
  CONSTRAINT c_full_fk FOREIGN KEY (y, x) REFERENCES public.p (b, a) MATCH FULL);
INSERT INTO public.c_simple VALUES (1, 1, 2), (2, NULL, 2), (3, NULL, NULL);   -- valid; partial null is unchecked under SIMPLE
INSERT INTO public.c_full VALUES (1, 3, 4), (2, NULL, NULL);                  -- valid
