import { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import ConfirmModal from "../../components/modals/ConfirmModal.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  createExpense,
  deleteExpense,
  getExpenses,
  updateExpense,
} from "../../services/expenseService.js";
import { getAllSuppliers } from "../../services/supplierService.js";
import { getApiError } from "../../services/api.js";

const PAGE_SIZE = 5;
const defaultForm = {
  supplierId: "",
  category: "",
  description: "",
  amount: "",
  expenseDate: "",
  paymentMethod: "CARD",
};
const expenseCategories = [
  "Entretien",
  "Carburant",
  "Assurance",
  "Réparation",
  "Nettoyage",
  "Administration",
  "Autre",
];

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [formValues, setFormValues] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [pageError, setPageError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const result = await getExpenses({
        page,
        limit: PAGE_SIZE,
        q: debouncedSearch,
      });
      setExpenses(result.items || []);
      setTotal(result.total ?? (result.items || []).length);
      setPages(Math.max(1, result.pages || 1));
    } catch (err) {
      setPageError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  useEffect(() => {
    getAllSuppliers()
      .then(setSuppliers)
      .catch((err) => setPageError(getApiError(err)));
  }, []);

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
    setError("");
  };
  const openCreate = () => {
    setEditingId(null);
    setError("");
    setFormValues(defaultForm);
    setShowForm(true);
  };
  const openEdit = (expense) => {
    setEditingId(expense.id);
    setError("");
    setFormValues({
      supplierId: expense.supplierId || "",
      category: expense.category || "",
      description: expense.description || "",
      amount: expense.amount ?? "",
      expenseDate: expense.expenseDate || "",
      paymentMethod: expense.paymentMethod || "CARD",
    });
    setShowForm(true);
  };
  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) => ({ ...current, [name]: value }));
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    const payload = {
      ...formValues,
      supplierId: formValues.supplierId || null,
      category: formValues.category.trim(),
      description: formValues.description.trim() || undefined,
      amount: Number(formValues.amount),
    };
    try {
      if (editingId) await updateExpense(editingId, payload);
      else await createExpense(payload);
      closeForm();
      setFormValues(defaultForm);
      setEditingId(null);
      if (!editingId && page !== 1) setPage(1);
      else await loadExpenses();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSaving(false);
    }
  };
  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setPageError("");
    try {
      await deleteExpense(deleteTarget.id);
      setDeleteTarget(null);
      if (expenses.length === 1 && page > 1) setPage((current) => current - 1);
      else await loadExpenses();
    } catch (err) {
      setPageError(getApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: "category", label: "Catégorie" },
    { key: "description", label: "Description" },
    { key: "expenseDate", label: "Date" },
    { key: "paymentMethod", label: "Mode de paiement" },
    {
      key: "amount",
      label: "Montant",
      render: (expense) => `$${Number(expense.amount).toFixed(2)}`,
    },
  ];
  const actions = [
    { label: "Modifier", variant: "primary", onClick: openEdit },
    { label: "Supprimer", variant: "danger", onClick: setDeleteTarget },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Dépenses"
        subtitle="Suivez les frais de fonctionnement et d’entretien."
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Ajouter une dépense
          </button>
        }
      />
      {pageError ? (
        <p className="error-message" role="alert">
          {pageError}
        </p>
      ) : null}
      <label className="table-search">
        <span className="visually-hidden">Rechercher les dépenses</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher une dépense…"
          aria-label="Rechercher les dépenses"
        />
      </label>
      {loading ? (
        <p role="status">Chargement des dépenses…</p>
      ) : (
        <DataTable
          columns={columns}
          rows={expenses}
          rowKey="id"
          actions={actions}
          searchable={false}
          paginate={false}
        />
      )}
      {!loading && (
        <div className="users-pagination">
          <span>
            {total} dépense(s) · Page {page} sur {pages}
          </span>
          <div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
            >
              Précédent
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={() => setPage((current) => Math.min(pages, current + 1))}
              disabled={page >= pages}
            >
              Suivant
            </button>
          </div>
        </div>
      )}

      {showForm ? (
        <div className="modal-backdrop" onClick={closeForm}>
          <div
            className="modal-card modal-card-large"
            onClick={(event) => event.stopPropagation()}
          >
            <EntityForm
              title={editingId ? "Modifier une dépense" : "Ajouter une dépense"}
              fields={[
                {
                  name: "supplierId",
                  label: "Fournisseur",
                  type: "select",
                  options: [
                    { value: "", label: "Aucun fournisseur" },
                    ...suppliers.map((supplier) => ({
                      value: supplier.id,
                      label: supplier.name,
                    })),
                  ],
                },
                {
                  name: "category",
                  label: "Catégorie",
                  type: "select",
                  required: true,
                  options: [
                    { value: "", label: "Sélectionner une catégorie" },
                    ...expenseCategories.map((category) => ({
                      value: category,
                      label: category,
                    })),
                  ],
                },
                {
                  name: "description",
                  label: "Description",
                  type: "textarea",
                  maxLength: 1000,
                },
                {
                  name: "amount",
                  label: "Montant",
                  type: "number",
                  required: true,
                  min: "0.01",
                  step: "0.01",
                },
                {
                  name: "expenseDate",
                  label: "Date de la dépense",
                  type: "date",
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
              ]}
              values={formValues}
              error={error}
              isSubmitting={saving}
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
        title="Supprimer la dépense"
        message={`Voulez-vous vraiment supprimer la dépense « ${deleteTarget?.category} » ? Cette action sera inscrite à l’historique.`}
        error={deleteTarget ? pageError : ""}
        isSubmitting={deleting}
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteTarget(null);
          setPageError("");
        }}
        confirmText={deleting ? "Suppression…" : "Supprimer"}
      />
    </div>
  );
}
