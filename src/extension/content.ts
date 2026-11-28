import { Readability } from "@mozilla/readability";

function capturePageExcerpt() {
  try {
    const url = window.location.href;
    if (!url.startsWith("http://") && !url.startsWith("https://")) return;

    const metaDesc =
      document.querySelector('meta[name="description"]')?.getAttribute("content") ||
      document.querySelector('meta[property="og:description"]')?.getAttribute("content") ||
      "";

    let readableExcerpt = "";
    try {
      const clonedDoc = document.cloneNode(true) as Document;
      const article = new Readability(clonedDoc, { charThreshold: 120 }).parse();
      if (article?.textContent) {
        readableExcerpt = article.textContent.replace(/\s+/g, " ").trim().slice(0, 280);
      }
    } catch {
      // Fallback to meta description
    }

    const summary = [metaDesc.trim(), readableExcerpt]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 340);

    if (!summary && !document.title) return;

    chrome.runtime.sendMessage({
      type: "CHRONO_PAGE_SUMMARY",
      url,
      title: document.title,
      summary,
    });
  } catch {
    // Ignore restricted frames
  }
}

if (document.readyState === "complete") {
  setTimeout(capturePageExcerpt, 1200);
} else {
  window.addEventListener("load", () => setTimeout(capturePageExcerpt, 1200), { once: true });
}
