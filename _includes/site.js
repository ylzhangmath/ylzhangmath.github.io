const menu = document.querySelector(".mobile-menu");

document.addEventListener("click", (event) => {
  if (menu.open && !menu.contains(event.target)) {
    menu.open = false;
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.open && menu.getClientRects().length) {
    menu.open = false;
    menu.querySelector("summary").focus();
    event.preventDefault();
  }
});

for (const paper of document.querySelectorAll(".publication-list li[id], .dissertation[id]")) {
  const title = paper.querySelector("a, strong").textContent;
  const link = document.createElement("a");
  link.className = "paper-permalink";
  link.href = location.pathname + "#" + paper.id;
  link.textContent = "Copy link";
  link.setAttribute("aria-label", "Copy link to " + title);

  const status = document.createElement("span");
  status.setAttribute("role", "status");
  status.className = "copy-status";
  paper.append(link, status);

  let clearStatus;
  link.addEventListener("click", async (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(link.href);
      status.textContent = "Copied";
    } catch {
      location.hash = paper.id;
      status.textContent = "Copy the address from your browser.";
    }
    clearTimeout(clearStatus);
    clearStatus = setTimeout(() => { status.textContent = ""; }, 4000);
  });
}
