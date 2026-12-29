# Guitarcadia companion app

The new app lives in this folder and runs alongside the original profile page at the repository root, which stays untouched until launch.

- `index.html`, `style.css`, `js/app.js`: the app (no build step; it loads supabase-js from a CDN).
- `js/config.js`: the Supabase project URL and publishable key. Both are public by design.
- `../supabase/migrations/`: database tables and access rules. Run each file once in the Supabase SQL Editor, in order.

Student data never goes in this repository. It lives in Supabase behind the login.
