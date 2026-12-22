document.addEventListener("DOMContentLoaded", async () => {
  const form = document.querySelector("#login-form");
  const message = document.querySelector("#form-message");
  if (!window.supabaseClient) { message.textContent = "Configure d'abord l'URL et la clé publique Supabase dans js/supabase.js."; return; }
  const { data: { session } } = await window.supabaseClient.auth.getSession();
  if (session) { window.location.href = "dashboard.html"; return; }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true; button.textContent = "Connexion...";
    message.textContent = "";
    const { error } = await window.supabaseClient.auth.signInWithPassword({
      email: document.querySelector("#email").value.trim(),
      password: document.querySelector("#password").value
    });
    if (error) { message.textContent = "Connexion impossible. Vérifie tes identifiants."; button.disabled = false; button.innerHTML = 'Se connecter <span>↗</span>'; return; }
    window.location.href = "dashboard.html";
  });
});