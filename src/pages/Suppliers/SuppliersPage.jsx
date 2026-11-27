import { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import ConfirmModal from "../../components/modals/ConfirmModal.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  createSupplier,
  deleteSupplier,
  getSuppliers,
  updateSupplier,
} from "../../services/supplierService.js";
import { getApiError } from "../../services/api.js";
import { sanitizePhoneNumber } from "../../utils/phoneNumber.js";

const PAGE_SIZE = 5;
const defaultForm = {
  name: "",
  supplierType: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
};

export default function SuppliersPage() {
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

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const result = await getSuppliers({
        page,
        limit: PAGE_SIZE,
        q: debouncedSearch,
      });
      setSuppliers(result.items || []);
      setTotal(result.total ?? (result.items || []).length);
      setPages(Math.max(1, result.pages || 1));
    } catch (err) {
      setPageError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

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
  const openEdit = (supplier) => {
    setEditingId(supplier.id);
    setError("");
    setFormValues({
      name: supplier.name || "",
      supplierType: supplier.supplierType || "",
      contactPerson: supplier.contactPerson || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
      notes: supplier.notes || "",
    });
    setShowForm(true);
  };
  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) => ({
      ...current,
      [name]: name === "phone" ? sanitizePhoneNumber(value) : value,
    }));
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setError("");
    setSaving(true);
    const payload = Object.fromEntries(
      Object.entries(formValues).map(([key, value]) => [
        key,
        value.trim() || undefined,
      ]),
    );
    try {
      if (editingId) await updateSupplier(editingId, payload);
      else await createSupplier(payload);
      closeForm();
      setFormValues(defaultForm);
      setEditingId(null);
      if (!editingId && page !== 1) setPage(1);
      else await loadSuppliers();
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
      await deleteSupplier(deleteTarget.id);
      setDeleteTarget(null);
      if (suppliers.length === 1 && page > 1) setPage((current) => current - 1);
      else await loadSuppliers();
    } catch (err) {
      setPageError(getApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    { key: "name", label: "Fournisseur" },
    { key: "supplierType", label: "Type" },
    { key: "contactPerson", label: "Personne à contacter" },
    { key: "phone", label: "Téléphone" },
    { key: "email", label: "Adresse e-mail" },
  ];
  const detailColumns = [
    ...columns,
    { key: "address", label: "Adresse" },
    { key: "notes", label: "Notes" },
  ];
  const actions = [
    { label: "Modifier", variant: "primary", onClick: openEdit },
    { label: "Supprimer", variant: "danger", onClick: setDeleteTarget },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Fournisseurs"
        subtitle="Gérez les prestataires et partenaires d’entretien."
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Ajouter un fournisseur
          </button>
        }
      />
      {pageError ? (
        <p className="error-message" role="alert">
          {pageError}
        </p>
      ) : null}
      <label className="table-search">
        <span className="visually-hidden">Rechercher les fournisseurs</span>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher un fournisseur…"
          aria-label="Rechercher les fournisseurs"
        />
      </label>
      {loading ? (
        <p role="status">Chargement des fournisseurs…</p>
      ) : (
        <DataTable
          columns={columns}
          rows={suppliers}
          rowKey="id"
          actions={actions}
          detailColumns={detailColumns}
          searchable={false}
          paginate={false}
        />
      )}
      {!loading && (
        <div className="users-pagination">
          <span>
            {total} fournisseur(s) · Page {page} sur {pages}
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
            className="modal-card modal-card-large supplier-form-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <EntityForm
              title={
                editingId ? "Modifier un fournisseur" : "Ajouter un fournisseur"
              }
              fields={[
                {
                  name: "name",
                  label: "Nom du fournisseur",
                  required: true,
                  maxLength: 150,
                },
                {
                  name: "supplierType",
                  label: "Type de fournisseur",
                  maxLength: 100,
                },
                {
                  name: "contactPerson",
                  label: "Personne à contacter",
                  maxLength: 150,
                },
                {
                  name: "phone",
                  label: "Téléphone",
                  maxLength: 40,
                  pattern: "^\\+?[0-9().\\s-]{7,40}$",
                  placeholder: "+1 555 123 4567",
                },
                {
                  name: "email",
                  label: "Adresse e-mail",
                  type: "email",
                  maxLength: 190,
                },
                {
                  name: "address",
                  label: "Adresse",
                  type: "textarea",
                  maxLength: 1000,
                },
                {
                  name: "notes",
                  label: "Notes",
                  type: "textarea",
                  maxLength: 2000,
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
        title="Supprimer le fournisseur"
        message={`Voulez-vous vraiment supprimer « ${deleteTarget?.name} » ? Un fournisseur associé à des dépenses ne peut pas être supprimé.`}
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
