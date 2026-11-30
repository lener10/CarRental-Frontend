import ModalCloseButton from "../modals/ModalCloseButton.jsx";

export default function EntityForm({
  title,
  fields,
  values,
  onChange,
  onSubmit,
  onCancel,
  submitLabel = "Enregistrer",
  isSubmitting = false,
  error = "",
  children,
}) {
  return (
    <form className="entity-form" onSubmit={onSubmit}>
      {onCancel ? <ModalCloseButton onClick={onCancel} /> : null}
      <div className="form-header">
        <h3>{title}</h3>
      </div>
      {error ? (
        <p className="error-message" role="alert">
          {error}
        </p>
      ) : null}
      <div className="form-grid">
        {fields.map((field) => {
          const commonProps = {
            name: field.name,
            value: values[field.name] ?? "",
            onChange,
            placeholder: field.placeholder,
            required: field.required,
            minLength: field.minLength,
            maxLength: field.maxLength,
            min: field.min,
            max: field.max,
            step: field.step,
            inputMode: field.inputMode,
            pattern: field.pattern,
          };
          if (field.type === "select") {
            return (
              <label key={field.name} className="field-group form-field">
                <span>{field.label}</span>
                <select {...commonProps}>
                  {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            );
          }
          if (field.type === "textarea") {
            return (
              <label
                key={field.name}
                className="field-group form-field full-width"
              >
                <span>{field.label}</span>
                <textarea {...commonProps} rows={field.rows || 4} />
              </label>
            );
          }
          return (
            <label key={field.name} className="field-group form-field">
              <span>{field.label}</span>
              <input {...commonProps} type={field.type || "text"} />
            </label>
          );
        })}
      </div>
      {children}
      <div className="modal-actions form-actions">
        {onCancel ? (
          <button type="button" className="secondary-button" onClick={onCancel}>
            {"Annuler"}
          </button>
        ) : null}
        <button
          type="submit"
          className="primary-button"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Enregistrement…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
