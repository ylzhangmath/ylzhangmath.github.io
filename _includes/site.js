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
