-- Sign-up no longer requires email confirmation, so an address on an account
-- does not prove ownership. Email invitations are accepted only with their token.
drop function if exists public.claim_invites();
