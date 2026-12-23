document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const form = document.querySelector("#login-form");
  const message = document.querySelector("#form-message");
  const button = form?.querySelector('button[type="submit"]');

  if (!client) {
    message.textContent = "Supabase n'est pas configuré. Vérifie js/supabase.js.";
    return;
  }

  async function hasAdminAccess() {
    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) return false;
    const { data, error } = await client.rpc("is_senix_admin");
    return !error && data === true;
  }

  try {
    const { data: sessionData, error } = await client.auth.getSession();
    if (error) throw error;
    if (sessionData.session) {
      if (await hasAdminAccess()) {
        window.location.replace("dashboard.html");
        return;
      }
      await client.auth.signOut();
      message.textContent = "Ce compte ne possède pas les droits d'administration de SENIX STUDIO.";
    }
  } catch (error) {
    console.error("Login session check:", error);
    message.textContent = "Impossible de vérifier la session. Réessaie.";
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    button.disabled = true;
    button.textContent = "Connexion…";
    message.textContent = "";

    try {
      const { error } = await client.auth.signInWithPassword({
        email: document.querySelector("#email").value.trim(),
        password: document.querySelector("#password").value
      });

      if (error) {
        message.textContent = "Connexion impossible. Vérifie tes identifiants.";
        return;
      }

      if (!(await hasAdminAccess())) {
        await client.auth.signOut();
        message.textContent = "Ce compte ne possède pas les droits d'administration de SENIX STUDIO.";
        return;
      }

      window.location.replace("dashboard.html");
    } catch (error) {
      console.error("Login error:", error);
      message.textContent = "Une erreur inattendue est survenue. Réessaie.";
    } finally {
      button.disabled = false;
      button.innerHTML = 'Se connecter <span>↗</span>';
    }
  });
});
