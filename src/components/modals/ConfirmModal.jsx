import ModalCloseButton from "./ModalCloseButton.jsx";

export default function ConfirmModal({
  isOpen,
  title,
  message,
  onConfirm,
  onCancel,
  confirmText = "Confirmer",
  cancelText = "Annuler",
  error = "",
  isSubmitting = false,
  submittingText = "En cours…",
}) {
  if (!isOpen) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={isSubmitting ? undefined : onCancel}
    >
      <div className="modal-card" onClick={(event) => event.stopPropagation()}>
        <ModalCloseButton onClick={onCancel} disabled={isSubmitting} />
        <div className="modal-header">
          <h3>{title}</h3>
        </div>
        <p className="modal-message">{message}</p>
        {error ? (
          <p className="error-message" role="alert">
            {error}
          </p>
        ) : null}
        <div className="modal-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className="danger-button"
            onClick={onConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting ? submittingText : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
