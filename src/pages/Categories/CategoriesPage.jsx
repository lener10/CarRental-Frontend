import { useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import ConfirmModal from "../../components/modals/ConfirmModal.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../../services/categoryService.js";
import { getApiError } from "../../services/api.js";

const defaultForm = { name: "", description: "" };

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [formValues, setFormValues] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const loadCategories = () => getCategories().then(setCategories);

  useEffect(() => {
    loadCategories().catch((err) => setError(getApiError(err)));
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setError("");
    setFormValues(defaultForm);
    setShowForm(true);
  };

  const openEdit = (category) => {
    setEditingId(category.id);
    setError("");
    setFormValues({
      name: category.name,
      description: category.description || "",
    });
    setShowForm(true);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormValues((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      if (editingId) await updateCategory(editingId, formValues);
      else await createCategory(formValues);
      await loadCategories();
      setShowForm(false);
      setFormValues(defaultForm);
      setEditingId(null);
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const handleDelete = async () => {
    try {
      await deleteCategory(deleteTarget.id);
      await loadCategories();
      setDeleteTarget(null);
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const columns = [
    { key: "name", label: "Catégorie" },
    { key: "description", label: "Description" },
    {
      key: "vehicleCount",
      label: "Nombre de véhicules",
      render: (category) => category.vehicleCount ?? 0,
    },
  ];
  const actions = [
    { label: "Modifier", variant: "primary", onClick: openEdit },
    {
      label: "Supprimer",
      variant: "danger",
      onClick: (category) => setDeleteTarget(category),
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Catégories"
        subtitle="Organisez les véhicules par catégorie."
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Ajouter une catégorie
          </button>
        }
      />
      {error && !showForm && !deleteTarget && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
      <DataTable
        columns={columns}
        rows={categories}
        rowKey="id"
        actions={actions}
      />

      {showForm ? (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowForm(false);
            setError("");
          }}
        >
          <div
            className="modal-card"
            onClick={(event) => event.stopPropagation()}
          >
            <EntityForm
              title={
                editingId ? "Modifier une catégorie" : "Ajouter une catégorie"
              }
              fields={[
                {
                  name: "name",
                  label: "Nom de la catégorie",
                  required: true,
                  maxLength: 100,
                  placeholder: "SUV",
                },
                { name: "description", label: "Description", type: "textarea" },
              ]}
              values={formValues}
              error={error}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={() => {
                setShowForm(false);
                setError("");
              }}
              submitLabel={
                editingId ? "Enregistrer les modifications" : "Ajouter"
              }
            >
              <p className="category-vehicle-note">
                Pour associer un véhicule à cette catégorie, sélectionne-la dans
                le formulaire Véhicules.
              </p>
            </EntityForm>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Supprimer la catégorie"
        message={`Voulez-vous vraiment supprimer « ${deleteTarget?.name} » ?`}
        error={deleteTarget ? error : ""}
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteTarget(null);
          setError("");
        }}
        confirmText="Supprimer"
      />
    </div>
  );
}
