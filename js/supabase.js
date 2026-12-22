// Remplace ces deux valeurs par les informations publiques de ton projet Supabase.
// Ne place JAMAIS une clé "service_role" dans le navigateur.
window.SUPABASE_URL = "https://TON-PROJET.supabase.co";
window.SUPABASE_ANON_KEY = "TA_CLE_PUBLIQUE_ANON";
window.supabaseClient = null;

if (window.supabase && window.SUPABASE_URL.startsWith("https://") && !window.SUPABASE_URL.includes("TON-PROJET") && !window.SUPABASE_ANON_KEY.includes("TA_CLE")) {
  window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
}