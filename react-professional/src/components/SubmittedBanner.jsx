import "./SubmittedBanner.css";

export default function SubmittedBanner({
  title = "Form Submitted Successfully",
  subtitle = "",
  buttonLabel = "Submit Another",
  onAction,
  extraLink,
}) {
  return (
    <div className="km-submitted-box" role="status">
      <div className="km-submitted-badge">
        <span className="km-submitted-check" aria-hidden="true">
          &#10003;
        </span>
        <span>{title}</span>
      </div>
      {subtitle && <p className="km-submitted-sub">{subtitle}</p>}
      <div className="km-submitted-actions">
        {extraLink}
        {onAction && (
          <button
            type="button"
            className="km-submitted-btn"
            onClick={onAction}
          >
            {buttonLabel}
          </button>
        )}
      </div>
    </div>
  );
}
