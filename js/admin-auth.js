document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const form = document.querySelector("#login-form");
  const message = document.querySelector("#form-message");

  if (!client) {
    message.textContent = "Configure d'abord l'URL et la clé publique Supabase dans js/supabase.js.";
    return;
  }

  async function hasAdminAccess() {
    const { data, error } = await client.rpc("is_senix_admin");
    return !error && data === true;
  }

  const { data: { session } } = await client.auth.getSession();
  if (session) {
    if (await hasAdminAccess()) {
      window.location.href = "dashboard.html";
      return;
    }
    await client.auth.signOut();
    message.textContent = "Ce compte ne possède pas les droits d'administration de SENIX STUDIO.";
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    button.textContent = "Connexion...";
    message.textContent = "";

    const { error } = await client.auth.signInWithPassword({
      email: document.querySelector("#email").value.trim(),
      password: document.querySelector("#password").value
    });

    if (error) {
      message.textContent = "Connexion impossible. Vérifie tes identifiants.";
      button.disabled = false;
      button.innerHTML = 'Se connecter <span>↗</span>';
      return;
    }

    if (!(await hasAdminAccess())) {
      await client.auth.signOut();
      message.textContent = "Ce compte ne possède pas les droits d'administration de SENIX STUDIO.";
      button.disabled = false;
      button.innerHTML = 'Se connecter <span>↗</span>';
      return;
    }

    window.location.href = "dashboard.html";
  });
});