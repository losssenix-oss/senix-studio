document.addEventListener("DOMContentLoaded", () => {
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");

  menuButton?.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
    menuButton.textContent = open ? "×" : "☰";
  });

  nav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      menuButton?.setAttribute("aria-expanded", "false");
      if (menuButton) {
        menuButton.setAttribute("aria-label", "Ouvrir le menu");
        menuButton.textContent = "☰";
      }
    });
  });

  const year = document.querySelector("#year");
  if (year) year.textContent = new Date().getFullYear();

  const projectDialog = document.querySelector("#project-dialog");
  document.querySelector("#dialog-close")?.addEventListener("click", () => projectDialog?.close());
  projectDialog?.addEventListener("click", (event) => {
    if (event.target === projectDialog) projectDialog.close();
  });

  loadProjects();
});

async function loadProjects() {
  const grid = document.querySelector("#project-grid");
  const count = document.querySelector("#project-count");
  if (!grid || !count) return;

  if (!window.supabaseClient) {
    grid.innerHTML = '<p class="project-status">Les projets ne sont pas disponibles pour le moment.</p>';
    return;
  }

  grid.innerHTML = '<p class="project-status">Chargement des projets…</p>';
  const { data, error } = await window.supabaseClient
    .from("projects")
    .select("id,title,description,category,technologies,status,image_url,project_url,github_url,delivery_type,file_path,file_name,created_at")
    .eq("published", true)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Chargement des projets impossible :", error.message);
    grid.innerHTML = '<p class="project-status">Impossible de charger les projets. Réessaie dans un instant.</p>';
    return;
  }

  const projects = Array.isArray(data) ? data : [];
  count.textContent = String(projects.length).padStart(2, "0");

  if (!projects.length) {
    grid.innerHTML = '<div class="project-empty"><span class="empty-mark">✳</span><p>Aucun projet publié pour le moment.</p><small>Les prochaines réalisations seront présentées ici.</small></div>';
    return;
  }

  grid.innerHTML = projects.map((project) => {
    const imageUrl = getSafeHttpUrl(project.image_url);
    const image = imageUrl
      ? '<img class="project-image" src="' + escapeHTML(imageUrl) + '" alt="' + escapeHTML(project.title) + '" loading="lazy">'
      : '<div class="project-placeholder" aria-hidden="true">✳</div>';
    const title = escapeHTML(project.title);
    const description = escapeHTML(project.description || "");
    const category = escapeHTML(project.category || "Projet");
    const status = escapeHTML(project.status || "Terminé");
    const isDownload = project.delivery_type === "download";
    const kind = isDownload ? "Téléchargeable" : "En ligne";
    const technologies = Array.isArray(project.technologies) ? project.technologies : [];
    const techMarkup = technologies.length
      ? '<div class="project-technologies">' + technologies.map((tech) => "<span>" + escapeHTML(tech) + "</span>").join("") + "</div>"
      : "";
    const content = '<div class="project-info"><div class="project-meta"><span>' + category +
      "</span><span>" + status + "</span><span>" + kind + "</span></div><h3>" + title +
      "</h3><p>" + description + "</p>" + techMarkup + "</div>";
    const label = isDownload ? "Voir les détails et télécharger" : "Découvrir le projet";

    return '<article class="project-card">' + image + content +
      '<div class="project-card-action"><button class="project-details-button" type="button" data-project-id="' +
      escapeHTML(project.id) + '">' + label + " <span>↗</span></button></div></article>";
  }).join("");

  grid.querySelectorAll("[data-project-id]").forEach((button) => {
    button.addEventListener("click", () => {
      const project = projects.find((item) => String(item.id) === button.dataset.projectId);
      void openProjectDialog(project);
    });
  });
}

async function openProjectDialog(project) {
  if (!project) return;

  // Pour un projet en ligne, ouvrir directement le site renseigné dans l'administration.
  if (project.delivery_type !== "download") {
    const directProjectUrl = getSafeHttpUrl(project.project_url);
    if (directProjectUrl) {
      window.open(directProjectUrl, "_blank", "noopener,noreferrer");
      return;
    }
  }

  const dialog = document.querySelector("#project-dialog");
  const media = document.querySelector("#dialog-media");
  const demo = document.querySelector("#dialog-demo");
  const download = document.querySelector("#dialog-download");
  const github = document.querySelector("#dialog-github");
  const noDemo = document.querySelector("#dialog-no-demo");

  document.querySelector("#dialog-title").textContent = project.title || "Projet";
  document.querySelector("#dialog-category").textContent = project.category || "Projet";
  document.querySelector("#dialog-description").textContent = project.description || "Aucune description disponible pour le moment.";

  const techLine = document.querySelector("#dialog-technologies");
  const technologies = Array.isArray(project.technologies) ? project.technologies : [];
  techLine.textContent = technologies.length ? "Technologies : " + technologies.join(" · ") : "";
  techLine.hidden = !technologies.length;

  const imageUrl = getSafeHttpUrl(project.image_url);
  media.innerHTML = imageUrl
    ? '<img src="' + escapeHTML(imageUrl) + '" alt="' + escapeHTML(project.title || "Projet") + '">'
    : '<div class="dialog-placeholder">SENIX <span>✳</span></div>';

  demo.hidden = true;
  demo.removeAttribute("href");
  download.hidden = true;
  download.removeAttribute("href");
  github.hidden = true;
  github.removeAttribute("href");
  noDemo.hidden = true;

  const safeGitHubUrl = getSafeGitHubUrl(project.github_url);
  if (safeGitHubUrl) {
    github.href = safeGitHubUrl;
    github.hidden = false;
  }

  if (project.delivery_type === "download") {
    noDemo.textContent = "Préparation du téléchargement…";
    noDemo.hidden = false;
    dialog.showModal();

    if (!project.file_path || !window.supabaseClient) {
      noDemo.textContent = "Le fichier n'est pas disponible. Contacte l'administrateur.";
      return;
    }

    const { data, error } = await window.supabaseClient.storage
      .from("project-files")
      .createSignedUrl(project.file_path, 300, { download: project.file_name || true });

    if (error || !data?.signedUrl) {
      noDemo.textContent = "Impossible de préparer le téléchargement. Réessaie plus tard.";
      console.error("Signed download URL:", error);
      return;
    }

    download.href = data.signedUrl;
    download.setAttribute("download", project.file_name || "");
    download.hidden = false;
    noDemo.hidden = true;
  } else {
    const safeDemoUrl = getSafeHttpUrl(project.project_url);
    if (safeDemoUrl) {
      demo.href = safeDemoUrl;
      demo.hidden = false;
    } else {
      noDemo.textContent = "La démonstration en ligne n'est pas encore disponible.";
      noDemo.hidden = false;
    }
    dialog.showModal();
  }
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
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
