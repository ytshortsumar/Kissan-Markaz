import { useEffect } from "react";

const SITE_ORIGIN = "https://kissanmarkaz-website.web.app";
const DEFAULT_SOCIAL_IMAGE = `${SITE_ORIGIN}/logo-512.png`;

function setMetaAttr(selector, attrName, value) {
  const el = document.querySelector(selector);
  if (el && value) {
    el.setAttribute(attrName, value);
  }
}

/**
 * Optimizes Cloudinary image URLs for card thumbnails without modifying stored files.
 */
export function optimizeImageUrl(url, width = 720) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  if (
    raw.includes("res.cloudinary.com/") &&
    raw.includes("/image/upload/") &&
    !/\/image\/upload\/[^/]*w_\d+/.test(raw)
  ) {
    return raw.replace("/image/upload/", `/image/upload/w_${width},c_limit,f_auto,q_auto/`);
  }
  return raw;
}

/**
 * Updates document title, meta description, Open Graph, Twitter cards,
 * canonical URL, robots directive, and optional JSON-LD structured data.
 */
export function usePageSeo({
  title,
  description,
  canonicalPath = "/",
  image = "",
  noIndex = false,
  structuredData = null,
}) {
  useEffect(() => {
    const canonicalUrl = `${SITE_ORIGIN}${canonicalPath.startsWith("/") ? canonicalPath : `/${canonicalPath}`}`;
    const socialImage = image || DEFAULT_SOCIAL_IMAGE;

    if (title) {
      document.title = title;
      setMetaAttr('meta[property="og:title"]', "content", title);
      setMetaAttr('meta[name="twitter:title"]', "content", title);
    }

    if (description) {
      setMetaAttr('meta[name="description"]', "content", description);
      setMetaAttr('meta[property="og:description"]', "content", description);
      setMetaAttr('meta[name="twitter:description"]', "content", description);
    }

    setMetaAttr('meta[property="og:url"]', "content", canonicalUrl);
    setMetaAttr('meta[property="og:image"]', "content", socialImage);
    setMetaAttr('meta[name="twitter:image"]', "content", socialImage);
    setMetaAttr('link[rel="canonical"]', "href", canonicalUrl);

    setMetaAttr(
      'meta[name="robots"]',
      "content",
      noIndex ? "noindex, nofollow" : "index, follow",
    );

    const scriptId = "km-dynamic-jsonld";
    let scriptEl = document.getElementById(scriptId);
    if (structuredData) {
      if (!scriptEl) {
        scriptEl = document.createElement("script");
        scriptEl.id = scriptId;
        scriptEl.type = "application/ld+json";
        document.head.appendChild(scriptEl);
      }
      scriptEl.textContent = JSON.stringify(structuredData);
    } else if (scriptEl) {
      scriptEl.remove();
    }

    return () => {
      const stale = document.getElementById(scriptId);
      if (stale) stale.remove();
    };
  }, [title, description, canonicalPath, image, noIndex, structuredData]);
}
