import { driver, type Driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

const SEEN = "tour-seen";
export const tourSeen = () => localStorage.getItem(SEEN) !== null;

const STEPS: DriveStep[] = [
  { popover: { title: "Data for a home, anywhere", description: "Choose a place and download its PV, weather and electricity prices. This takes five short steps." } },
  { element: ".map-frame", popover: { title: "Choose the place", description: "Click the map or drag the pin. You can also search for a town above the map.", side: "right" } },
  { element: ".map-tools", popover: { title: "See where there is data", description: "These views show where PV, weather and prices are available, and how well our methods did in the places we tested.", side: "bottom" } },
  { element: ".quality", popover: { title: "Check the quality", description: "Every source is graded for your place, with the reason next to it.", side: "top" } },
  { element: ".form", popover: { title: "Choose what you need", description: "Set the period and the panel. <b>All</b> gives everything in one zip, and the other tabs give single files.<br><br>PV needs your own free key to CAMS. The app shows how to get one, and the key stays on this device.", side: "left" } },
  { element: ".submit", popover: { title: "Download", description: "Each download becomes a job below this button, with the progress of every source. Sunlight takes minutes, so you can choose another place in the meantime.", side: "left" } },
];

let tour: Driver | null = null;

export function startTour() {
  if (tour?.isActive()) return;
  tour = driver({
    steps: STEPS, showProgress: true, progressText: "{{current}} of {{total}}", nextBtnText: "Next", prevBtnText: "Back", doneBtnText: "Start",
    showButtons: ["next", "previous"], overlayOpacity: 0.5, stagePadding: 6, stageRadius: 8, popoverClass: "tour",
    disableActiveInteraction: true, animate: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    onPopoverRender: ({ footerButtons, previousButton }) => {
      if (tour!.isLastStep()) return;
      const skip = document.createElement("button");
      skip.type = "button";
      skip.className = "skip";
      skip.textContent = "Skip";
      skip.addEventListener("click", () => tour!.destroy());
      footerButtons.insertBefore(skip, previousButton);
    },
    onDestroyed: () => localStorage.setItem(SEEN, "1"),
  });
  tour.drive();
}
