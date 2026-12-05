const frame = document.querySelector(".paper-document");
document.addEventListener("webviewerloaded", async (event) => {
  if (event.detail.source !== frame.contentWindow) return;
  const viewerDocument = frame.contentDocument;
  const stylesheet = viewerDocument.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = frame.dataset.styleHref;
  const reveal = () => frame.classList.remove("is-loading");
  stylesheet.addEventListener("load", reveal, { once: true });
  stylesheet.addEventListener("error", reveal, { once: true });
  viewerDocument.head.append(stylesheet);
  // Keep the keyboard find panel available outside the hidden toolbar.
  viewerDocument.getElementById("mainContainer").append(viewerDocument.getElementById("findbar"));
  const viewer = frame.contentWindow.PDFViewerApplication;
  frame.contentWindow.PDFViewerApplicationOptions.setAll({
    annotationEditorMode: -1,
    sidebarViewOnLoad: 0,
    defaultZoomValue: window.matchMedia("(max-width: {{ site.mobile_breakpoint }})").matches ? "page-width" : "auto"
  });
  await viewer.initializedPromise;
  viewer.eventBus.on("documentinit", () => {
    const indicator = document.querySelector(".paper-page-number");
    let hideTimer;
    function hideAfterPause() {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => indicator.classList.remove("is-visible"), 1000);
    }
    viewer.eventBus.on("pagechanging", ({ pageNumber }) => {
      indicator.textContent = pageNumber + " / " + viewer.pagesCount;
      indicator.classList.add("is-visible");
      hideAfterPause();
    });
    viewerDocument.getElementById("viewerContainer").addEventListener("scroll", () => {
      if (indicator.classList.contains("is-visible")) hideAfterPause();
    }, { passive: true });
  }, { once: true });
  try {
    await viewer.open({ url: new URL(frame.dataset.pdf, document.baseURI).href });
  } catch {
    reveal();
    frame.src = frame.dataset.pdf;
  }
}, { once: true });
frame.addEventListener("load", () => {
  // A browser without PDF.js module support can still open the original PDF.
  if (!frame.contentWindow.PDFViewerApplication) {
    frame.classList.remove("is-loading");
    frame.src = frame.dataset.pdf;
  }
}, { once: true });
frame.classList.add("is-loading");
frame.src = frame.dataset.viewer;
frame.hidden = false;

const copyButton = document.querySelector(".paper-tools button");
const copyStatus = document.querySelector(".paper-tools [role=status]");
let feedbackTimer;

copyButton.hidden = false;
copyButton.addEventListener("click", async () => {
  clearTimeout(feedbackTimer);
  try {
    await navigator.clipboard.writeText(location.origin + location.pathname);
    copyButton.classList.add("is-copied");
    copyStatus.textContent = "Link copied";
  } catch {
    copyButton.classList.remove("is-copied");
    copyStatus.textContent = "Copy the address from your browser’s address bar.";
  }
  feedbackTimer = setTimeout(() => {
    copyStatus.textContent = "";
    copyButton.classList.remove("is-copied");
  }, 4000);
});
