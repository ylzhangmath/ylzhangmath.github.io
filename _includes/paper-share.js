const frame = document.querySelector(".paper-document");
const pdfSource = document.querySelector(".paper-source");
document.addEventListener("webviewerloaded", async (event) => {
  if (event.detail.source !== frame.contentWindow) return;
  const viewer = frame.contentWindow.PDFViewerApplication;
  frame.contentWindow.PDFViewerApplicationOptions.setAll({
    annotationEditorMode: -1,
    sidebarViewOnLoad: 0,
    defaultZoomValue: window.matchMedia("(max-width: {{ site.mobile_breakpoint }})").matches ? "page-width" : "auto"
  });
  await viewer.initializedPromise;
  try {
    await viewer.open({ url: pdfSource.href });
  } catch {
    frame.src = pdfSource.href;
  }
}, { once: true });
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
    copyStatus.textContent = "Link copied";
  } catch {
    copyStatus.textContent = "Copy the address from your browser’s address bar.";
  }
  feedbackTimer = setTimeout(() => { copyStatus.textContent = ""; }, 4000);
});
