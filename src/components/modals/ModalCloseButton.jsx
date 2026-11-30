import { X } from "lucide-react";

export default function ModalCloseButton({ onClick, disabled = false }) {
  return (
    <button
      type="button"
      className="modal-close-button"
      aria-label="Fermer"
      onClick={onClick}
      disabled={disabled}
    >
      <X size={18} aria-hidden="true" />
    </button>
  );
}
