// Configuration publique du projet Supabase SENIX STUDIO.
// La clé publishable est destinée au navigateur. Ne jamais y placer une clé secret/service_role.
window.SUPABASE_URL = "https://lxncqinxbcboaiwzdwsi.supabase.co";
window.SUPABASE_ANON_KEY = "sb_publishable_qo4l6WL3Z0o5lMxJMdwizw_tQvI09cO";
window.supabaseClient = null;

if (window.supabase && window.SUPABASE_URL.startsWith("https://") && window.SUPABASE_ANON_KEY.startsWith("sb_publishable_")) {
  window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
}
