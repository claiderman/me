export default function initAccordions() {
  // Esperar a que el DOM esté completamente cargado
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeAccordions);
  } else {
    initializeAccordions();
  }
}

function initializeAccordions() {
  // Inicializa todos los acordeones en el documento
  initAccordionsInContainer(document);
}

/**
 * Inicializa los acordeones dentro de un contenedor específico
 * @param {HTMLElement|Document} container - El contenedor donde buscar los acordeones
 */
export function initAccordionsInContainer(container) {
  const accordionHeaders = container.querySelectorAll(".accordion-header");

  accordionHeaders.forEach((header) => {
    // El contenido puede vivir junto al botón (accordion-item) o dentro del
    // contenedor cuando el botón está envuelto en un encabezado.
    const wrapper = header.closest(".accordion-container");
    const content = (wrapper?.querySelector(":scope > .accordion-content") ??
      header.nextElementSibling) as HTMLElement | null;

    if (!content) return;

    const isExpanded = header.getAttribute("aria-expanded") === "true";

    // Solo configurar si no está ya configurado
    if (!header.hasAttribute("aria-expanded")) {
      header.setAttribute("aria-expanded", "false");
      content.setAttribute("aria-hidden", "true");

      // Asegurarse de que el contenido tenga altura cero inicialmente
      if (content instanceof HTMLElement && !content.style.maxHeight) {
        content.style.maxHeight = "0px";
      }
    } else if (isExpanded) {
      content.style.maxHeight = "none";
    }

    // Remover listener anterior si existe
    const newHeader = header.cloneNode(true);
    header.parentNode?.replaceChild(newHeader, header);

    newHeader.addEventListener("click", () => {
      const isExpanded = newHeader.getAttribute("aria-expanded") === "true";

      // Toggle estados
      newHeader.setAttribute("aria-expanded", String(!isExpanded));
      content.setAttribute("aria-hidden", String(isExpanded));

      // Ajustar altura máxima para animación: se mide el contenido real y, al
      // terminar, la altura vuelve a "none" para que no se recorte si cambia
      // el ancho de la ventana.
      if (!isExpanded) {
        content.style.maxHeight = `${content.scrollHeight}px`;
        const settle = (event: TransitionEvent) => {
          if (event.propertyName !== "max-height") return;
          content.style.maxHeight = "none";
          content.removeEventListener("transitionend", settle);
        };
        content.addEventListener("transitionend", settle);
      } else {
        if (content.style.maxHeight === "none") {
          content.style.maxHeight = `${content.scrollHeight}px`;
          // Forzar un reflow para que la transición tenga un punto de partida.
          void content.offsetHeight;
        }
        content.style.maxHeight = "0px";
      }

      // Animar el ícono del acordeón
      const icon = newHeader.querySelector(".accordion-icon");
      if (icon && icon instanceof HTMLElement) {
        if (!isExpanded) {
          icon.classList.add("rotated");
        } else {
          icon.classList.remove("rotated");
        }
      }
    });
  });
}
