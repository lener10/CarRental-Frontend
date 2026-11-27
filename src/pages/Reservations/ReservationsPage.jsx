import { useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import ConfirmModal from "../../components/modals/ConfirmModal.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  getReservations,
  createReservation,
  updateReservation,
  deleteReservation,
  updateReservationStatus,
} from "../../services/reservationService.js";
import { getClients } from "../../services/clientService.js";
import { getVehicles } from "../../services/vehicleService.js";
import { getApiError } from "../../services/api.js";
import { useNotification } from "../../components/common/Notification.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const defaultForm = {
  clientId: "",
  vehicleId: "",
  startDate: "",
  endDate: "",
  notes: "",
};
const pageSize = 5;

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("fr-FR");
}

const statusLabels = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  COMPLETED: "Terminée",
};

export default function ReservationsPage() {
  const [reservations, setReservations] = useState([]);
  const [clients, setClients] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [formValues, setFormValues] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [statusTarget, setStatusTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { notify } = useNotification();
  const { hasRole } = useAuth();
  const canManageStatus = hasRole(["ADMIN", "MANAGER"]);
  const canDelete = hasRole("ADMIN");

  const loadReservations = async (targetPage = page, query = search) => {
    setIsLoading(true);
    try {
      const result = await getReservations({
        page: targetPage,
        limit: pageSize,
        q: query.trim() || undefined,
      });
      const items = result.items || [];
      const resultPages = Math.max(1, result.pages || 1);
      setReservations(items);
      setTotal(result.total ?? items.length);
      setPages(resultPages);
      if (targetPage > resultPages) setPage(resultPages);
      setError("");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      setIsLoading(true);
      getReservations({ page, limit: pageSize, q: search.trim() || undefined })
        .then((result) => {
          if (cancelled) return;
          const items = result.items || [];
          const resultPages = Math.max(1, result.pages || 1);
          setReservations(items);
          setTotal(result.total ?? items.length);
          setPages(resultPages);
          if (page > resultPages) setPage(resultPages);
          setError("");
        })
        .catch((err) => {
          if (!cancelled) setError(getApiError(err));
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [page, search]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getClients({ page: 1, limit: 100 }),
      getVehicles({ page: 1, limit: 100 }),
    ])
      .then(async ([clientResult, vehicleResult]) => {
        if (cancelled) return;
        setClients(clientResult.items || []);
        const allVehicles = [...(vehicleResult.items || [])];
        const totalPages = Math.max(1, Number(vehicleResult.pages) || 1);
        if (totalPages > 1) {
          const remainingPages = await Promise.all(
            Array.from({ length: totalPages - 1 }, (_, index) =>
              getVehicles({ page: index + 2, limit: 100 }),
            ),
          );
          remainingPages.forEach((result) =>
            allVehicles.push(...(result.items || [])),
          );
        }
        if (cancelled) return;
        setVehicles(
          allVehicles.filter(
            (vehicle) =>
              String(vehicle.recordStatus || "ACTIVE")
                .trim()
                .toUpperCase() === "ACTIVE" &&
              String(vehicle.conditionStatus || "GOOD")
                .trim()
                .toUpperCase() === "GOOD",
          ),
        );
      })
      .catch((err) => {
        if (!cancelled) setError(getApiError(err));
      })
      .finally(() => {
        if (!cancelled) setResourcesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setError("");
    setFormValues(defaultForm);
    setShowForm(true);
  };

  const openEdit = (reservation) => {
    setEditingId(reservation.id);
    setError("");
    setFormValues({
      clientId: String(reservation.clientId ?? reservation.client?.id ?? ""),
      vehicleId: String(reservation.vehicleId ?? reservation.vehicle?.id ?? ""),
      startDate: reservation.startDate?.slice(0, 10) || "",
      endDate: reservation.endDate?.slice(0, 10) || "",
      notes: reservation.notes || "",
    });
    setShowForm(true);
  };

  const closeForm = () => {
    if (isSubmitting) return;
    setShowForm(false);
    setEditingId(null);
    setError("");
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) => {
      const updated = { ...current, [name]: value };
      if (name === "startDate" && updated.endDate && updated.endDate <= value)
        updated.endDate = "";
      return updated;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    if (formValues.endDate <= formValues.startDate) {
      setError("La date de fin doit être postérieure à la date de début.");
      return;
    }
    if (formValues.startDate < localDateString()) {
      setError("La date de début ne peut pas être dans le passé.");
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        clientId: formValues.clientId,
        vehicleId: formValues.vehicleId,
        startDate: formValues.startDate,
        endDate: formValues.endDate,
        notes: formValues.notes.trim(),
      };
      if (editingId) await updateReservation(editingId, payload);
      else await createReservation(payload);
      setShowForm(false);
      setEditingId(null);
      setFormValues(defaultForm);
      setPage(1);
      await loadReservations(1);
      notify(
        "success",
        editingId
          ? "Reservation modifiee."
          : "Reservation creee en attente de confirmation.",
      );
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmStatusChange = async () => {
    if (!statusTarget || isChangingStatus) return;
    setError("");
    setIsChangingStatus(true);
    try {
      await updateReservationStatus(statusTarget.id, statusTarget.nextStatus);
      setStatusTarget(null);
      await loadReservations();
      notify(
        "success",
        statusTarget.nextStatus === "CONFIRMED"
          ? "Réservation confirmée."
          : "Réservation annulée.",
      );
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsChangingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setError("");
    setIsDeleting(true);
    try {
      await deleteReservation(deleteTarget.id);
      setDeleteTarget(null);
      const targetPage =
        reservations.length === 1 && page > 1 ? page - 1 : page;
      setPage(targetPage);
      await loadReservations(targetPage);
      notify("success", "Reservation supprimee.");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      key: "client",
      label: "Client",
      render: (reservation) =>
        [reservation.client?.firstName, reservation.client?.lastName]
          .filter(Boolean)
          .join(" ") || "—",
    },
    {
      key: "vehicle",
      label: "Véhicule",
      render: (reservation) =>
        reservation.vehicle
          ? `${reservation.vehicle.brand} ${reservation.vehicle.model} · ${reservation.vehicle.registrationNumber}`
          : "—",
    },
    {
      key: "period",
      label: "Période",
      render: (reservation) =>
        `${formatDate(reservation.startDate)} – ${formatDate(reservation.endDate)}`,
    },
    {
      key: "status",
      label: "Statut",
      render: (reservation) => (
        <div className="reservation-status-cell">
          <span
            className={`badge ${reservation.status === "CONFIRMED" ? "badge-success" : reservation.status === "CANCELLED" ? "badge-muted" : "badge-warning"}`}
          >
            {statusLabels[reservation.status] || reservation.status}
          </span>
          {canManageStatus &&
            ["PENDING", "CONFIRMED"].includes(reservation.status) && (
              <div className="reservation-status-actions">
                {reservation.status === "PENDING" && (
                  <button
                    type="button"
                    className="table-action-btn primary"
                    onClick={(event) => {
                      event.stopPropagation();
                      setStatusTarget({
                        ...reservation,
                        nextStatus: "CONFIRMED",
                      });
                    }}
                  >
                    Confirmer
                  </button>
                )}
                <button
                  type="button"
                  className="table-action-btn danger"
                  onClick={(event) => {
                    event.stopPropagation();
                    setStatusTarget({
                      ...reservation,
                      nextStatus: "CANCELLED",
                    });
                  }}
                >
                  Annuler
                </button>
              </div>
            )}
        </div>
      ),
    },
    {
      key: "estimatedTotal",
      label: "Total estimé",
      render: (reservation) =>
        `$${Number(reservation.estimatedTotal || 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}`,
    },
  ];

  const actions = [
    {
      label: "Modifier",
      variant: "primary",
      visible: (reservation) =>
        canManageStatus && reservation.status === "PENDING",
      onClick: openEdit,
    },
    {
      label: "Supprimer",
      variant: "danger",
      visible: (reservation) => canDelete && reservation.status === "PENDING",
      onClick: (reservation) => {
        setError("");
        setDeleteTarget(reservation);
      },
    },
  ];

  const fields = [
    {
      name: "clientId",
      label: "Client",
      type: "select",
      required: true,
      options: [
        {
          value: "",
          label: resourcesLoading
            ? "Chargement des clients…"
            : "Choisir un client",
        },
        ...clients.map((client) => ({
          value: String(client.id),
          label: `${client.firstName} ${client.lastName} · ${client.phone || client.email || client.id}`,
        })),
      ],
    },
    {
      name: "vehicleId",
      label: "Véhicule",
      type: "select",
      required: true,
      options: [
        {
          value: "",
          label: resourcesLoading
            ? "Chargement des véhicules…"
            : "Choisir un véhicule",
        },
        ...vehicles.map((vehicle) => ({
          value: String(vehicle.id),
          label: `${vehicle.brand} ${vehicle.model} · ${vehicle.registrationNumber}${vehicle.available ? " — disponible maintenant" : " — indisponible maintenant"}`,
        })),
      ],
    },
    {
      name: "startDate",
      label: "Date de début",
      type: "date",
      required: true,
      min: localDateString(),
    },
    {
      name: "endDate",
      label: "Date de fin",
      type: "date",
      required: true,
      min: formValues.startDate || localDateString(),
    },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Réservations"
        subtitle="Consultez les demandes et gérez les confirmations."
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Ajouter une réservation
          </button>
        }
      />
      {error && !showForm && !statusTarget && !deleteTarget && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <div className="users-toolbar">
        <label className="users-search">
          <span>Rechercher une réservation</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Client, marque, modèle ou immatriculation"
          />
        </label>
      </div>
      {isLoading && <p role="status">Chargement des réservations…</p>}
      <DataTable
        columns={columns}
        rows={reservations}
        rowKey="id"
        actions={actions}
        searchable={false}
        paginate={false}
      />
      <div className="users-pagination">
        <span>
          {total} réservation(s) · Page {page} sur {pages}
        </span>
        <div>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={isLoading || page <= 1}
          >
            Précédent
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setPage((current) => Math.min(pages, current + 1))}
            disabled={isLoading || page >= pages}
          >
            Suivant
          </button>
        </div>
      </div>

      {showForm ? (
        <div className="modal-backdrop" onClick={closeForm}>
          <div
            className="modal-card modal-card-large"
            onClick={(event) => event.stopPropagation()}
          >
            <EntityForm
              title={
                editingId
                  ? "Modifier la reservation"
                  : "Ajouter une reservation"
              }
              fields={fields}
              values={formValues}
              error={error}
              isSubmitting={isSubmitting}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={closeForm}
              submitLabel={editingId ? "Enregistrer" : "Ajouter"}
            />
          </div>
        </div>
      ) : null}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Supprimer la reservation"
        message={`Supprimer la demande de ${deleteTarget?.client?.firstName || ""} ${deleteTarget?.client?.lastName || ""} ?`}
        error={deleteTarget ? error : ""}
        isSubmitting={isDeleting}
        submittingText="Suppression..."
        confirmText="Supprimer"
        onConfirm={handleDelete}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setError("");
          }
        }}
      />

      <ConfirmModal
        isOpen={Boolean(statusTarget)}
        title={
          statusTarget?.nextStatus === "CONFIRMED"
            ? "Confirmer la réservation"
            : "Annuler la réservation"
        }
        message={
          statusTarget?.nextStatus === "CONFIRMED"
            ? `Confirmer la réservation de ${statusTarget.client?.firstName || ""} ${statusTarget.client?.lastName || ""} ?`
            : `Annuler la réservation de ${statusTarget?.client?.firstName || ""} ${statusTarget?.client?.lastName || ""} ?`
        }
        error={statusTarget ? error : ""}
        isSubmitting={isChangingStatus}
        submittingText="Mise à jour…"
        confirmText={
          statusTarget?.nextStatus === "CONFIRMED"
            ? "Confirmer"
            : "Annuler la réservation"
        }
        onConfirm={confirmStatusChange}
        onCancel={() => {
          if (!isChangingStatus) {
            setStatusTarget(null);
            setError("");
          }
        }}
      />
    </div>
  );
}
