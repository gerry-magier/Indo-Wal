/**
 * Blue Whale Challenge – backend configuration.
 *
 * Leave supabaseUrl / anonKey empty and the quiz runs in local-only mode
 * (nothing is sent anywhere). Fill them in after setting up the Supabase
 * project as described in docs/blue-whale-challenge.md.
 *
 * The anon key is a PUBLIC key by design: it can only call the four quiz
 * functions the database grants to the "anon" role. Never put the
 * service_role key here.
 */
export const CONFIG = {
  supabaseUrl: '', // e.g. 'https://abcdefghijklmnop.supabase.co'
  anonKey: '',
  // true = answers are only stored after the visitor accepted
  // "Analytics / statistics" in the cookie banner (see docs, privacy section)
  requireConsent: true
};
