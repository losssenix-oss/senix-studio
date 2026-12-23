document.addEventListener("DOMContentLoaded", () => {
  const menuButton = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".main-nav");
  menuButton?.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.textContent = open ? "×" : "☰";
  });
  nav?.querySelectorAll("a").forEach(link => link.addEventListener("click", () => nav.classList.remove("open")));
  document.querySelector("#year").textContent = new Date().getFullYear();

  const projectDialog = document.querySelector("#project-dialog");
  document.querySelector("#dialog-close")?.addEventListener("click", () => projectDialog.close());
  projectDialog?.addEventListener("click", event => {
    if (event.target === projectDialog) projectDialog.close();
  });
  loadProjects();
});

async function loadProjects() {
  const grid = document.querySelector("#project-grid");
  const count = document.querySelector("#project-count");
  if (!window.supabaseClient) {
    grid.innerHTML = '<p class="project-status">Les projets ne sont pas disponibles pour le moment.</p>';
    return;
  }
  grid.innerHTML = '<p class="project-status">Chargement des projets...</p>';
  const { data, error } = await window.supabaseClient.from("projects")
    .select("id,title,description,category,technologies,status,image_url,project_url,created_at")
    .eq("published", true).order("created_at", { ascending: false });
  if (error) {
    console.error("Chargement des projets impossible :", error.message);
    grid.innerHTML = '<p class="project-status">Impossible de charger les projets. Réessaie dans un instant.</p>';
    return;
  }
  count.textContent = String(data.length).padStart(2, "0");
  if (!data.length) {
    grid.innerHTML = '<div class="project-empty"><span class="empty-mark">✳</span><p>Aucun projet publié pour le moment.</p><small>Les prochaines réalisations seront présentées ici.</small></div>';
    return;
  }
  grid.innerHTML = data.map(project => {
    const image = project.image_url
      ? '<img class="project-image" src="' + escapeHTML(project.image_url) + '" alt="' + escapeHTML(project.title) + '" loading="lazy">'
      : '<div class="project-placeholder" aria-hidden="true">✳</div>';
    const title = escapeHTML(project.title);
    const description = escapeHTML(project.description || "");
    const category = escapeHTML(project.category || "Projet");
    const status = escapeHTML(project.status || "Terminé");
    const technologies = Array.isArray(project.technologies) ? project.technologies : [];
    const techMarkup = technologies.length
      ? '<div class="project-technologies">' + technologies.map(tech => '<span>' + escapeHTML(tech) + '</span>').join('') + '</div>'
      : '';
    const content = '<div class="project-info"><div class="project-meta"><span>' + category + '</span><span>' + status + '</span></div><h3>' + title + '</h3><p>' + description + '</p>' + techMarkup + '</div>';
    return '<article class="project-card">' + image + content +
      '<div class="project-card-action"><button class="project-details-button" type="button" data-project-id="' + escapeHTML(project.id) + '">Découvrir le projet <span>↗</span></button></div>' +
      '</article>';
  }).join("");

  grid.querySelectorAll("[data-project-id]").forEach(button => {
    button.addEventListener("click", () => openProjectDialog(data.find(project => String(project.id) === button.dataset.projectId)));
  });
}

function openProjectDialog(project) {
  if (!project) return;
  const dialog = document.querySelector("#project-dialog");
  const media = document.querySelector("#dialog-media");
  const demo = document.querySelector("#dialog-demo");
  const noDemo = document.querySelector("#dialog-no-demo");
  document.querySelector("#dialog-title").textContent = project.title || "Projet";
  document.querySelector("#dialog-category").textContent = project.category || "Projet";
  document.querySelector("#dialog-description").textContent = project.description || "Aucune description disponible pour le moment.";
  const techLine = document.querySelector("#dialog-technologies");
  const technologies = Array.isArray(project.technologies) ? project.technologies : [];
  techLine.textContent = technologies.length ? "Technologies : " + technologies.join(" · ") : "";
  techLine.hidden = !technologies.length;
  media.innerHTML = project.image_url
    ? '<img src="' + escapeHTML(project.image_url) + '" alt="' + escapeHTML(project.title) + '">'
    : '<div class="dialog-placeholder">SENIX <span>✳</span></div>';
  const safeDemoUrl = getSafeHttpUrl(project.project_url);
  if (safeDemoUrl) {
    demo.href = safeDemoUrl;
    demo.hidden = false;
    noDemo.hidden = true;
  } else {
    demo.hidden = true;
    noDemo.hidden = false;
  }
  dialog.showModal();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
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
