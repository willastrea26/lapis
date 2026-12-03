/* Lapis: connection to Supabase.
   Paste the two values from Supabase (the Connect button at the top of the dashboard, or Project Settings → API Keys)
   between the quote marks, then save this file and reload Lapis.

   Only these two belong here. They are designed to sit inside the app.
   Never put the secret key (service_role) or the database password in this file. */
window.LAPIS_CONFIG = {
  supabaseUrl: '',  // Project URL, like https://abcdefgh.supabase.co
  supabaseKey: '',  // Publishable key, starting sb_publishable_ (or the older "anon public" key)
};
