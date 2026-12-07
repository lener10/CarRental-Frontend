import { useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader.jsx";
import EntityForm from "../../components/forms/EntityForm.jsx";
import ConfirmModal from "../../components/modals/ConfirmModal.jsx";
import DataTable from "../../components/tables/DataTable.jsx";
import {
  createUser,
  deleteUser,
  getUsers,
  resetUserPassword,
  updateUser,
} from "../../services/userService.js";
import { getApiError } from "../../services/api.js";
import { useNotification } from "../../components/common/Notification.jsx";
import { sanitizePhoneNumber } from "../../utils/phoneNumber.js";

const defaultForm = {
  firstName: "",
  lastName: "",
  username: "",
  email: "",
  phone: "",
  role: "EMPLOYEE",
  isActive: true,
};
const pageSize = 5;

function formatDate(value) {
  if (!value) return "Jamais";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [formValues, setFormValues] = useState(defaultForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [passwordTarget, setPasswordTarget] = useState(null);
  const [error, setError] = useState("");
  const [resetError, setResetError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { notify } = useNotification();

  const loadUsers = async (targetPage = page) => {
    const result = await getUsers({
      page: targetPage,
      limit: pageSize,
      q: search.trim() || undefined,
      role: roleFilter || undefined,
      isActive: statusFilter || undefined,
    });
    const items = result.items || result;
    setUsers(items);
    setTotal(result.total ?? items.length);
    setPages(Math.max(1, result.pages ?? 1));
  };

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      getUsers({
        page,
        limit: pageSize,
        q: search.trim() || undefined,
        role: roleFilter || undefined,
        isActive: statusFilter || undefined,
      })
        .then((result) => {
          if (cancelled) return;
          const items = result.items || result;
          setUsers(items);
          setTotal(result.total ?? items.length);
          setPages(Math.max(1, result.pages ?? 1));
          setError("");
        })
        .catch((err) => {
          if (!cancelled) setError(getApiError(err));
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [page, search, roleFilter, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setError("");
    setFormValues(defaultForm);
    setShowForm(true);
  };

  const openEdit = (user) => {
    setError("");
    setEditingId(user.id);
    setFormValues({
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      username: user.username || "",
      email: user.email || "",
      phone: user.phone || "",
      role: user.role,
      isActive: user.isActive,
    });
    setShowForm(true);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    const normalizedValue =
      name === "phone" ? sanitizePhoneNumber(value) : value;
    setFormValues((current) => ({
      ...current,
      [name]: name === "isActive" ? value === "true" : normalizedValue,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const userData = { ...formValues };
      if (editingId) await updateUser(editingId, userData);
      else {
        delete userData.isActive;
        await createUser(userData);
      }
      setPage(1);
      await loadUsers(1);
      setShowForm(false);
      setFormValues(defaultForm);
      setEditingId(null);
      notify(
        "success",
        editingId
          ? "Utilisateur modifié."
          : "Utilisateur ajouté. Son mot de passe temporaire a été envoyé par e-mail.",
      );
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setError("");
    try {
      await deleteUser(deleteTarget.id);
      const nextPage = users.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      await loadUsers(nextPage);
      setDeleteTarget(null);
      notify("success", "Utilisateur supprimé.");
    } catch (err) {
      setError(getApiError(err));
    }
  };

  const openPasswordReset = (user) => {
    setPasswordTarget(user);
    setResetError("");
  };

  const handlePasswordReset = async () => {
    setResetError("");
    setIsSubmitting(true);
    try {
      await resetUserPassword(passwordTarget.id);
      setPasswordTarget(null);
      notify(
        "success",
        `Un mot de passe temporaire de 8 caractères a été envoyé à ${passwordTarget.email}.`,
      );
    } catch (err) {
      setResetError(getApiError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns = [
    { key: "firstName", label: "Prenom" },
    { key: "lastName", label: "Nom" },
    { key: "email", label: "Adresse e-mail" },
    {
      key: "role",
      label: "Role",
      render: (user) => <span className="badge badge-role">{user.role}</span>,
    },
    {
      key: "isActive",
      label: "Statut",
      render: (user) => (
        <span
          className={`badge ${user.isActive ? "badge-success" : "badge-muted"}`}
        >
          {user.isActive ? "Actif" : "Inactif"}
        </span>
      ),
    },
    {
      key: "createdAt",
      label: "Créé le",
      render: (user) => formatDate(user.createdAt),
    },
    {
      key: "lastLoginAt",
      label: "Dernière connexion",
      render: (user) => formatDate(user.lastLoginAt),
    },
  ];

  const actions = [
    { label: "Modifier", variant: "primary", onClick: openEdit },
    { label: "Mot de passe", variant: "ghost", onClick: openPasswordReset },
    {
      label: "Supprimer",
      variant: "danger",
      onClick: (user) => {
        setError("");
        setDeleteTarget(user);
      },
    },
  ];

  return (
    <div className="page-stack">
      <PageHeader
        title="Utilisateurs"
        subtitle={"Gérez les accès et les roles des membres de l'equipe."}
        action={
          <button type="button" className="primary-button" onClick={openCreate}>
            Ajouter un utilisateur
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
          <span>Rechercher un utilisateur</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder={"Nom, nom d’utilisateur, e-mail ou téléphone"}
          />
        </label>
        <label className="users-search">
          <span>Role</span>
          <select
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous les roles</option>
            <option value="ADMIN">Administrateur</option>
            <option value="MANAGER">Gestionnaire</option>
            <option value="EMPLOYEE">Employe;</option>
          </select>
        </label>
        <label className="users-search">
          <span>Statut</span>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Tous les statuts</option>
            <option value="true">Actif</option>
            <option value="false">Inactif</option>
          </select>
        </label>
      </div>

      <DataTable
        columns={columns}
        detailColumns={[
          ...columns,
          {
            key: "username",
            label: "Nom d’utilisateur",
          },
          {
            key: "phone",
            label: "Telephone",
            render: (user) => user.phone || "—",
          },
        ]}
        rows={users}
        rowKey="id"
        actions={actions}
        showActions
        searchable={false}
        paginate={false}
      />
      <div className="users-pagination">
        <span>
          {total} utilisateur(s) · Page {page} sur {pages}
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

      {showForm ? (
        <div
          className="modal-backdrop"
          onClick={() => {
            setShowForm(false);
            setError("");
          }}
        >
          <div
            className="modal-card modal-card-large"
            onClick={(event) => event.stopPropagation()}
          >
            <EntityForm
              title={
                editingId ? "Modifier un utilisateur" : "Ajouter un utilisateur"
              }
              fields={[
                {
                  name: "firstName",
                  label: "Prenom",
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
                  name: "username",
                  label: "Nom d’utilisateur",
                  required: true,
                  minLength: 3,
                  maxLength: 50,
                  pattern: "[A-Za-z0-9._-]{3,50}",
                },
                {
                  name: "email",
                  label: "Adresse e-mail",
                  type: "email",
                  required: true,
                  maxLength: 190,
                },
                {
                  name: "phone",
                  label: "Telephone",
                  type: "tel",
                  inputMode: "tel",
                  pattern: "(?=.*[0-9])\\+?[0-9().\\s-]{1,40}",
                  placeholder: "(+509) 3454 5464",
                  maxLength: 40,
                },
                {
                  name: "role",
                  label: "Role",
                  type: "select",
                  options: [
                    { value: "ADMIN", label: "Administrateur" },
                    { value: "MANAGER", label: "Gestionnaire" },
                    { value: "EMPLOYEE", label: "Employe" },
                  ],
                },
                ...(editingId
                  ? [
                      {
                        name: "isActive",
                        label: "Statut",
                        type: "select",
                        options: [
                          { value: true, label: "Actif" },
                          { value: false, label: "Inactif" },
                        ],
                      },
                    ]
                  : []),
              ]}
              values={formValues}
              error={error}
              isSubmitting={isSubmitting}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={() => {
                setShowForm(false);
                setError("");
              }}
              submitLabel={
                editingId ? "Enregistrer les modifications" : "Ajouter"
              }
            />
          </div>
        </div>
      ) : null}

      {passwordTarget ? (
        <ConfirmModal
          isOpen
          title="Envoyer un mot de passe temporaire"
          message={`Un nouveau mot de passe temporaire de 8 caractères sera envoyé à 
            ${passwordTarget.email}. Le mot de passe actuel sera remplacé et l’utilisateur devra choisir un nouveau mot de passe à sa prochaine connexion.`}
          error={resetError}
          isSubmitting={isSubmitting}
          submittingText="Envoi…"
          confirmText="Envoyer"
          onConfirm={handlePasswordReset}
          onCancel={() => {
            if (!isSubmitting) {
              setPasswordTarget(null);
              setResetError("");
            }
          }}
        />
      ) : null}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Supprimer l'utilisateur"
        message={`Voulez-vous vraiment supprimer ${deleteTarget?.firstName || ""} ${deleteTarget?.lastName || ""} ?`}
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
