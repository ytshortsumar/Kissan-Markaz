import { useState } from "react";
import { uploadFile, uploadMultipleFiles } from "../utils/api.js";
import "./FileUploader.css";

function isPdfUrl(url) {
  return String(url).toLowerCase().includes(".pdf");
}

export default function FileUploader({
  label,
  helper,
  value,
  onChange,
  multiple = false,
  accept = "image/jpeg,image/png,image/webp,application/pdf",
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const items = multiple
    ? Array.isArray(value)
      ? value.filter(Boolean)
      : []
    : value
      ? [value]
      : [];

  async function handleFileSelect(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setError("");
    setUploading(true);
    try {
      if (multiple) {
        const urls = await uploadMultipleFiles(files);
        onChange([...items, ...urls].slice(0, 6));
      } else {
        const url = await uploadFile(files[0]);
        onChange(url);
      }
    } catch (err) {
      setError(err.message || "Upload failed");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  function handleRemove(index) {
    if (multiple) {
      onChange(items.filter((_, idx) => idx !== index));
    } else {
      onChange("");
    }
  }

  return (
    <div className="km-uploader">
      <div className="km-uploader-top">
        <div>
          <label className="km-uploader-label">{label}</label>
          {helper && <p className="km-uploader-helper">{helper}</p>}
        </div>
        <label className="km-uploader-btn">
          <span className="km-uploader-btn-inner">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            {uploading
              ? "Uploading..."
              : multiple
                ? "Upload Photos / Docs"
                : "Choose File"}
          </span>
          <input
            type="file"
            accept={accept}
            multiple={multiple}
            onChange={handleFileSelect}
            disabled={uploading}
            hidden
          />
        </label>
      </div>

      {error && (
        <p className="km-uploader-error" role="alert">
          {error}
        </p>
      )}

      {items.length > 0 && (
        <div className="km-uploader-previews">
          {items.map((url, idx) => (
            <div key={`${url}-${idx}`} className="km-uploader-item">
              {isPdfUrl(url) ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="km-uploader-pdf"
                >
                  View PDF Document
                </a>
              ) : (
                <a href={url} target="_blank" rel="noreferrer">
                  <img src={url} alt={`${label} ${idx + 1}`} />
                </a>
              )}
              <button
                type="button"
                className="km-uploader-remove"
                onClick={() => handleRemove(idx)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
