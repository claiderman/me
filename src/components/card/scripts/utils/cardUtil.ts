export function setupResponsiveCardGridUtil(
  gridSelector: string = ".cards-grid",
) {
  const updateGridColumns = () => {
    const grids = document.querySelectorAll(gridSelector);
    const isMobile = window.innerWidth <= 768;

    grids.forEach((grid) => {
      if (isMobile) {
        (grid as HTMLElement).style.gridTemplateColumns = "1fr";
      } else {
        (grid as HTMLElement).style.gridTemplateColumns = "";
      }
    });
  };

  updateGridColumns();

  window.addEventListener("resize", updateGridColumns);
}
