import { useEffect, useMemo, useState } from "react";
import { Eye, KeyRound, Pencil, Search, Trash2 } from "lucide-react";
import "./DataTable.css";

const actionIcons = {
  Modifier: Pencil,
  Supprimer: Trash2,
  "Mot de passe": KeyRound,
};

function searchableText(value) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.map(searchableText).join(" ");
  if (typeof value === "object")
    return Object.values(value).map(searchableText).join(" ");
  return String(value);
}

function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object")
    return (
      Object.values(value).map(searchableText).filter(Boolean).join(" · ") ||
      "—"
    );
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  return String(value);
}

export default function DataTable({
  columns,
  detailColumns = columns,
  rows = [],
  rowKey = "id",
  actions = [],
  showActions = true,
  searchable = true,
  paginate = true,
  pageSize = 5,
}) {
  const [search, setSearch] = useState("");
  const [detailRow, setDetailRow] = useState(null);
  const [tablePage, setTablePage] = useState(1);
  const detailImageColumn = detailColumns.find(
    (column) => column.detailLayout === "image",
  );
  const visibleDetailColumns = detailColumns.filter(
    (column) => column !== detailImageColumn,
  );
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return rows;
    return rows.filter((row) =>
      searchableText(row).toLocaleLowerCase().includes(query),
    );
  }, [rows, search]);
  const tablePages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const visibleRows = paginate
    ? filteredRows.slice((tablePage - 1) * pageSize, tablePage * pageSize)
    : filteredRows;
  useEffect(() => {
    setTablePage((current) => Math.min(current, tablePages));
  }, [tablePages]);

  return (
    <div className="data-table-section">
      {searchable ? (
        <label className="table-search">
          <Search size={18} aria-hidden="true" />
          <span className="visually-hidden">Rechercher dans ce module</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setTablePage(1);
            }}
            placeholder="Rechercher dans ce module…"
            aria-label="Rechercher dans ce module"
          />
        </label>
      ) : null}
      <div className="table-card">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key || column.label}>{column.label}</th>
              ))}
              {showActions ? (
                <th className="table-actions-header">Actions</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (showActions ? 1 : 0)}
                  className="empty-state"
                >
                  {search.trim()
                    ? "Aucun résultat pour cette recherche."
                    : "Aucune donnée à afficher."}
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr key={row[rowKey]}>
                  {columns.map((column) => (
                    <td key={`${row[rowKey]}-${column.key || column.label}`}>
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                  {showActions ? (
                    <td className="table-actions">
                      {actions
                        .filter(
                          (action) => !action.visible || action.visible(row),
                        )
                        .map((action) => {
                          const Icon =
                            action.icon || actionIcons[action.label];
                          return (
                            <button
                              key={action.label}
                              type="button"
                              className={`table-action-btn table-action-icon ${action.variant || "ghost"}`}
                              onClick={() => action.onClick(row)}
                              title={action.label}
                              aria-label={action.label}
                            >
                              {Icon ? (
                                <Icon size={16} aria-hidden="true" />
                              ) : (
                                action.label
                              )}
                            </button>
                          );
                        })}
                      <button
                        type="button"
                        className="table-action-btn table-action-icon"
                        onClick={() => setDetailRow(row)}
                        title="Détails"
                        aria-label="Détails"
                      >
                        <Eye size={16} aria-hidden="true" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {searchable ? (
        <p className="table-search-count" aria-live="polite">
          {filteredRows.length} résultat{filteredRows.length > 1 ? "s" : ""}
        </p>
      ) : null}
      {paginate && (
        <div className="users-pagination">
          <span>
            {filteredRows.length} résultat(s) · Page {tablePage} sur{" "}
            {tablePages}
          </span>
          <div>
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                setTablePage((current) => Math.max(1, current - 1))
              }
              disabled={tablePage <= 1}
            >
              Précédent
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                setTablePage((current) => Math.min(tablePages, current + 1))
              }
              disabled={tablePage >= tablePages}
            >
              Suivant
            </button>
          </div>
        </div>
      )}

      {detailRow ? (
        <div className="modal-backdrop" onClick={() => setDetailRow(null)}>
          <section
            className={`modal-card table-detail-modal${detailImageColumn ? " table-detail-modal-with-image" : ""}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="table-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="modal-header">
              <h2 id="table-detail-title">Détails</h2>
            </header>
            <div
              className={`table-detail-content${detailImageColumn ? " table-detail-content-with-image" : ""}`}
            >
              {detailImageColumn ? (
                <div className="table-detail-image-panel">
                  {detailImageColumn.render
                    ? detailImageColumn.render(detailRow)
                    : displayValue(detailRow[detailImageColumn.key])}
                </div>
              ) : null}
              <dl className="table-detail-list">
                {visibleDetailColumns.map((column) => (
                  <div
                    className="table-detail-item"
                    key={column.key || column.label}
                  >
                    <dt>{column.label}</dt>
                    <dd>
                      {column.render
                        ? column.render(detailRow)
                        : displayValue(detailRow[column.key])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setDetailRow(null)}
              >
                Fermer
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
