import { initAccordionsInContainer } from "@accordion/scripts/accordion";

export default function initCompanyCards() {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupCompanyCards);
  } else {
    setupCompanyCards();
  }
}

function setupCompanyCards() {
  const groupedWorkData = document.getElementById("grouped-work-data");
  const groupedProjectsData = document.getElementById("grouped-projects-data");

  if (!groupedWorkData?.dataset.work) return;

  const groupedWork = JSON.parse(groupedWorkData.dataset.work);
  const groupedProjects = groupedProjectsData?.dataset.projects
    ? JSON.parse(groupedProjectsData.dataset.projects)
    : {};

  // Función para manejar la actualización del contenido del modal
  const handleCompanySelection = (company, modal) => {
    if (!company || !groupedWork[company]) return;

    const modalBody = modal.querySelector(".modal-body");
    if (!modalBody) return;

    const modalTitle = modal.querySelector(".modal-header h2");
    if (modalTitle) {
      // Obtener la URL de la empresa desde la primera experiencia
      const companyUrl = groupedWork[company][0]?.url;

      if (companyUrl) {
        const visitLabel =
          document.documentElement.lang === "en"
            ? "Visit website of"
            : "Visitar sitio web de";
        modalTitle.innerHTML = `
          ${company}
          <a href="${companyUrl}" target="_blank" class="company-link" title="${visitLabel} ${company}">
            <i class="fas fa-external-link-alt"></i>
          </a>
        `;
      } else {
        modalTitle.textContent = company;
      }
    }

    updateModalContent(
      modalBody,
      groupedWork[company],
      groupedProjects[company] || [],
      company,
    );
  };

  document.querySelectorAll(".company-card").forEach((card) => {
    // Manejador para el clic normal en tarjeta (apertura inicial de modal)
    card.addEventListener("click", () => {
      const company = card.getAttribute("data-company");
      if (!company) return;

      const modalElement = document.getElementById("experience-modal");
      if (!modalElement) return;

      /** @type {HTMLElement & { closeModal?: () => void, openModal?: () => void, navigateModals?: (direction: 'prev' | 'next') => void }} */
      const modal = modalElement;

      // Actualizar contenido del modal
      handleCompanySelection(company, modal);

      // Abrir el modal si no está abierto
      if (typeof modal.openModal === "function") {
        modal.openModal();
      } else {
        modal.classList.add("active");
        document.body.style.overflow = "hidden";
      }

      const handleKeyNavigation = (event) => {
        if (event.key === "Escape") {
          if (typeof modal.closeModal === "function") {
            modal.closeModal();
          } else {
            modal.classList.remove("active");
            document.body.style.overflow = "";
          }
          document.removeEventListener("keydown", handleKeyNavigation);
        } else if (event.key === "ArrowLeft") {
          if (typeof modal.navigateModals === "function") {
            modal.navigateModals("prev");
          }
        } else if (event.key === "ArrowRight") {
          if (typeof modal.navigateModals === "function") {
            modal.navigateModals("next");
          }
        }
      };

      document.addEventListener("keydown", handleKeyNavigation);
    });

    // Manejador para el evento personalizado 'modal-navigate' (navegación entre modales)
    card.addEventListener("modal-navigate", (e) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail?.modalElement) {
        const company = card.getAttribute("data-company");
        handleCompanySelection(company, customEvent.detail.modalElement);
      }
    });
  });
}

function updateModalContent(modalBody, experiences, projects, _company) {
  const isEnglish =
    typeof document !== "undefined" && document.documentElement.lang === "en";
  const STR = isEnglish
    ? {
        experience: "Experience",
        projects: "Projects",
        highlights: "Achievements & Responsibilities",
        client: "Client:",
        noProjects: "No projects available for this company.",
        present: "Present",
        viewProject: "View project",
        visitSite: "Visit website of",
      }
    : {
        experience: "Experiencia",
        projects: "Proyectos",
        highlights: "Logros y Responsabilidades",
        client: "Cliente:",
        noProjects: "No hay proyectos disponibles para esta empresa.",
        present: "Actual",
        viewProject: "Ver proyecto",
        visitSite: "Visitar sitio web de",
      };
  modalBody.innerHTML = `
    <div class="tab-container">
      <div class="tab-header">
        <div class="tab-buttons">
          <button class="tab-button active" data-tab="experience">
            <span>${STR.experience}</span>
          </button>
          <button class="tab-button ${projects.length === 0 ? "disabled" : ""}" data-tab="projects">
            <span>${STR.projects}</span>
            ${projects.length > 0 ? `<span class="badge">${projects.length}</span>` : ""}
          </button>
        </div>
      </div>
      <div class="tab-content">
        <div class="tab-pane active" id="experience-tab">
          <div class="experiences-accordion">
            ${experiences
              .map((exp) => {
                const startYear = new Date(exp.startDate).getFullYear();
                const endYear = exp.endDate
                  ? new Date(exp.endDate).getFullYear()
                  : STR.present;

                return `
                <div class="accordion-item">
                  <button class="accordion-header" aria-expanded="false">
                    <div class="position-info">
                      <h3>${exp.position}</h3>
                      <div class="year-badge">
                        <time>${startYear} – ${endYear}</time>
                      </div>
                    </div>
                    <svg class="accordion-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path>
                    </svg>
                  </button>
                  <div class="accordion-content" aria-hidden="true">
                    <div class="experience-content">
                      <div class="summary-card">
                        <p>${exp.summary}</p>
                      </div>
                      <div class="highlights-card">
                        <h4>${STR.highlights}</h4>
                        <ul>
                          ${exp.highlights
                            .map(
                              (highlight) => `
                            <li>
                              <span class="bullet">•</span>
                              <span>${highlight}</span>
                            </li>
                          `,
                            )
                            .join("")}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              `;
              })
              .join("")}
          </div>
        </div>
        <div class="tab-pane" id="projects-tab">
          ${
            projects.length > 0
              ? `
            <div class="projects-grid">
              ${projects
                .map((project) => {
                  return `
                <div class="project-card">
                  <div class="project-header">
                    <h3>
                      ${
                        project.url
                          ? `
                        <a href="${project.url}" target="_blank" title="${STR.viewProject} ${project.name}">
                          ${project.name}
                        </a>
                      `
                          : `
                        ${project.name}
                      `
                      }
                    </h3>
                    ${
                      project.startYear
                        ? `
                      <div class="year-badge">
                        <time>${project.startYear} – ${project.endYear || STR.present}</time>
                      </div>
                    `
                        : ""
                    }
                  </div>
                  ${
                    project.client
                      ? `
                    <div class="project-client">
                      <span class="client-label">${STR.client}</span>
                      <span class="client-value">${project.client}</span>
                    </div>
                  `
                      : ""
                  }
                  <p>${project.description || ""}</p>
                  <div class="project-tags">
                    ${project.highlights
                      .map(
                        (tag) => `
                        <span class="project-tag">
                          <span class="tag-text">${tag}</span>
                        </span>
                      `,
                      )
                      .join("")}
                  </div>
                </div>
              `;
                })
                .join("")}
            </div>
          `
              : `
            <div class="no-projects">
              <p>${STR.noProjects}</p>
            </div>
          `
          }
        </div>
      </div>
    </div>
  `;

  initTabs(modalBody);

  // Usar la función centralizada de acordeones
  initAccordionsInContainer(modalBody);
}

function initTabs(container) {
  const tabButtons = container.querySelectorAll(".tab-button:not(.disabled)");

  tabButtons.forEach((button) => {
    button.addEventListener("click", () => {
      container.querySelectorAll(".tab-button").forEach((btn) => {
        btn.classList.remove("active");
      });
      container.querySelectorAll(".tab-pane").forEach((pane) => {
        pane.classList.remove("active");
      });

      button.classList.add("active");
      const tabId = button.getAttribute("data-tab");
      if (tabId) {
        const tabPane = container.querySelector(`#${tabId}-tab`);
        if (tabPane) {
          tabPane.classList.add("active");
        }
      }
    });
  });
}
