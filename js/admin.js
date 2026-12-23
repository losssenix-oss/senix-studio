document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const $ = selector => document.querySelector(selector);
  const notice = $("#notice"), formPanel = $("#project-form-panel"), form = $("#project-form");
  let projects = [], activeFilter = "all";
  if (!client) { showNotice("Configure Supabase dans js/supabase.js avant d'utiliser l'administration.", true); $("#admin-project-list").innerHTML = ""; return; }
  const { data: { session } } = await client.auth.getSession();
  if (!session) { window.location.href = "login.html"; return; }
  const { data: isAdmin, error: adminCheckError } = await client.rpc("is_senix_admin");
  if (adminCheckError || isAdmin !== true) { await client.auth.signOut(); window.location.href = "login.html"; return; }

  $("#logout-button").addEventListener("click", async () => { await client.auth.signOut(); window.location.href = "login.html"; });
  $("#new-project-button").addEventListener("click", () => openForm());
  $("#cancel-form").addEventListener("click", () => { formPanel.hidden = true; });
  $("#delivery-type").addEventListener("change", updateDeliveryFields);
  form.addEventListener("submit", saveProject);
  document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(item => item.classList.toggle("active", item === button));
    renderProjects();
  }));
  await loadAdminProjects();

  function showNotice(message, isError = false) { notice.textContent = message; notice.classList.toggle("error", isError); }
  function updateDeliveryFields() {
    const type = $("#delivery-type").value, hasFile = Boolean($("#current-file").dataset.path);
    $("#online-fields").hidden = type !== "online";
    $("#download-fields").hidden = type !== "download";
    $("#project-url").required = type === "online";
    $("#download-file").required = type === "download" && !hasFile;
    $("#file-required-mark").textContent = hasFile ? "(facultatif si tu conserves le fichier actuel)" : "*";
  }
  function openForm(project = null) {
    form.reset();
    $("#project-id").value = project?.id || "";
    $("#form-title").textContent = project ? "Modifier le projet" : "Ajouter un projet";
    $("#title").value = project?.title || "";
    $("#category").value = project?.category || "Design web";
    $("#description").value = project?.description || "";
    $("#technologies").value = (project?.technologies || []).join(", ");
    $("#status").value = project?.status || "Terminé";
    $("#delivery-type").value = project?.delivery_type || "online";
    $("#project-url").value = project?.project_url || "";
    $("#published").checked = project ? project.published : true;
    $("#current-file").hidden = !project?.file_path;
    $("#current-file").textContent = project?.file_name ? "Fichier actuel : " + project.file_name : "";
    $("#current-file").dataset.path = project?.file_path || "";
    $("#current-image").hidden = !project?.image_path;
    $("#current-image").textContent = project?.image_path ? "Image actuelle conservée si aucun nouveau fichier n'est choisi." : "";
    updateDeliveryFields();
    formPanel.hidden = false;
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function loadAdminProjects() {
    const { data, error } = await client.from("projects").select("*").order("created_at", { ascending: false });
    if (error) { $("#admin-project-list").innerHTML = ""; showNotice("Impossible de charger les projets. Vérifie les règles SQL Supabase et applique la migration.", true); return; }
    projects = data || [];
    $("#project-total").textContent = projects.length + " projet(s)";
    $("#stat-total").textContent = projects.length;
    $("#stat-online").textContent = projects.filter(p => (p.delivery_type || "online") === "online").length;
    $("#stat-download").textContent = projects.filter(p => p.delivery_type === "download").length;
    $("#stat-published").textContent = projects.filter(p => p.published).length;
    renderProjects();
  }
  function renderProjects() {
    const list = $("#admin-project-list");
    const visible = projects.filter(p => activeFilter === "all" || (p.delivery_type || "online") === activeFilter);
    if (!visible.length) { list.innerHTML = '<p class="loading-text">Aucun projet dans cette catégorie pour le moment.</p>'; return; }
    list.innerHTML = visible.map(p => {
      const image = p.image_url ? '<img class="admin-thumb" src="' + escapeHTML(p.image_url) + '" alt="">' : '<div class="admin-thumb admin-thumb-empty">✳</div>';
      const type = p.delivery_type === "download" ? "Téléchargeable" : "En ligne";
      const access = p.delivery_type === "download" ? escapeHTML(p.file_name || "Fichier non défini") : escapeHTML(p.project_url || "Lien non défini");
      return '<article class="admin-project">' + image + '<div class="admin-project-info"><div class="admin-project-title-row"><h3>' + escapeHTML(p.title) + '</h3><span class="type-badge ' + (p.delivery_type === "download" ? "download" : "online") + '">' + type + '</span></div><p>' + escapeHTML(p.category || "Projet") + ' · ' + escapeHTML(p.status || "Terminé") + ' · ' + (p.published ? "Publié" : "Brouillon") + '<br><span class="admin-access-line">' + access + '</span></p></div><div class="admin-project-actions"><button class="small-action" data-edit="' + p.id + '">Modifier</button><button class="small-action delete" data-delete="' + p.id + '">Supprimer</button></div></article>';
    }).join("");
    list.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => openForm(projects.find(p => p.id === button.dataset.edit))));
    list.querySelectorAll("[data-delete]").forEach(button => button.addEventListener("click", () => deleteProject(button.dataset.delete)));
  }
  async function saveProject(event) {
    event.preventDefault();
    const button = $("#save-project");
    button.disabled = true; button.textContent = "Enregistrement...";
    let uploadedFilePath = null, uploadedImagePath = null;
    try {
      const id = $("#project-id").value, existing = projects.find(p => p.id === id), deliveryType = $("#delivery-type").value;
      const payload = {
        title: $("#title").value.trim(), category: $("#category").value, description: $("#description").value.trim(),
        technologies: $("#technologies").value.split(",").map(item => item.trim()).filter(Boolean).slice(0, 12),
        status: $("#status").value, delivery_type: deliveryType, project_url: null, download_url: null,
        file_path: null, file_name: null, published: $("#published").checked, updated_at: new Date().toISOString()
      };
      if (deliveryType === "online") {
        let url;
        try { url = new URL($("#project-url").value.trim()); } catch { throw new Error("Ajoute une adresse web valide pour ce projet."); }
        if (!["https:", "http:"].includes(url.protocol)) throw new Error("Le lien doit commencer par https:// ou http://.");
        payload.project_url = url.href;
      } else {
        payload.file_path = existing?.file_path || null;
        payload.file_name = existing?.file_name || null;
        payload.download_url = existing?.download_url || null;
        const file = $("#download-file").files[0];
        if (file) {
          if (file.size > 50 * 1024 * 1024) throw new Error("Le fichier doit faire 50 Mo maximum.");
          const safeName = file.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9._-]/g, "-").replace(/-+/g, "-");
          uploadedFilePath = Date.now() + "-" + crypto.randomUUID() + "-" + safeName;
          const { error } = await client.storage.from("project-files").upload(uploadedFilePath, file, { upsert: false, contentType: file.type || "application/octet-stream" });
          if (error) throw error;
          payload.file_path = uploadedFilePath;
          payload.file_name = file.name;
          payload.download_url = client.storage.from("project-files").getPublicUrl(uploadedFilePath).data.publicUrl;
        }
        if (!payload.file_path) throw new Error("Sélectionne le fichier que les visiteurs pourront télécharger.");
      }
      const image = $("#image").files[0];
      if (image) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(image.type)) throw new Error("Image non acceptée. Choisis PNG, JPG ou WEBP.");
        if (image.size > 5 * 1024 * 1024) throw new Error("L'image doit faire moins de 5 Mo.");
        const safeImageName = image.name.toLowerCase().replace(/[^a-z0-9._-]/g, "-");
        uploadedImagePath = Date.now() + "-" + crypto.randomUUID() + "-" + safeImageName;
        const { error } = await client.storage.from("project-images").upload(uploadedImagePath, image, { upsert: false, contentType: image.type });
        if (error) throw error;
        payload.image_url = client.storage.from("project-images").getPublicUrl(uploadedImagePath).data.publicUrl;
        payload.image_path = uploadedImagePath;
      } else if (existing) { payload.image_url = existing.image_url; payload.image_path = existing.image_path; }

      const result = id ? await client.from("projects").update(payload).eq("id", id) : await client.from("projects").insert(payload);
      if (result.error) throw result.error;
      if (existing?.file_path && existing.file_path !== payload.file_path) await client.storage.from("project-files").remove([existing.file_path]);
      if (existing?.image_path && existing.image_path !== payload.image_path) await client.storage.from("project-images").remove([existing.image_path]);
      showNotice(id ? "Projet mis à jour." : "Projet ajouté.");
      formPanel.hidden = true; form.reset(); await loadAdminProjects();
    } catch (error) {
      if (uploadedFilePath) await client.storage.from("project-files").remove([uploadedFilePath]);
      if (uploadedImagePath) await client.storage.from("project-images").remove([uploadedImagePath]);
      showNotice(error.message || "Une erreur est survenue.", true);
    } finally { button.disabled = false; button.innerHTML = 'Enregistrer le projet <span>↗</span>'; }
  }
  async function deleteProject(id) {
    if (!window.confirm("Supprimer définitivement ce projet et ses fichiers associés ?")) return;
    const project = projects.find(p => p.id === id);
    const { error } = await client.from("projects").delete().eq("id", id);
    if (error) { showNotice("Suppression impossible : " + error.message, true); return; }
    const removals = [];
    if (project?.file_path) removals.push(client.storage.from("project-files").remove([project.file_path]));
    if (project?.image_path) removals.push(client.storage.from("project-images").remove([project.image_path]));
    await Promise.all(removals); showNotice("Projet et fichiers associés supprimés."); await loadAdminProjects();
  }
  function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])); }
});