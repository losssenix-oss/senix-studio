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
  loadProjects();
});

async function loadProjects() {
  const grid = document.querySelector("#project-grid");
  const count = document.querySelector("#project-count");
  if (!window.supabaseClient) return;
  const { data, error } = await window.supabaseClient.from("projects")
    .select("id,title,description,category,image_url,project_url,created_at")
    .eq("published", true).order("created_at", { ascending: false });
  if (error) { console.error("Chargement des projets impossible :", error.message); return; }
  count.textContent = String(data.length).padStart(2, "0");
  if (!data.length) return;
  grid.innerHTML = data.map(project => {
    const image = project.image_url
      ? '<img class="project-image" src="' + escapeHTML(project.image_url) + '" alt="' + escapeHTML(project.title) + '" loading="lazy">'
      : '<div class="project-placeholder" aria-hidden="true">✳</div>';
    const title = escapeHTML(project.title);
    const description = escapeHTML(project.description || "");
    const category = escapeHTML(project.category || "Projet");
    const content = '<div class="project-info"><div class="project-meta"><span>' + category + '</span><span>SENIX / ' + title + '</span></div><h3>' + title + '</h3><p>' + description + '</p></div>';
    return project.project_url
      ? '<a class="project-card" href="' + escapeHTML(project.project_url) + '" target="_blank" rel="noopener noreferrer">' + image + content + '</a>'
      : '<article class="project-card">' + image + content + '</article>';
  }).join("");
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}