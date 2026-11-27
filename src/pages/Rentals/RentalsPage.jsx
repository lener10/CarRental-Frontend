import { useEffect, useState } from "react";
import { Ban, Undo2 } from "lucide-react";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import ConfirmModal from "../../components/modals/ConfirmModal.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  getRentals,
  createRental,
  completeRental,
  cancelRental,
} from "../../services/rentalService.js";
import { getClients } from "../../services/clientService.js";
import { getVehicles } from "../../services/vehicleService.js";
import { getReservations } from "../../services/reservationService.js";
import { getApiError } from "../../services/api.js";
import { useNotification } from "../../components/common/Notification.jsx";

const pageSize = 5;
const defaultForm = {
  reservationId: "",
  clientId: "",
  vehicleId: "",
  startAt: "",
  expectedReturnAt: "",
  notes: "",
};
const statusLabels = {
  ONGOING: "En cours",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};

function localDateTimeValue(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

async function getAllPages(fetchPage) {
  const first = await fetchPage(1);
  const items = [...(first.items || [])];
  const pages = Math.max(1, Number(first.pages) || 1);
  if (pages > 1) {
    const remaining = await Promise.all(
      Array.from({ length: pages - 1 }, (_, index) => fetchPage(index + 2)),
    );
    remaining.forEach((result) => items.push(...(result.items || [])));
  }
  return items;
}

export default function RentalsPage() {
  const [rentals, setRentals] = useState([]);
  const [clients, setClients] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [formValues, setFormValues] = useState(defaultForm);
  const [showForm, setShowForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [returnTarget, setReturnTarget] = useState(null);
  const [actualReturnAt, setActualReturnAt] = useState(localDateTimeValue());
  const [returnError, setReturnError] = useState("");
  const [isReturning, setIsReturning] = useState(false);
  const { notify } = useNotification();

  const loadRentals = async (targetPage = page, query = search) => {
    setIsLoading(true);
    try {
      const result = await getRentals({
        page: targetPage,
        limit: pageSize,
        q: query.trim() || undefined,
      });
      const resultPages = Math.max(1, Number(result.pages) || 1);
      setRentals(result.items || []);
      setPages(resultPages);
      setTotal(result.total ?? result.items?.length ?? 0);
      if (targetPage > resultPages) setPage(resultPages);
      setError("");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setIsLoading(true);
      getRentals({ page, limit: pageSize, q: search.trim() || undefined })
        .then((result) => {
          if (cancelled) return;
          const resultPages = Math.max(1, Number(result.pages) || 1);
          setRentals(result.items || []);
          setPages(resultPages);
          setTotal(result.total ?? result.items?.length ?? 0);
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
      clearTimeout(timer);
    };
  }, [page, search]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getAllPages((targetPage) => getClients({ page: targetPage, limit: 100 })),
      getAllPages((targetPage) =>
        getVehicles({ page: targetPage, limit: 100 }),
      ),
      getAllPages((targetPage) =>
        getReservations({ page: targetPage, limit: 100 }),
      ),
    ])
      .then(([clientItems, vehicleItems, reservationItems]) => {
        if (cancelled) return;
        setClients(clientItems);
        setVehicles(
          vehicleItems.filter(
            (vehicle) =>
              String(vehicle.recordStatus || "ACTIVE").toUpperCase() ===
                "ACTIVE" &&
              String(vehicle.conditionStatus || "GOOD").toUpperCase() ===
                "GOOD",
          ),
        );
        setReservations(
          reservationItems.filter(
            (reservation) => reservation.status === "CONFIRMED",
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
    setFormError("");
    setFormValues({ ...defaultForm, startAt: localDateTimeValue() });
    setShowForm(true);
  };

  const closeForm = () => {
    if (isSubmitting) return;
    setShowForm(false);
    setFormError("");
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) => {
      if (name === "reservationId") {
        const reservation = reservations.find(
          (item) => String(item.id) === value,
        );
        if (!reservation)
          return { ...current, reservationId: "", clientId: "", vehicleId: "" };
        return {
          ...current,
          reservationId: value,
          clientId: String(
            reservation.clientId ?? reservation.client?.id ?? "",
          ),
          vehicleId: String(
            reservation.vehicleId ?? reservation.vehicle?.id ?? "",
          ),
          startAt: `${String(reservation.startDate).slice(0, 10)}T09:00`,
          expectedReturnAt: `${String(reservation.endDate).slice(0, 10)}T17:00`,
        };
      }
      return { ...current, [name]: value };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    if (new Date(formValues.expectedReturnAt) <= new Date(formValues.startAt)) {
      setFormError("La date de retour doit être postérieure au départ.");
      return;
    }
    setIsSubmitting(true);
    try {
      const payload = {
        ...(formValues.reservationId
          ? { reservationId: formValues.reservationId }
          : { clientId: formValues.clientId, vehicleId: formValues.vehicleId }),
        startAt: formValues.startAt,
        expectedReturnAt: formValues.expectedReturnAt,
        notes: formValues.notes.trim() || undefined,
      };
      await createRental(payload);
      setShowForm(false);
      setFormValues(defaultForm);
      setPage(1);
      await loadRentals(1);
      notify("success", "Location créée.");
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmCancel = async () => {
    if (!cancelTarget || isCancelling) return;
    setIsCancelling(true);
    setError("");
    try {
      await cancelRental(cancelTarget.id);
      setCancelTarget(null);
      await loadRentals();
      notify("success", "Location annulée.");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsCancelling(false);
    }
  };

  const confirmReturn = async () => {
    if (!returnTarget || isReturning) return;
    setReturnError("");
    if (
      !actualReturnAt ||
      new Date(actualReturnAt) < new Date(returnTarget.startAt)
    ) {
      setReturnError(
        "La date de retour doit être égale ou postérieure au départ.",
      );
      return;
    }
    setIsReturning(true);
    try {
      await completeRental(returnTarget.id, actualReturnAt);
      setReturnTarget(null);
      await loadRentals();
      notify("success", "Retour enregistré. Le montant final a été recalculé.");
    } catch (err) {
      setReturnError(getApiError(err));
    } finally {
      setIsReturning(false);
    }
  };

  const columns = [
    {
      key: "client",
      label: "Client",
      render: (rental) =>
        [rental.client?.firstName, rental.client?.lastName]
          .filter(Boolean)
          .join(" ") || "—",
    },
    {
      key: "vehicle",
      label: "Véhicule",
      render: (rental) =>
        rental.vehicle
          ? `${rental.vehicle.brand} ${rental.vehicle.model} · ${rental.vehicle.registrationNumber}`
          : "—",
    },
    {
      key: "startAt",
      label: "Début",
      render: (rental) => formatDate(rental.startAt),
    },
    {
      key: "expectedReturnAt",
      label: "Retour prévu",
      render: (rental) => formatDate(rental.expectedReturnAt),
    },
    {
      key: "actualReturnAt",
      label: "Retour réel",
      render: (rental) => formatDate(rental.actualReturnAt),
    },
    {
      key: "totalAmount",
      label: "Total",
      render: (rental) =>
        `$${Number(rental.totalAmount || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    },
    {
      key: "status",
      label: "Statut",
      render: (rental) => (
        <span
          className={`badge ${rental.status === "COMPLETED" ? "badge-success" : rental.status === "CANCELLED" ? "badge-muted" : "badge-warning"}`}
        >
          {statusLabels[rental.status] || rental.status}
        </span>
      ),
    },
  ];

  const actions = [
    {
      label: "Enregistrer le retour",
      icon: Undo2,
      variant: "primary",
      visible: (rental) => rental.status === "ONGOING",
      onClick: (rental) => {
        setReturnTarget(rental);
        setActualReturnAt(localDateTimeValue());
        setReturnError("");
      },
    },
    {
      label: "Annuler",
      icon: Ban,
      variant: "danger",
      visible: (rental) => rental.status === "ONGOING",
      onClick: (rental) => {
        setCancelTarget(rental);
        setError("");
      },
    },
  ];

  const fields = [
    {
      name: "reservationId",
      label: "Réservation confirmée (facultatif)",
      type: "select",
      options: [
        {
          value: "",
          label: resourcesLoading ? "Chargement…" : "Créer sans réservation",
        },
        ...reservations.map((reservation) => ({
          value: String(reservation.id),
          label: `#${reservation.id} · ${reservation.client?.firstName || ""} ${reservation.client?.lastName || ""} · ${reservation.vehicle?.brand || ""} ${reservation.vehicle?.model || ""} (${reservation.startDate} → ${reservation.endDate})`,
        })),
      ],
    },
    {
      name: "clientId",
      label: "Client",
      type: "select",
      required: !formValues.reservationId,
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
      required: !formValues.reservationId,
      options: [
        {
          value: "",
          label: resourcesLoading
            ? "Chargement des véhicules…"
            : "Choisir un véhicule",
        },
        ...vehicles.map((vehicle) => ({
          value: String(vehicle.id),
          label: `${vehicle.brand} ${vehicle.model} · ${vehicle.registrationNumber}`,
        })),
      ],
    },
    {
      name: "startAt",
      label: "Date et heure de départ",
      type: "datetime-local",
      required: true,
    },
    {
      name: "expectedReturnAt",
      label: "Date et heure de retour prévue",
      type: "datetime-local",
      required: true,
    },
    { name: "notes", label: "Notes", type: "textarea" },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Locations"
        subtitle="Suivez les locations, enregistrez les retours et gérez les annulations."
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Ajouter une location
          </button>
        }
      />
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <label className="users-search">
        <span>Rechercher une location</span>
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Client, véhicule ou immatriculation"
        />
      </label>
      {isLoading && <p role="status">Chargement des locations…</p>}
      <DataTable
        columns={columns}
        rows={rentals}
        rowKey="id"
        actions={actions}
        searchable={false}
        paginate={false}
      />
      <div className="users-pagination">
        <span>
          {total} location(s) · Page {page} sur {pages}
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

      {showForm && (
        <div className="modal-backdrop" onClick={closeForm}>
          <div
            className="modal-card modal-card-large"
            onClick={(event) => event.stopPropagation()}
          >
            <EntityForm
              title="Ajouter une location"
              fields={fields}
              values={formValues}
              error={formError}
              isSubmitting={isSubmitting}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={closeForm}
              submitLabel="Créer la location"
            />
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(cancelTarget)}
        title="Annuler la location"
        message={`Annuler la location de ${cancelTarget?.client?.firstName || ""} ${cancelTarget?.client?.lastName || ""} ? Une location commencée ou déjà payée ne peut pas être annulée.`}
        error={cancelTarget ? error : ""}
        isSubmitting={isCancelling}
        submittingText="Annulation…"
        confirmText="Annuler la location"
        onConfirm={confirmCancel}
        onCancel={() => {
          if (!isCancelling) {
            setCancelTarget(null);
            setError("");
          }
        }}
      />

      {returnTarget && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isReturning) setReturnTarget(null);
          }}
        >
          <section
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rental-return-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <h3 id="rental-return-title">Enregistrer le retour</h3>
            </div>
            <p className="modal-message">
              Indiquez la date réelle de retour du véhicule{" "}
              {returnTarget.vehicle?.registrationNumber || ""}. Le serveur
              recalculera la durée et le montant final.
            </p>
            {returnError && (
              <p className="error-message" role="alert">
                {returnError}
              </p>
            )}
            <label className="field-group form-field">
              <span>Date et heure réelles du retour</span>
              <input
                type="datetime-local"
                value={actualReturnAt}
                min={localDateTimeValue(new Date(returnTarget.startAt))}
                onChange={(event) => setActualReturnAt(event.target.value)}
                required
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setReturnTarget(null)}
                disabled={isReturning}
              >
                Fermer
              </button>
              <button
                type="button"
                className="primary-button"
                onClick={confirmReturn}
                disabled={isReturning}
              >
                {isReturning ? "Enregistrement…" : "Enregistrer le retour"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
