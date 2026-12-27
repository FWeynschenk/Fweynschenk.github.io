// Shared by /games/ and the pages about each game.
const $$ = (s) => [...document.querySelectorAll(s)];

// Theme. Picking what the system already uses goes back to following the system.
const dark = matchMedia("(prefers-color-scheme: dark)"), themes = $$(".themes button");
const root = document.documentElement;
const system = () => dark.matches ? "dark" : "light";
const current = () => root.classList.contains("retro") ? "retro" : root.dataset.theme ?? system();
const mark = () => { for (const b of themes) b.setAttribute("aria-pressed", String(b.dataset.theme === current())); };
for (const b of themes) b.onclick = () => {
  const pick = b.dataset.theme, save = pick === system() ? "" : pick;
  if (pick === current()) return;
  try { save ? localStorage.setItem("flwe-games-theme", save) : localStorage.removeItem("flwe-games-theme"); } catch {}
  const change = () => { window.applyTheme(save); mark(); };
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(change);
  else change();
};
dark.addEventListener("change", mark);
mark();

// Games played on this device: every link that starts a game has data-play.
const KEY = "flwe-games-played";
export const played = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
document.addEventListener("click", (e) => {
  const path = e.target.closest?.("a[data-play]")?.pathname;
  if (!path) return;
  try { localStorage.setItem(KEY, JSON.stringify([path, ...played().filter((p) => p !== path)].slice(0, 5))); } catch {}
});
