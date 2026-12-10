import { useEffect, useState } from "react";
import { Activity, RefreshCw, Search } from "lucide-react";
import PageHeader from "../components/common/PageHeader.jsx";
import DataTable from "../components/tables/DataTable.jsx";
import { getApiError } from "../services/api.js";
import { getActivityLogs } from "../services/activityLogService.js";
import "./ActivityLogs.css";

const pageSize = 20;
const actionLabels = {
  CREATE: "Création",
  UPDATE: "Modification",
  DELETE: "Suppression",
  RESET_PASSWORD: "Réinitialisation du mot de passe",
  COMPLETE: "Retour enregistré",
  CANCEL: "Annulation",
  PAYMENT: "Paiement reçu",
  REFUND: "Remboursement",
};
const reservationStatusLabels = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  COMPLETED: "Terminée",
};
const entityLabels = {
  user: "Utilisateur",
  client: "Client",
  vehicle: "Véhicule",
  category: "Catégorie",
  reservation: "Réservation",
  rental: "Location",
  payment: "Paiement",
  expense: "Dépense",
  supplier: "Fournisseur",
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}

function userName(user) {
  if (!user) return "Utilisateur supprimé";
  return (
    user.username ||
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.email ||
    "Utilisateur"
  );
}

function reservationStatus(log) {
  if (String(log.entityType || "").toLowerCase() !== "reservation") return "";
  return String(
    log.details?.status ??
      log.details?.statut ??
      log.details?.newStatus ??
      log.details?.toStatus ??
      "",
  ).toUpperCase();
}

function actionClass(log) {
  const action = String(log.action || "").toUpperCase();
  const status = reservationStatus(log);

  if (action === "DELETE") return "activity-badge activity-badge-danger";
  if (status === "CANCELLED" || action === "CANCEL")
    return "activity-badge activity-badge-muted";
  if (status === "CONFIRMED" || ["CONFIRM", "CONFIRMED"].includes(action))
    return "activity-badge activity-badge-info";
  if (action === "UPDATE" || action === "REFUND")
    return "activity-badge activity-badge-warning";
  if (action === "CREATE" || action === "PAYMENT")
    return "activity-badge activity-badge-success";
  return "activity-badge activity-badge-info";
}

function actionLabel(log) {
  const action = String(log.action || "");
  const actionKey = action.toUpperCase();
  const entityType = String(log.entityType || "").toLowerCase();
  const isStatusChange = [
    "STATUS",
    "STATUT",
    "STATUS_CHANGE",
    "UPDATE_STATUS",
  ].includes(actionKey);

  if (entityType === "reservation" && isStatusChange) {
    const statusLabel =
      reservationStatusLabels[reservationStatus(log)];
    return statusLabel ? `Statut : ${statusLabel}` : "Changement de statut";
  }

  return actionLabels[action] || action || "—";
}

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    getActivityLogs({ page, limit: pageSize, q: query || undefined })
      .then((result) => {
        if (cancelled) return;
        const resultPages = Math.max(1, Number(result.pages) || 1);
        setLogs(result.items || []);
        setTotal(Number(result.total) || 0);
        setPages(resultPages);
        setError("");
        if (page > resultPages) setPage(resultPages);
      })
      .catch((err) => {
        if (cancelled) return;
        setLogs([]);
        setTotal(0);
        setPages(1);
        setError(getApiError(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, query, refreshKey]);

  const handleSearchChange = (event) => {
    const value = event.target.value;
    setSearch(value);
    setLoading(value.trim() !== query || page > 1);
    setError("");
  };

  const changePage = (nextPage) => {
    setLoading(true);
    setError("");
    setPage(nextPage);
  };

  const refreshLogs = () => {
    setLoading(true);
    setError("");
    setRefreshKey((current) => current + 1);
  };

  const columns = [
    {
      key: "createdAt",
      label: "Date et heure",
      render: (log) => formatDate(log.createdAt),
    },
    { key: "user", label: "Utilisateur", render: (log) => userName(log.user) },
    {
      key: "action",
      label: "Action",
      render: (log) => (
        <span className={actionClass(log)}>{actionLabel(log)}</span>
      ),
    },
    {
      key: "entityType",
      label: "Élément",
      render: (log) => entityLabels[log.entityType] || log.entityType || "—",
    },
    {
      key: "entityId",
      label: "Référence",
      render: (log) => (log.entityId ? `#${log.entityId}` : "—"),
    },
  ];
  const detailColumns = [
    ...columns,
    {
      key: "ipAddress",
      label: "Adresse IP",
      render: (log) => log.ipAddress || "—",
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Journal d’activité"
        subtitle="Consultez les opérations récentes effectuées dans le système."
        action={
          <button
            type="button"
            className="secondary-button activity-refresh-button"
            onClick={refreshLogs}
            disabled={loading}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Actualiser
          </button>
        }
      />

      <section className="activity-summary panel-card">
        <div className="activity-summary-icon">
          <Activity size={20} aria-hidden="true" />
        </div>
        <div>
          <p className="eyebrow">Historique système</p>
          <strong>
            {total.toLocaleString("fr-FR")} activité{total > 1 ? "s" : ""}
          </strong>
          <span>Les événements les plus récents apparaissent en premier.</span>
        </div>
      </section>

      <section className="panel-card activity-log-card">
        <div className="panel-header">
          <div>
            <p className="eyebrow">Traçabilité</p>
            <h3>Opérations enregistrées</h3>
          </div>
          <span className="activity-page-indicator">
            Page {page} / {pages}
          </span>
        </div>

        <label className="table-search activity-search">
          <Search size={18} aria-hidden="true" />
          <span className="visually-hidden">
            Rechercher une action ou un type d’élément
          </span>
          <input
            type="search"
            value={search}
            onChange={handleSearchChange}
            placeholder="Rechercher une action ou un type d’élément…"
            aria-label="Rechercher une action ou un type d’élément"
          />
        </label>

        {error ? (
          <p className="error-message" role="alert">
            {error}
          </p>
        ) : null}
        {loading ? (
          <p className="activity-loading" role="status">
            Chargement du journal d’activité…
          </p>
        ) : error ? (
          <div className="activity-error-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={refreshLogs}
            >
              Réessayer
            </button>
          </div>
        ) : logs.length ? (
          <>
            <DataTable
              columns={columns}
              detailColumns={detailColumns}
              rows={logs}
              rowKey="id"
              searchable={false}
              paginate={false}
            />
            <div className="users-pagination">
              <span>
                {total.toLocaleString("fr-FR")} activité(s) · Page {page} sur{" "}
                {pages}
              </span>
              <div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => changePage(Math.max(1, page - 1))}
                  disabled={page <= 1 || loading}
                >
                  Précédent
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => changePage(Math.min(pages, page + 1))}
                  disabled={page >= pages || loading}
                >
                  Suivant
                </button>
              </div>
            </div>
          </>
        ) : (
          <p className="dashboard-empty-state">
            {query
              ? "Aucune activité ne correspond à cette recherche."
              : "Aucune activité enregistrée pour le moment."}
          </p>
        )}
      </section>
    </div>
  );
}
