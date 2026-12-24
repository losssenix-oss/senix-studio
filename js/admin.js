document.addEventListener("DOMContentLoaded", async () => {
  const client = window.supabaseClient;
  const $ = (selector) => document.querySelector(selector);
  const notice = $("#notice");
  const formPanel = $("#project-form-panel");
  const form = $("#project-form");
  const saveButton = $("#save-project");
  const MAX_FILE_SIZE = 50 * 1024 * 1024;
  const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
  const DOWNLOAD_TYPES = {
    pdf: "application/pdf",
    zip: "application/zip",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    txt: "text/plain",
    csv: "text/csv",
    json: "application/json",
    md: "text/markdown",
    html: "text/html",
    htm: "text/html",
    css: "text/css",
    js: "text/javascript",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  };
  let projects = [];
  let activeFilter = "all";
  let publicationFilter = "all";
  let statusFilter = "all";
  let searchTerm = "";
  let sortOrder = "newest";

  if (!client) {
    showNotice("Supabase n'est pas configuré. Vérifie js/supabase.js.", true);
    $("#admin-project-list").replaceChildren();
    return;
  }

  try {
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      window.location.replace("login.html");
      return;
    }

    const { data: userData, error: userError } = await client.auth.getUser();
    if (userError || !userData.user) {
      await client.auth.signOut();
      window.location.replace("login.html");
      return;
    }

    const { data: isAdmin, error: adminError } = await client.rpc("is_senix_admin");
    if (adminError || isAdmin !== true) {
      await client.auth.signOut();
      window.location.replace("login.html");
      return;
    }
  } catch (error) {
    showNotice("Impossible de vérifier la session. Reconnecte-toi.", true);
    console.error("Admin session check:", error);
    return;
  }

  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") window.location.replace("login.html");
  });

  $("#logout-button").addEventListener("click", async () => {
    const button = $("#logout-button");
    button.disabled = true;
    const { error } = await client.auth.signOut();
    if (error) {
      button.disabled = false;
      showNotice("La déconnexion a échoué. Réessaie.", true);
    } else {
      window.location.replace("login.html");
    }
  });

  $("#new-project-button").addEventListener("click", () => openForm());
  $("#cancel-form").addEventListener("click", closeForm);
  $("#delivery-type").addEventListener("change", updateDeliveryFields);
  ["#project-url", "#github-url"].forEach((selector) => {
    const input = $(selector);
    input.addEventListener("paste", (event) => {
      const pasted = event.clipboardData?.getData("text");
      if (!pasted) return;
      event.preventDefault();
      input.value = cleanUrlInput(pasted);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    input.addEventListener("blur", () => {
      input.value = cleanUrlInput(input.value);
    });
  });
  form.addEventListener("submit", saveProject);

  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach((item) => {
        item.classList.toggle("active", item === button);
        item.setAttribute("aria-pressed", String(item === button));
      });
      renderProjects();
    });
  });

  $("#project-search").addEventListener("input", (event) => { searchTerm = event.target.value.trim().toLocaleLowerCase("fr"); renderProjects(); });
  $("#publication-filter").addEventListener("change", (event) => { publicationFilter = event.target.value; renderProjects(); });
  $("#status-filter").addEventListener("change", (event) => { statusFilter = event.target.value; renderProjects(); });
  $("#sort-projects").addEventListener("change", (event) => { sortOrder = event.target.value; renderProjects(); });

  await loadAdminProjects();

  function showNotice(message, isError = false) {
    notice.textContent = message;
    notice.classList.toggle("error", isError);
    notice.setAttribute("role", isError ? "alert" : "status");
  }

  function closeForm() {
    formPanel.hidden = true;
    form.reset();
    $("#current-file").dataset.path = "";
    $("#current-file").hidden = true;
    $("#current-image").hidden = true;
    updateDeliveryFields();
  }

  function updateDeliveryFields() {
    const type = $("#delivery-type").value;
    const hasFile = Boolean($("#current-file").dataset.path);
    $("#online-fields").hidden = type !== "online";
    $("#download-fields").hidden = type !== "download";
    $("#project-url").required = false;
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
    $("#technologies").value = Array.isArray(project?.technologies) ? project.technologies.join(", ") : "";
    $("#status").value = project?.status || "Terminé";
    $("#delivery-type").value = project?.delivery_type || "online";
    $("#project-url").value = project?.project_url || "";
    $("#github-url").value = project?.github_url || "";
    $("#published").checked = project ? Boolean(project.published) : true;
    $("#current-file").hidden = !project?.file_path;
    $("#current-file").textContent = project?.file_name ? "Fichier actuel : " + project.file_name : "";
    $("#current-file").dataset.path = project?.file_path || "";
    $("#current-image").hidden = !project?.image_path;
    $("#current-image").textContent = project?.image_path ? "Image actuelle conservée si aucun nouveau fichier n'est choisi." : "";
    updateDeliveryFields();
    showNotice("");
    formPanel.hidden = false;
    formPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    $("#title").focus();
  }

  async function loadAdminProjects() {
    $("#admin-project-list").innerHTML = '<p class="loading-text">Chargement des projets…</p>';
    const { data, error } = await client
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      projects = [];
      $("#admin-project-list").replaceChildren();
      $("#project-total").textContent = "Indisponible";
      showNotice("Impossible de charger les projets. Vérifie la migration et les règles Supabase.", true);
      console.error("Project loading:", error);
      return;
    }

    projects = Array.isArray(data) ? data : [];
    $("#project-total").textContent = projects.length + " projet(s)";
    $("#stat-total").textContent = projects.length;
    $("#stat-online").textContent = projects.filter((p) => (p.delivery_type || "online") === "online").length;
    $("#stat-download").textContent = projects.filter((p) => p.delivery_type === "download").length;
    $("#stat-published").textContent = projects.filter((p) => p.published).length;
    $("#stat-drafts").textContent = projects.filter((p) => !p.published).length;
    renderProjects();
  }

  function renderProjects() {
    const list = $("#admin-project-list");
    const visible = projects.filter((project) => {
      const typeMatches = activeFilter === "all" || (project.delivery_type || "online") === activeFilter;
      const publicationMatches = publicationFilter === "all" ||
        (publicationFilter === "published" ? Boolean(project.published) : !project.published);
      const statusMatches = statusFilter === "all" || (project.status || "Terminé") === statusFilter;
      const searchable = [project.title, project.description, project.category, project.github_url,
        ...(Array.isArray(project.technologies) ? project.technologies : [])]
        .join(" ").toLocaleLowerCase("fr");
      return typeMatches && publicationMatches && statusMatches &&
        (!searchTerm || searchable.includes(searchTerm));
    }).sort((a, b) => {
      if (sortOrder === "title") return String(a.title || "").localeCompare(String(b.title || ""), "fr");
      const delta = new Date(a.created_at || 0) - new Date(b.created_at || 0);
      return sortOrder === "oldest" ? delta : -delta;
    });

    $("#project-total").textContent = visible.length + " / " + projects.length + " projet(s)";
    if (!visible.length) {
      list.innerHTML = '<div class="admin-empty-state">Aucun projet ne correspond à ces critères.</div>';
      return;
    }

    list.innerHTML = visible.map((project) => {
      const imageUrl = getSafeHttpUrl(project.image_url);
      const image = imageUrl
        ? '<img class="admin-thumb" src="' + escapeHTML(imageUrl) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
        : '<div class="admin-thumb admin-thumb-empty" aria-hidden="true">✳</div>';
      const isDownload = project.delivery_type === "download";
      const type = isDownload ? "Téléchargeable" : "En ligne";
      const access = isDownload
        ? escapeHTML(project.file_name || "Fichier non défini")
        : escapeHTML(project.project_url || "Lien non défini");
      const githubAccess = getSafeGitHubUrl(project.github_url);
      const githubLine = githubAccess
        ? '<br><a class="admin-access-line" href="' + escapeHTML(githubAccess) + '" target="_blank" rel="noopener noreferrer">Dépôt GitHub ↗</a>'
        : "";
      const technologies = Array.isArray(project.technologies) && project.technologies.length
        ? '<span class="admin-tech-list">' + escapeHTML(project.technologies.join(" · ")) + '</span>' : "";
      const publicationLabel = project.published ? "Dépublier" : "Publier";
      return '<article class="admin-project">' + image +
        '<div class="admin-project-info"><div class="admin-project-title-row"><h3>' + escapeHTML(project.title) +
        '</h3><span class="type-badge ' + (isDownload ? "download" : "online") + '">' + type +
        '</span><span class="type-badge ' + (project.published ? "download" : "online") + '">' +
        (project.published ? "Publié" : "Brouillon") + '</span></div><p>' + escapeHTML(project.category || "Projet") + " · " +
        escapeHTML(project.status || "Terminé") + '<br><span class="admin-access-line">' + access + '</span>' + githubLine + '<br>' +
        technologies + '</p></div><div class="admin-project-actions"><button class="small-action" type="button" data-edit="' +
        escapeHTML(project.id) + '">Modifier</button><button class="small-action publish" type="button" data-toggle-published="' +
        escapeHTML(project.id) + '">' + publicationLabel + '</button><button class="small-action delete" type="button" data-delete="' +
        escapeHTML(project.id) + '">Supprimer</button></div></article>';
    }).join("");

    list.querySelectorAll("[data-edit]").forEach((button) => {
      button.addEventListener("click", () => {
        const project = projects.find((item) => item.id === button.dataset.edit);
        if (project) openForm(project);
      });
    });
    list.querySelectorAll("[data-delete]").forEach((button) => {
      button.addEventListener("click", () => deleteProject(button.dataset.delete));
    });
    list.querySelectorAll("[data-toggle-published]").forEach((button) => {
      button.addEventListener("click", () => togglePublication(button.dataset.togglePublished));
    });
  }

  async function togglePublication(id) {
    const project = projects.find((item) => item.id === id);
    if (!project) return;
    const nextValue = !project.published;
    const button = document.querySelector('[data-toggle-published="' + CSS.escape(id) + '"]');
    if (button) button.disabled = true;
    const { error } = await client.from("projects").update({ published: nextValue }).eq("id", id);
    if (error) {
      if (button) button.disabled = false;
      showNotice("Impossible de modifier la publication. Le projet n'a pas été changé.", true);
      console.error("Publication update:", error);
      return;
    }
    await loadAdminProjects();
    showNotice(nextValue ? "Projet publié." : "Projet déplacé dans les brouillons.");
  }

  function getDownloadMime(file) {
    const extension = file.name.split(".").pop().toLowerCase();
    const expectedMime = DOWNLOAD_TYPES[extension];
    if (!expectedMime) throw new Error("Format non autorisé. Utilise PDF, ZIP, images, documents ou fichiers web.");
    if (file.type && file.type !== expectedMime && !(extension === "zip" && file.type === "application/x-zip-compressed")) {
      throw new Error("Le type réel du fichier ne correspond pas à son extension.");
    }
    return expectedMime;
  }

  function safeStoredName(originalName) {
    const normalized = originalName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
    const cleaned = normalized.toLowerCase().replace(/[^a-z0-9._-]/g, "-").replace(/-+/g, "-").replace(/^[-.]+|[-.]+$/g, "").slice(-100);
    return cleaned || "fichier";
  }

  async function removeObjects(bucket, paths) {
    const validPaths = paths.filter(Boolean);
    if (!validPaths.length) return null;
    const { error } = await client.storage.from(bucket).remove(validPaths);
    return error || null;
  }

  async function saveProject(event) {
    event.preventDefault();
    saveButton.disabled = true;
    saveButton.textContent = "Enregistrement…";

    let uploadedFilePath = null;
    let uploadedImagePath = null;

    try {
      const id = $("#project-id").value;
      const existing = projects.find((project) => project.id === id);
      const deliveryType = $("#delivery-type").value;
      const payload = {
        title: $("#title").value.trim(),
        category: $("#category").value,
        description: $("#description").value.trim(),
        technologies: $("#technologies").value.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 12),
        status: $("#status").value,
        delivery_type: deliveryType,
        project_url: null,
        github_url: null,
        download_url: null,
        file_path: null,
        file_name: null,
        published: $("#published").checked,
        updated_at: new Date().toISOString()
      };

      if (!payload.title) throw new Error("Le titre du projet est obligatoire.");

      const githubInput = cleanUrlInput($("#github-url").value);
      if (githubInput) {
        let githubUrl;
        try { githubUrl = new URL(githubInput); } catch { throw new Error("Ajoute une URL GitHub valide."); }
        if (githubUrl.protocol !== "https:" || githubUrl.hostname.toLowerCase() !== "github.com" || githubUrl.username || githubUrl.password || !/^\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+\/?$/.test(githubUrl.pathname)) {
          throw new Error("Le lien doit pointer vers un dépôt GitHub au format https://github.com/utilisateur/depot.");
        }
        payload.github_url = "https://github.com" + githubUrl.pathname.replace(/\/$/, "");
      }

      if (deliveryType === "online") {
        const projectUrlInput = cleanUrlInput($("#project-url").value);
        if (projectUrlInput) {
          let url;
          try {
            url = new URL(projectUrlInput);
          } catch {
            throw new Error("Ajoute une adresse web valide ou laisse le champ vide.");
          }
          if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
            throw new Error("Le lien doit être une adresse HTTP(S) valide, sans identifiant intégré.");
          }
          payload.project_url = url.href;
        }
      } else {
        payload.file_path = existing?.delivery_type === "download" ? existing.file_path : null;
        payload.file_name = existing?.delivery_type === "download" ? existing.file_name : null;

        const file = $("#download-file").files[0];
        if (file) {
          if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
            throw new Error("Le fichier doit peser entre 1 octet et 50 Mo.");
          }
          const mime = getDownloadMime(file);
          uploadedFilePath = crypto.randomUUID() + "-" + safeStoredName(file.name);
          const { error } = await client.storage.from("project-files").upload(uploadedFilePath, file, {
            upsert: false,
            contentType: mime,
            cacheControl: "3600"
          });
          if (error) throw error;
          payload.file_path = uploadedFilePath;
          payload.file_name = file.name.slice(0, 180);
        }

        if (!payload.file_path) {
          throw new Error("Sélectionne un fichier pour ce projet téléchargeable.");
        }
      }

      const image = $("#image").files[0];
      if (image) {
        if (!["image/png", "image/jpeg", "image/webp"].includes(image.type)) {
          throw new Error("Image non acceptée. Choisis PNG, JPG ou WEBP.");
        }
        if (image.size <= 0 || image.size > MAX_IMAGE_SIZE) {
          throw new Error("L'image doit peser entre 1 octet et 5 Mo.");
        }
        uploadedImagePath = crypto.randomUUID() + "-" + safeStoredName(image.name);
        const { error } = await client.storage.from("project-images").upload(uploadedImagePath, image, {
          upsert: false,
          contentType: image.type,
          cacheControl: "3600"
        });
        if (error) throw error;
        payload.image_path = uploadedImagePath;
        payload.image_url = client.storage.from("project-images").getPublicUrl(uploadedImagePath).data.publicUrl;
      } else if (existing) {
        payload.image_url = existing.image_url;
        payload.image_path = existing.image_path;
      }

      const result = id
        ? await client.from("projects").update(payload).eq("id", id).select("id").single()
        : await client.from("projects").insert(payload).select("id").single();

      if (result.error) throw result.error;
      if (!result.data) throw new Error("Supabase n'a confirmé aucun enregistrement.");

      const cleanupWarnings = [];
      if (existing?.file_path && existing.file_path !== payload.file_path) {
        const cleanupError = await removeObjects("project-files", [existing.file_path]);
        if (cleanupError) cleanupWarnings.push("ancien fichier");
      }
      if (existing?.image_path && existing.image_path !== payload.image_path) {
        const cleanupError = await removeObjects("project-images", [existing.image_path]);
        if (cleanupError) cleanupWarnings.push("ancienne image");
      }

      closeForm();
      await loadAdminProjects();
      showNotice(cleanupWarnings.length
        ? "Projet enregistré. Nettoyage à vérifier : " + cleanupWarnings.join(", ") + "."
        : (id ? "Projet mis à jour." : "Projet ajouté."));
    } catch (error) {
      const cleanupWarnings = [];
      if (uploadedFilePath) {
        const cleanupError = await removeObjects("project-files", [uploadedFilePath]);
        if (cleanupError) cleanupWarnings.push("fichier temporaire");
      }
      if (uploadedImagePath) {
        const cleanupError = await removeObjects("project-images", [uploadedImagePath]);
        if (cleanupError) cleanupWarnings.push("image temporaire");
      }
      showNotice((error?.message || "Une erreur est survenue.") +
        (cleanupWarnings.length ? " Nettoyage incomplet : " + cleanupWarnings.join(", ") + "." : ""), true);
      console.error("Save project:", error);
    } finally {
      saveButton.disabled = false;
      saveButton.innerHTML = 'Enregistrer le projet <span>↗</span>';
    }
  }

  async function deleteProject(id) {
    const project = projects.find((item) => item.id === id);
    if (!project) return;
    if (!window.confirm("Supprimer définitivement ce projet ? Ses fichiers associés seront également supprimés.")) return;

    const deleteButtons = document.querySelectorAll("[data-delete]");
    deleteButtons.forEach((button) => { button.disabled = true; });

    const { error } = await client.from("projects").delete().eq("id", id);
    if (error) {
      deleteButtons.forEach((button) => { button.disabled = false; });
      showNotice("Suppression impossible. Le projet est conservé. Vérifie les droits et réessaie.", true);
      return;
    }

    const cleanupErrors = [];
    const fileError = await removeObjects("project-files", [project.file_path]);
    const imageError = await removeObjects("project-images", [project.image_path]);
    if (fileError) cleanupErrors.push("fichier");
    if (imageError) cleanupErrors.push("image");

    await loadAdminProjects();
    showNotice(cleanupErrors.length
      ? "Projet supprimé, mais le nettoyage du stockage a échoué pour : " + cleanupErrors.join(" et ") + "."
      : "Projet et fichiers associés supprimés.");
  }


  function cleanUrlInput(value) {
    let cleaned = String(value ?? "").trim();
    // Retire les échappements Markdown présents dans certains copier-coller.
    cleaned = cleaned.replace(/\\([():])/g, "$1");
    // Extrait l'adresse d'un lien copié au format Markdown : [Titre](https://...)
    const markdownLink = cleaned.match(/^\[[^\]]*\]\((https?:\/\/[^\s)]+)\)$/i);
    if (markdownLink) cleaned = markdownLink[1];
    cleaned = cleaned.replace(/^<(.+)>$/, "$1").replace(/^[\"']+|[\"']+$/g, "").trim();
    if (/^(www\.|[a-z0-9][a-z0-9.-]*\.[a-z]{2,})(\/|\?|#|$)/i.test(cleaned)) {
      cleaned = "https://" + cleaned;
    }
    return cleaned;
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function getSafeGitHubUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname.toLowerCase() === "github.com" && !url.username && !url.password && /^\/[A-Za-z0-9-]+\/[A-Za-z0-9._-]+\/?$/.test(url.pathname)
        ? "https://github.com" + url.pathname.replace(/\/$/, "") : null;
    } catch { return null; }
  }

  function getSafeHttpUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
    } catch {
      return null;
    }
  }
});
