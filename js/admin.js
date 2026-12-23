document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const notice = document.querySelector("#notice");
  const formPanel = document.querySelector("#project-form-panel");
  const form = document.querySelector("#project-form");

  if (!client) {
    showNotice("Configure Supabase dans js/supabase.js avant d'utiliser l'administration.", true);
    document.querySelector("#admin-project-list").innerHTML = "";
    return;
  }

  const { data: { session } } = await client.auth.getSession();
  if (!session) {
    window.location.href = "login.html";
    return;
  }

  const { data: isAdmin, error: adminCheckError } = await client.rpc("is_senix_admin");
  if (adminCheckError || isAdmin !== true) {
    await client.auth.signOut();
    window.location.href = "login.html";
    return;
  }

  document.querySelector("#logout-button").addEventListener("click", async () => {
    await client.auth.signOut();
    window.location.href = "login.html";
  });
  document.querySelector("#new-project-button").addEventListener("click", () => openForm());
  document.querySelector("#cancel-form").addEventListener("click", () => { formPanel.hidden = true; });
  form.addEventListener("submit", saveProject);
  await loadAdminProjects();

  function showNotice(message, isError=false) {
    notice.textContent = message;
    notice.classList.toggle("error", isError);
  }

  function openForm(project=null) {
    form.reset();
    document.querySelector("#project-id").value = project?.id || "";
    document.querySelector("#form-title").textContent = project ? "Modifier le projet" : "Ajouter un projet";
    document.querySelector("#title").value = project?.title || "";
    document.querySelector("#category").value = project?.category || "Design web";
    document.querySelector("#description").value = project?.description || "";
    document.querySelector("#technologies").value = (project?.technologies || []).join(", ");
    document.querySelector("#status").value = project?.status || "Terminé";
    document.querySelector("#project-url").value = project?.project_url || "";
    document.querySelector("#published").checked = project ? project.published : true;
    formPanel.hidden = false;
    formPanel.scrollIntoView({behavior:"smooth",block:"start"});
  }

  async function loadAdminProjects() {
    const list = document.querySelector("#admin-project-list");
    const { data, error } = await client.from("projects").select("*").order("created_at",{ascending:false});
    if (error) {
      list.innerHTML = "";
      showNotice("Impossible de charger les projets. Vérifie les règles SQL Supabase.", true);
      return;
    }
    document.querySelector("#project-total").textContent = data.length + " projet(s)";
    if (!data.length) {
      list.innerHTML = '<p class="loading-text">Aucun projet pour le moment. Tu peux ajouter ta première réalisation.</p>';
      return;
    }
    list.innerHTML = data.map(p => {
      const title = escapeHTML(p.title);
      const image = p.image_url
        ? '<img class="admin-thumb" src="' + escapeHTML(p.image_url) + '" alt="">'
        : '<div class="admin-thumb admin-thumb-empty">✳</div>';
      return '<article class="admin-project">' + image + '<div><h3>' + title + '</h3><p>' +
        escapeHTML(p.category || "Projet") + ' · ' + escapeHTML(p.status || "Terminé") + ' · ' + (p.published ? "Publié" : "Brouillon") + '<br><span class="admin-tech-list">' + escapeHTML((p.technologies || []).join(" · ")) + '</span>' +
        '</p></div><div class="admin-project-actions"><button class="small-action" data-edit="' +
        p.id + '">Modifier</button><button class="small-action delete" data-delete="' +
        p.id + '">Supprimer</button></div></article>';
    }).join("");
    list.querySelectorAll("[data-edit]").forEach(button =>
      button.addEventListener("click", () => openForm(data.find(p => p.id === button.dataset.edit)))
    );
    list.querySelectorAll("[data-delete]").forEach(button =>
      button.addEventListener("click", () => deleteProject(button.dataset.delete))
    );
  }

  async function saveProject(event) {
    event.preventDefault();
    const button = document.querySelector("#save-project");
    button.disabled = true;
    button.textContent = "Enregistrement...";
    try {
      const id = document.querySelector("#project-id").value;
      const payload = {
        title: document.querySelector("#title").value.trim(),
        category: document.querySelector("#category").value,
        description: document.querySelector("#description").value.trim(),
        technologies: document.querySelector("#technologies").value.split(",").map(item => item.trim()).filter(Boolean).slice(0, 12),
        status: document.querySelector("#status").value,
        project_url: document.querySelector("#project-url").value.trim() || null,
        published: document.querySelector("#published").checked
      };
      if (payload.project_url) {
        let demoUrl;
        try { demoUrl = new URL(payload.project_url); } catch { throw new Error("Le lien de démonstration n'est pas une adresse valide."); }
        if (!["https:", "http:"].includes(demoUrl.protocol)) throw new Error("Le lien doit commencer par https:// ou http://.");
        payload.project_url = demoUrl.href;
      }
      const file = document.querySelector("#image").files[0];
      if (file) {
        const allowedImageTypes = ["image/png", "image/jpeg", "image/webp"];
        if (!allowedImageTypes.includes(file.type)) {
          throw new Error("Format d'image non accepté. Choisis une image PNG, JPG ou WEBP.");
        }
        if (file.size > 5 * 1024 * 1024) throw new Error("L'image doit faire moins de 5 Mo.");
        const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]/g,"-");
        const path = Date.now() + "-" + safeName;
        const { error: uploadError } = await client.storage.from("project-images").upload(
          path, file, {upsert:false,contentType:file.type}
        );
        if (uploadError) throw uploadError;
        payload.image_url = client.storage.from("project-images").getPublicUrl(path).data.publicUrl;
        payload.image_path = path;
      }
      const result = id
        ? await client.from("projects").update(payload).eq("id",id)
        : await client.from("projects").insert(payload);
      if (result.error) throw result.error;
      showNotice(id ? "Projet mis à jour." : "Projet ajouté.");
      formPanel.hidden = true;
      form.reset();
      await loadAdminProjects();
    } catch(error) {
      showNotice(error.message || "Une erreur est survenue.", true);
    } finally {
      button.disabled = false;
      button.innerHTML = 'Enregistrer le projet <span>↗</span>';
    }
  }

  async function deleteProject(id) {
    if (!window.confirm("Supprimer définitivement ce projet ?")) return;
    const { error } = await client.from("projects").delete().eq("id",id);
    if (error) {
      showNotice("Suppression impossible : " + error.message, true);
      return;
    }
    showNotice("Projet supprimé.");
    await loadAdminProjects();
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    }[c]));
  }
});