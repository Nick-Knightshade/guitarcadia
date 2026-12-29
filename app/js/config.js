// Public connection details for the Guitarcadia Supabase project.
// Both values are designed to be public: the database's access rules
// (supabase/migrations) decide what each signed-in person can see.
// Never put a "secret" or "service_role" key in this file.
export const SUPABASE_URL = 'https://tgxhskhycztihjafgglf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_mi5-quv3LFDuIqHM1YUZhg_dcz1rS5e';

// Old static assets (logo, icons, avatars) still live at the repository root.
export const ASSET_ROOT = '../';

// TEST MODE: true = run on sample data kept in this browser (no logins needed).
// Flip to false once Supabase and Google sign-in are set up.
export const TEST_MODE = true;
