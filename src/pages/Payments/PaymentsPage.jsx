import { useEffect, useState } from "react";
import { HandCoins } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  getPayments,
  getRentalBalance,
  createPayment,
  refundRental,
} from "../../services/paymentService.js";
import { getRentals } from "../../services/rentalService.js";
import { getApiError } from "../../services/api.js";
import { useNotification } from "../../components/common/Notification.jsx";

const pageSize = 5;
const methodLabels = {
  CASH: "Espèces",
  CARD: "Carte",
  BANK_TRANSFER: "Virement",
  OTHER: "Autre",
};

function money(value) {
  return `$${Number(value || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function refundableAmount(payment) {
  return payment.entryType === "PAYMENT" && !payment.rentalHasRefund
    ? Math.max(0, Number(payment.rentalRefundableAmount || 0))
    : 0;
}

async function getAllRentals() {
  const first = await getRentals({ page: 1, limit: 100 });
  const items = [...(first.items || [])];
  const pages = Math.max(1, Number(first.pages) || 1);
  if (pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) =>
        getRentals({ page: i + 2, limit: 100 }),
      ),
    );
    rest.forEach((result) => items.push(...(result.items || [])));
  }
  return items;
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formValues, setFormValues] = useState({
    rentalId: "",
    amount: "",
    paymentMethod: "CASH",
    reference: "",
    notes: "",
  });
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [selectedBalance, setSelectedBalance] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundReason, setRefundReason] = useState("");
  const [refundKey, setRefundKey] = useState("");
  const [refundError, setRefundError] = useState("");
  const [isRefunding, setIsRefunding] = useState(false);
  const { hasRole } = useAuth();
  const { notify } = useNotification();
  const canRefund = hasRole(["ADMIN", "MANAGER"]);

  const loadPayments = async (targetPage = page, query = search) => {
    setIsLoading(true);
    try {
      const result = await getPayments({
        page: targetPage,
        limit: pageSize,
        q: query.trim() || undefined,
      });
      const resultPages = Math.max(1, Number(result.pages) || 1);
      setPayments(result.items || []);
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
      getPayments({ page, limit: pageSize, q: search.trim() || undefined })
        .then((result) => {
          if (cancelled) return;
          const resultPages = Math.max(1, Number(result.pages) || 1);
          setPayments(result.items || []);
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
    getAllRentals()
      .then((items) => {
        if (!cancelled)
          setRentals(
            items.filter((rental) => {
              if (rental.status === "CANCELLED") return false;
              if (
                (rental.payments || []).some(
                  (payment) => payment.entryType === "REFUND",
                )
              )
                return false;
              const netPaid = (rental.payments || []).reduce(
                (sum, payment) =>
                  sum +
                  (payment.entryType === "REFUND" ? -1 : 1) *
                    Number(payment.amount || 0),
                0,
              );
              return Number(rental.totalAmount || 0) - netPaid > 0;
            }),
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

  useEffect(() => {
    if (!formValues.rentalId) {
      setSelectedBalance(null);
      return undefined;
    }
    let cancelled = false;
    getRentalBalance(formValues.rentalId)
      .then((balance) => {
        if (!cancelled) setSelectedBalance(balance);
      })
      .catch((err) => {
        if (!cancelled) {
          setSelectedBalance(null);
          setFormError(getApiError(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [formValues.rentalId]);

  const openCreate = () => {
    setFormError("");
    setSelectedBalance(null);
    setFormValues({
      rentalId: "",
      amount: "",
      paymentMethod: "CASH",
      reference: "",
      notes: "",
    });
    setIdempotencyKey(crypto.randomUUID());
    setShowForm(true);
  };

  const closeForm = () => {
    if (isSubmitting) return;
    setShowForm(false);
    setFormError("");
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) =>
      name === "rentalId"
        ? { ...current, rentalId: value, amount: "" }
        : { ...current, [name]: value },
    );
    if (name === "rentalId") setFormError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    const amountText = String(formValues.amount).trim();
    const amount = Math.round(Number(amountText) * 100);
    const balance = Math.round(Number(selectedBalance?.balance || 0) * 100);
    if (
      !/^\d+(?:\.\d{1,2})?$/.test(amountText) ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      setFormError(
        "Saisissez un montant positif avec au maximum deux décimales.",
      );
      return;
    }
    if (amount > balance) {
      setFormError(
        `Le montant dépasse le solde restant de ${money(selectedBalance?.balance)}.`,
      );
      return;
    }
    setIsSubmitting(true);
    try {
      await createPayment({
        rentalId: formValues.rentalId,
        amount: amount / 100,
        paymentMethod: formValues.paymentMethod,
        reference: formValues.reference.trim() || undefined,
        notes: formValues.notes.trim() || undefined,
        idempotencyKey,
      });
      setShowForm(false);
      setPage(1);
      await Promise.all([
        loadPayments(1),
        getAllRentals().then((items) =>
          setRentals(
            items.filter((rental) => {
              if (rental.status === "CANCELLED") return false;
              const netPaid = (rental.payments || []).reduce(
                (sum, payment) =>
                  sum +
                  (payment.entryType === "REFUND" ? -1 : 1) *
                    Number(payment.amount || 0),
                0,
              );
              return Number(rental.totalAmount || 0) - netPaid > 0;
            }),
          ),
        ),
      ]);
      notify("success", "Paiement enregistré.");
    } catch (err) {
      setFormError(getApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openRefund = (payment) => {
    if (refundableAmount(payment) <= 0) return;
    setRefundTarget(payment);
    setRefundReason("");
    setRefundKey(crypto.randomUUID());
    setRefundError("");
  };

  const handleRefund = async (event) => {
    event.preventDefault();
    if (!refundTarget || isRefunding) return;
    if (!refundReason.trim()) {
      setRefundError("Le motif du remboursement est obligatoire.");
      return;
    }
    setIsRefunding(true);
    setRefundError("");
    try {
      await refundRental(refundTarget.rentalId, {
        reason: refundReason.trim(),
        idempotencyKey: refundKey,
      });
      setRefundTarget(null);
      await Promise.all([
        loadPayments(),
        getAllRentals().then((items) =>
          setRentals(
            items.filter((rental) => {
              if (rental.status === "CANCELLED") return false;
              if (
                (rental.payments || []).some(
                  (payment) => payment.entryType === "REFUND",
                )
              )
                return false;
              const netPaid = (rental.payments || []).reduce(
                (sum, payment) =>
                  sum +
                  (payment.entryType === "REFUND" ? -1 : 1) *
                    Number(payment.amount || 0),
                0,
              );
              return Number(rental.totalAmount || 0) - netPaid > 0;
            }),
          ),
        ),
      ]);
      notify("success", "Remboursement enregistré dans le journal.");
    } catch (err) {
      setRefundError(getApiError(err));
    } finally {
      setIsRefunding(false);
    }
  };

  const columns = [
    { key: "id", label: "N°" },
    {
      key: "rental",
      label: "Location / Client",
      render: (payment) => (
        <span>
          #{payment.rentalId}
          {payment.rental?.client
            ? ` · ${payment.rental.client.firstName} ${payment.rental.client.lastName}`
            : ""}
        </span>
      ),
    },
    {
      key: "entryType",
      label: "Opération",
      render: (payment) => (
        <span
          className={`badge ${payment.entryType === "REFUND" ? "badge-muted" : "badge-success"}`}
        >
          {payment.entryType === "REFUND" ? "Remboursement" : "Encaissement"}
        </span>
      ),
    },
    {
      key: "amount",
      label: "Montant",
      render: (payment) =>
        `${payment.entryType === "REFUND" ? "−" : "+"}${money(payment.amount)}`,
    },
    {
      key: "paymentMethod",
      label: "Mode",
      render: (payment) =>
        methodLabels[payment.paymentMethod] || payment.paymentMethod,
    },
    {
      key: "reference",
      label: "Référence",
      render: (payment) => payment.reference || "—",
    },
    {
      key: "paidAt",
      label: "Date",
      render: (payment) =>
        payment.paidAt ? new Date(payment.paidAt).toLocaleString("fr-FR") : "—",
    },
    {
      key: "receivedBy",
      label: "Reçu par",
      render: (payment) =>
        [payment.receivedBy?.firstName, payment.receivedBy?.lastName]
          .filter(Boolean)
          .join(" ") || "—",
    },
  ];

  const actions = [
    {
      label: "Rembourser la location",
      icon: HandCoins,
      variant: "danger",
      visible: (payment) =>
        canRefund &&
        payment.entryType === "PAYMENT" &&
        refundableAmount(payment) > 0,
      onClick: openRefund,
    },
  ];

  const fields = [
    {
      name: "rentalId",
      label: "Location",
      type: "select",
      required: true,
      options: [
        {
          value: "",
          label: resourcesLoading
            ? "Chargement des locations…"
            : "Choisir une location avec un solde",
        },
        ...rentals.map((rental) => ({
          value: String(rental.id),
          label: `#${rental.id} · ${rental.client?.firstName || ""} ${rental.client?.lastName || ""} · ${rental.vehicle?.brand || ""} ${rental.vehicle?.model || ""} · Solde ${money((Number(rental.totalAmount) - (rental.payments || []).reduce((sum, payment) => sum + (payment.entryType === "REFUND" ? -1 : 1) * Number(payment.amount || 0), 0)).toFixed(2))}`,
        })),
      ],
    },
    {
      name: "amount",
      label: "Montant",
      type: "number",
      min: "0.01",
      step: "0.01",
      required: true,
    },
    {
      name: "paymentMethod",
      label: "Mode de paiement",
      type: "select",
      required: true,
      options: [
        { value: "CASH", label: "Espèces" },
        { value: "CARD", label: "Carte" },
        { value: "BANK_TRANSFER", label: "Virement bancaire" },
        { value: "OTHER", label: "Autre" },
      ],
    },
    { name: "reference", label: "Référence (facultative)", maxLength: 150 },
    { name: "notes", label: "Notes", type: "textarea", maxLength: 1000 },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Paiements"
        subtitle="Consultez les encaissements, les soldes et les remboursements."
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Enregistrer un paiement
          </button>
        }
      />
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <label className="users-search">
        <span>Rechercher un paiement</span>
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Location, client, référence ou mode"
        />
      </label>
      {isLoading && <p role="status">Chargement des paiements…</p>}
      <DataTable
        columns={columns}
        rows={payments}
        rowKey="id"
        actions={actions}
        searchable={false}
        paginate={false}
      />
      <div className="users-pagination">
        <span>
          {total} opération(s) · Page {page} sur {pages}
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
              title="Enregistrer un paiement"
              fields={fields}
              values={formValues}
              error={formError}
              isSubmitting={isSubmitting}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={closeForm}
              submitLabel="Enregistrer"
            />
          </div>
        </div>
      )}

      {refundTarget && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isRefunding) setRefundTarget(null);
          }}
        >
          <form
            className="modal-card"
            onClick={(event) => event.stopPropagation()}
            onSubmit={handleRefund}
          >
            <div className="modal-header">
              <h3>Rembourser la location #{refundTarget.rentalId}</h3>
            </div>
            <p className="modal-message">
              Un remboursement intégral du montant net encaissé sera enregistré.
              Aucun transfert bancaire ne sera déclenché automatiquement.
            </p>
            {refundError && (
              <p className="error-message" role="alert">
                {refundError}
              </p>
            )}
            <label className="field-group form-field">
              <span>Motif</span>
              <textarea
                value={refundReason}
                onChange={(event) => setRefundReason(event.target.value)}
                maxLength={500}
                rows={3}
                required
              />
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setRefundTarget(null)}
                disabled={isRefunding}
              >
                Fermer
              </button>
              <button
                type="submit"
                className="danger-button"
                disabled={isRefunding}
              >
                {isRefunding ? "Enregistrement…" : "Confirmer le remboursement"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
