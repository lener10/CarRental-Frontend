import { useEffect, useState } from "react";
import { History } from "lucide-react";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import ConfirmModal from "../../components/modals/ConfirmModal.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  createClient,
  deleteClient,
  getClientRentalHistory,
  getClients,
  updateClient,
} from "../../services/clientService.js";
import { getApiError } from "../../services/api.js";
import { getPayments } from "../../services/paymentService.js";
import { getReservations } from "../../services/reservationService.js";
import { sanitizePhoneNumber } from "../../utils/phoneNumber.js";

const defaultForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  identityNumber: "",
  licenseNumber: "",
};
const pageSize = 5;
const rentalStatusLabels = {
  ONGOING: "En cours",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};
const reservationStatusLabels = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  COMPLETED: "Terminée",
};
const paymentEntryLabels = { PAYMENT: "Paiement", REFUND: "Remboursement" };

function formatRentalDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function formatAmount(value) {
  return `$${Number(value || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function ClientsPage() {
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [formValues, setFormValues] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [historyClient, setHistoryClient] = useState(null);
  const [history, setHistory] = useState({
    items: [],
    total: 0,
    page: 1,
    pages: 1,
  });
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [reservationHistory, setReservationHistory] = useState([]);
  const [reservationHistoryPage, setReservationHistoryPage] = useState(1);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [paymentHistoryPage, setPaymentHistoryPage] = useState(1);
  const [historyExtraLoading, setHistoryExtraLoading] = useState(false);

  const loadClients = async (targetPage = page, query = search) => {
    setIsLoading(true);
    try {
      const result = await getClients({
        page: targetPage,
        limit: pageSize,
        q: query.trim() || undefined,
      });
      const items = result.items || [];
      const resultPages = Math.max(1, result.pages || 1);
      setClients(items);
      setTotal(result.total ?? items.length);
      setPages(resultPages);
      if (targetPage > resultPages) setPage(resultPages);
      setError("");
    } catch (err) {
      setError(getApiError(err));
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      setIsLoading(true);
      getClients({ page, limit: pageSize, q: search.trim() || undefined })
        .then((result) => {
          if (cancelled) return;
          const items = result.items || [];
          const resultPages = Math.max(1, result.pages || 1);
          setClients(items);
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
    if (!historyClient) return undefined;
    let cancelled = false;
    setHistoryLoading(true);
    setHistoryError("");
    getClientRentalHistory(historyClient.id, {
      page: historyPage,
      limit: pageSize,
    })
      .then((result) => {
        if (!cancelled) setHistory(result);
      })
      .catch((err) => {
        if (!cancelled) setHistoryError(getApiError(err));
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [historyClient?.id, historyPage]);

  useEffect(() => {
    if (!historyClient) return undefined;
    let cancelled = false;
    setHistoryExtraLoading(true);
    Promise.all([
      getReservations({ page: 1, limit: 100 }),
      getPayments({ page: 1, limit: 100 }),
    ])
      .then(([reservationResult, paymentResult]) => {
        if (cancelled) return;
        const clientId = String(historyClient.id);
        setReservationHistory(
          (reservationResult.items || []).filter(
            (reservation) =>
              String(reservation.clientId ?? reservation.client?.id ?? "") ===
              clientId,
          ),
        );
        setPaymentHistory(
          (paymentResult.items || []).filter((payment) => {
            const paymentClientId = String(
              payment.rental?.clientId ??
                payment.rental?.client?.id ??
                payment.clientId ??
                payment.client?.id ??
                "",
            );
            return paymentClientId === clientId;
          }),
        );
      })
      .catch((err) => {
        if (!cancelled) setHistoryError(getApiError(err));
      })
      .finally(() => {
        if (!cancelled) setHistoryExtraLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [historyClient?.id]);

  const openHistory = (client) => {
    setHistoryClient(client);
    setHistoryPage(1);
    setReservationHistoryPage(1);
    setPaymentHistoryPage(1);
    setHistory({ items: [], total: 0, page: 1, pages: 1 });
    setHistoryError("");
  };
  const closeHistory = () => setHistoryClient(null);

  const openCreate = () => {
    setEditingId(null);
    setError("");
    setFormValues(defaultForm);
    setShowForm(true);
  };
  const openEdit = (client) => {
    setError("");
    setEditingId(client.id);
    setFormValues({
      firstName: client.firstName || "",
      lastName: client.lastName || "",
      email: client.email || "",
      phone: client.phone || "",
      address: client.address || "",
      identityNumber: client.identityNumber || "",
      licenseNumber: client.licenseNumber || "",
    });
    setShowForm(true);
  };
  const closeForm = () => {
    if (isSubmitting) return;
    setShowForm(false);
    setError("");
  };
  const handleChange = (event) => {
    const { name, value } = event.target;
    const normalizedValue =
      name === "phone" ? sanitizePhoneNumber(value) : value;
    setFormValues((current) => ({ ...current, [name]: normalizedValue }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    const payload = {
      ...formValues,
      email: formValues.email.trim() || null,
      identityNumber: formValues.identityNumber.trim() || null,
      licenseNumber: formValues.licenseNumber.trim() || null,
    };
    try {
      if (editingId) await updateClient(editingId, payload);
      else await createClient(payload);
    } catch (err) {
      setError(getApiError(err));
      setIsSubmitting(false);
      return;
    }
    setShowForm(false);
    setFormValues(defaultForm);
    setEditingId(null);
    setPage(1);
    try {
      await loadClients(1);
    } catch {
      setError("Client enregistré, mais la liste n’a pas pu être actualisée.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setError("");
    setIsDeleting(true);
    try {
      await deleteClient(deleteTarget.id);
      const nextPage = clients.length === 1 && page > 1 ? page - 1 : page;
      setDeleteTarget(null);
      setPage(nextPage);
      await loadClients(nextPage);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    { key: "firstName", label: "Prénom" },
    { key: "lastName", label: "Nom" },
    {
      key: "email",
      label: "Adresse e-mail",
      render: (client) => client.email || "—",
    },
    { key: "phone", label: "Téléphone" },
  ];
  const detailColumns = [
    ...columns,
    { key: "address", label: "Adresse" },
    { key: "identityNumber", label: "Pièce d’identité" },
    { key: "licenseNumber", label: "Numéro de permis" },
    {
      key: "registeredAt",
      label: "Inscrit le",
      render: (client) =>
        client.registeredAt
          ? new Date(client.registeredAt).toLocaleDateString()
          : "—",
    },
  ];
  const actions = [
    {
      label: "Historique des locations",
      icon: History,
      variant: "primary",
      onClick: openHistory,
    },
    { label: "Modifier", variant: "primary", onClick: openEdit },
    {
      label: "Supprimer",
      variant: "danger",
      onClick: (client) => {
        setError("");
        setDeleteTarget(client);
      },
    },
  ];
  const rentalColumns = [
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
      label: "Départ",
      render: (rental) => formatRentalDate(rental.startAt),
    },
    {
      key: "expectedReturnAt",
      label: "Retour prévu",
      render: (rental) => formatRentalDate(rental.expectedReturnAt),
    },
    {
      key: "actualReturnAt",
      label: "Retour réel",
      render: (rental) => formatRentalDate(rental.actualReturnAt),
    },
    {
      key: "totalAmount",
      label: "Montant",
      render: (rental) => formatAmount(rental.totalAmount),
    },
    {
      key: "status",
      label: "Statut",
      render: (rental) => rentalStatusLabels[rental.status] || rental.status,
    },
  ];
  const reservationHistoryColumns = [
    {
      key: "vehicle",
      label: "Véhicule",
      render: (reservation) =>
        reservation.vehicle
          ? `${reservation.vehicle.brand} ${reservation.vehicle.model} · ${reservation.vehicle.registrationNumber}`
          : "—",
    },
    {
      key: "startDate",
      label: "Début",
      render: (reservation) => formatRentalDate(reservation.startDate),
    },
    {
      key: "endDate",
      label: "Fin",
      render: (reservation) => formatRentalDate(reservation.endDate),
    },
    {
      key: "estimatedTotal",
      label: "Montant estimé",
      render: (reservation) => formatAmount(reservation.estimatedTotal),
    },
    {
      key: "status",
      label: "Statut",
      render: (reservation) =>
        reservationStatusLabels[reservation.status] || reservation.status,
    },
  ];
  const paymentHistoryColumns = [
    {
      key: "rental",
      label: "Location",
      render: (payment) =>
        payment.rental
          ? `${payment.rental.vehicle?.brand || ""} ${payment.rental.vehicle?.model || ""}`.trim() ||
            `#${payment.rentalId}`
          : `#${payment.rentalId}`,
    },
    {
      key: "amount",
      label: "Montant",
      render: (payment) => formatAmount(payment.amount),
    },
    {
      key: "type",
      label: "Type",
      render: (payment) =>
        paymentEntryLabels[payment.entryType] ||
        payment.entryType ||
        "Paiement",
    },
    {
      key: "paymentMethod",
      label: "Méthode",
      render: (payment) => payment.paymentMethod || "—",
    },
    {
      key: "paidAt",
      label: "Date",
      render: (payment) => formatRentalDate(payment.paidAt),
    },
  ];
  const reservationHistoryPages = Math.max(
    1,
    Math.ceil(reservationHistory.length / pageSize),
  );
  const paymentHistoryPages = Math.max(
    1,
    Math.ceil(paymentHistory.length / pageSize),
  );

  return (
    <div className="page-stack">
      <PageHeader
        title="Clients"
        subtitle="Gérez les clients et leurs coordonnées."
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Ajouter un client
          </button>
        }
      />
      {error && !showForm && !deleteTarget && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <div className="users-toolbar">
        <label className="users-search">
          <span>Rechercher un client</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Nom, e-mail ou téléphone"
          />
        </label>
      </div>
      {isLoading && <p role="status">Chargement des clients…</p>}
      <DataTable
        columns={columns}
        detailColumns={detailColumns}
        rows={clients}
        rowKey="id"
        actions={actions}
        searchable={false}
        paginate={false}
      />
      <div className="users-pagination">
        <span>
          {total} client(s) · Page {page} sur {pages}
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
              title={editingId ? "Modifier un client" : "Ajouter un client"}
              fields={[
                {
                  name: "firstName",
                  label: "Prénom",
                  required: true,
                  maxLength: 100,
                },
                {
                  name: "lastName",
                  label: "Nom",
                  required: true,
                  maxLength: 100,
                },
                {
                  name: "email",
                  label: "Adresse e-mail",
                  type: "email",
                  maxLength: 190,
                },
                {
                  name: "phone",
                  label: "Téléphone",
                  type: "tel",
                  inputMode: "tel",
                  pattern: "(?=.*[0-9])\\+?[0-9().\\s-]{1,40}",
                  placeholder: "(+509) 3456 6454",
                  required: true,
                  maxLength: 40,
                },
                { name: "address", label: "Adresse", type: "textarea" },
                {
                  name: "identityNumber",
                  label: "Pièce d’identité",
                  maxLength: 100,
                },
                {
                  name: "licenseNumber",
                  label: "Numéro de permis",
                  maxLength: 100,
                },
              ]}
              values={formValues}
              error={error}
              isSubmitting={isSubmitting}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={closeForm}
              submitLabel={
                editingId ? "Enregistrer les modifications" : "Ajouter"
              }
            />
          </div>
        </div>
      ) : null}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Supprimer le client"
        message={`Voulez-vous vraiment supprimer ${deleteTarget?.firstName || ""} ${deleteTarget?.lastName || ""} ?`}
        error={deleteTarget ? error : ""}
        isSubmitting={isDeleting}
        submittingText="Suppression…"
        onConfirm={handleDelete}
        onCancel={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setError("");
          }
        }}
        confirmText="Supprimer"
      />
      {historyClient ? (
        <div className="modal-backdrop" onClick={closeHistory}>
          <section
            className="modal-card modal-card-large table-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="client-rental-history-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="modal-header">
              <h2 id="client-rental-history-title">
                Historique des locations — {historyClient.firstName}{" "}
                {historyClient.lastName}
              </h2>
            </header>
            {historyError ? (
              <p className="error-message" role="alert">
                {historyError}
              </p>
            ) : null}
            <div className="history-accordion">
              <div className="history-section-card">
                <div className="form-header">
                  <h3>Locations</h3>
                </div>
                {historyLoading ? (
                  <p role="status">Chargement des locations…</p>
                ) : (
                  <>
                    <p className="table-search-count">
                      {history.total} location(s)
                    </p>
                    <DataTable
                      columns={rentalColumns}
                      rows={history.items || []}
                      rowKey="id"
                      searchable={false}
                      paginate={false}
                      showActions={false}
                    />
                    <div className="users-pagination">
                      <span>
                        Page {historyPage} sur {Math.max(1, history.pages || 1)}
                      </span>
                      <div>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            setHistoryPage((current) =>
                              Math.max(1, current - 1),
                            )
                          }
                          disabled={historyPage <= 1}
                        >
                          Précédent
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            setHistoryPage((current) =>
                              Math.min(history.pages || 1, current + 1),
                            )
                          }
                          disabled={historyPage >= (history.pages || 1)}
                        >
                          Suivant
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="history-section-card">
                <div className="form-header">
                  <h3>Réservations</h3>
                </div>
                {historyExtraLoading ? (
                  <p role="status">Chargement des réservations…</p>
                ) : (
                  <>
                    <p className="table-search-count">
                      {reservationHistory.length} réservation(s)
                    </p>
                    <DataTable
                      columns={reservationHistoryColumns}
                      rows={reservationHistory.slice(
                        (reservationHistoryPage - 1) * pageSize,
                        reservationHistoryPage * pageSize,
                      )}
                      rowKey="id"
                      searchable={false}
                      paginate={false}
                      showActions={false}
                    />
                    <div className="users-pagination">
                      <span>
                        Page {reservationHistoryPage} sur{" "}
                        {reservationHistoryPages}
                      </span>
                      <div>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            setReservationHistoryPage((current) =>
                              Math.max(1, current - 1),
                            )
                          }
                          disabled={reservationHistoryPage <= 1}
                        >
                          Précédent
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            setReservationHistoryPage((current) =>
                              Math.min(
                                reservationHistoryPages,
                                current + 1,
                              ),
                            )
                          }
                          disabled={
                            reservationHistoryPage >= reservationHistoryPages
                          }
                        >
                          Suivant
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="history-section-card">
                <div className="form-header">
                  <h3>Paiements</h3>
                </div>
                {historyExtraLoading ? (
                  <p role="status">Chargement des paiements…</p>
                ) : (
                  <>
                    <p className="table-search-count">
                      {paymentHistory.length} paiement(s)
                    </p>
                    <DataTable
                      columns={paymentHistoryColumns}
                      rows={paymentHistory.slice(
                        (paymentHistoryPage - 1) * pageSize,
                        paymentHistoryPage * pageSize,
                      )}
                      rowKey="id"
                      searchable={false}
                      paginate={false}
                      showActions={false}
                    />
                    <div className="users-pagination">
                      <span>
                        Page {paymentHistoryPage} sur {paymentHistoryPages}
                      </span>
                      <div>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            setPaymentHistoryPage((current) =>
                              Math.max(1, current - 1),
                            )
                          }
                          disabled={paymentHistoryPage <= 1}
                        >
                          Précédent
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={() =>
                            setPaymentHistoryPage((current) =>
                              Math.min(paymentHistoryPages, current + 1),
                            )
                          }
                          disabled={paymentHistoryPage >= paymentHistoryPages}
                        >
                          Suivant
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeHistory}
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
