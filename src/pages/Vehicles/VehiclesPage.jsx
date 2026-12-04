import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../components/common/PageHeader.jsx'
import EntityForm from '../../components/forms/EntityForm.jsx'
import ConfirmModal from '../../components/modals/ConfirmModal.jsx'
import DataTable from '../../components/tables/DataTable.jsx'
import { createVehicle, deleteVehicle, getVehicles, getVehicleImageUrl, updateVehicle } from '../../services/vehicleService.js'
import { getCategories } from '../../services/categoryService.js'
import { getApiError } from '../../services/api.js'
import { useNotification } from '../../components/common/Notification.jsx'
import { useAuth } from '../../context/AuthContext.jsx'

const currentYear = new Date().getFullYear()
const defaultForm = {
  brand: '', model: '', registrationNumber: '', categoryId: '',
  manufactureYear: currentYear, dailyPrice: '', color: '',
  fuelType: 'PETROL', conditionStatus: 'GOOD', recordStatus: 'ACTIVE',
  seats: 5, mileage: 0,
}
const pageSize = 5
const maxImageSize = 5 * 1024 * 1024

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [categoriesLoading, setCategoriesLoading] = useState(true)
  const [formValues, setFormValues] = useState(defaultForm)
  const [imageFile, setImageFile] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const { notify } = useNotification()
  const { hasRole } = useAuth()
  const canManage = hasRole(['ADMIN', 'MANAGER'])
  const canDelete = hasRole('ADMIN')
  const editingVehicle = useMemo(() => vehicles.find((vehicle) => String(vehicle.id) === String(editingId)), [vehicles, editingId])

  const loadVehicles = async (targetPage = page, query = search) => {
    setIsLoading(true)
    try {
      const result = await getVehicles({ page: targetPage, limit: pageSize, q: query.trim() || undefined })
      const items = result.items || []
      const resultPages = Math.max(1, result.pages || 1)
      setVehicles(items)
      setTotal(result.total ?? items.length)
      setPages(resultPages)
      if (targetPage > resultPages) setPage(resultPages)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const timeout = setTimeout(() => {
      setIsLoading(true)
      getVehicles({ page, limit: pageSize, q: search.trim() || undefined })
        .then((result) => {
          if (cancelled) return
          const items = result.items || []
          const resultPages = Math.max(1, result.pages || 1)
          setVehicles(items)
          setTotal(result.total ?? items.length)
          setPages(resultPages)
          if (page > resultPages) setPage(resultPages)
          setError('')
        })
        .catch((err) => { if (!cancelled) setError(getApiError(err)) })
        .finally(() => { if (!cancelled) setIsLoading(false) })
    }, 250)
    return () => { cancelled = true; clearTimeout(timeout) }
  }, [page, search])

  useEffect(() => {
    let cancelled = false
    if (!canManage) {
      return () => { cancelled = true }
    }

    getCategories()
      .then((items) => { if (!cancelled) setCategories(items) })
      .catch((err) => { if (!cancelled) setError(getApiError(err)) })
      .finally(() => { if (!cancelled) setCategoriesLoading(false) })
    return () => { cancelled = true }
  }, [canManage])

  const openCreate = () => {
    setEditingId(null)
    setError('')
    setImageFile(null)
    setFormValues(defaultForm)
    setShowForm(true)
  }

  const openEdit = (vehicle) => {
    setError('')
    setEditingId(vehicle.id)
    setImageFile(null)
    setFormValues({
      brand: vehicle.brand || '',
      model: vehicle.model || '',
      registrationNumber: vehicle.registrationNumber || '',
      categoryId: vehicle.categoryId || vehicle.category?.id || '',
      manufactureYear: vehicle.manufactureYear || currentYear,
      dailyPrice: vehicle.dailyPrice ?? '',
      color: vehicle.color || '',
      fuelType: vehicle.fuelType || 'PETROL',
      conditionStatus: vehicle.conditionStatus || 'GOOD',
      recordStatus: vehicle.recordStatus || 'ACTIVE',
      seats: vehicle.seats ?? 5,
      mileage: vehicle.mileage ?? 0,
    })
    setShowForm(true)
  }

  const closeForm = () => {
    if (isSubmitting) return
    setShowForm(false)
    setError('')
    setImageFile(null)
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormValues((current) => ({ ...current, [name]: value }))
  }

  const handleImageChange = (event) => {
    const file = event.target.files?.[0] || null
    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (file && !allowedImageTypes.includes(file.type.toLowerCase())) {
      setImageFile(null)
      setError('Choisis une image JPG, PNG ou WebP.')
      event.target.value = ''
      return
    }
    if (file && file.size > maxImageSize) {
      setImageFile(null)
      setError('L’image ne doit pas dépasser 5 Mo.')
      event.target.value = ''
      return
    }
    setError('')
    setImageFile(file)
  }

  const imagePreview = useMemo(() => imageFile ? URL.createObjectURL(imageFile) : '', [imageFile])
  useEffect(() => () => { if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview) }, [imagePreview])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    const payload = {
      ...formValues,
      categoryId: String(formValues.categoryId),
      dailyPrice: Number(formValues.dailyPrice),
      manufactureYear: Number(formValues.manufactureYear),
      seats: Number(formValues.seats),
      mileage: Number(formValues.mileage),
    }
    try {
      if (editingId) await updateVehicle(editingId, payload, imageFile)
      else await createVehicle(payload, imageFile)
    } catch (err) {
      setError(getApiError(err))
      setIsSubmitting(false)
      return
    }
    const wasEditing = Boolean(editingId)
    setShowForm(false)
    setFormValues(defaultForm)
    setImageFile(null)
    setEditingId(null)
    setPage(1)
    try {
      await loadVehicles(1)
      notify('success', wasEditing ? 'Véhicule modifié.' : 'Véhicule ajouté.')
    } catch (err) {
      setError(`Véhicule enregistré, mais impossible d’actualiser la liste : ${getApiError(err)}`)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget || isDeleting) return
    setError('')
    setIsDeleting(true)
    try {
      await deleteVehicle(deleteTarget.id)
      const nextPage = vehicles.length === 1 && page > 1 ? page - 1 : page
      setDeleteTarget(null)
      setPage(nextPage)
      await loadVehicles(nextPage)
      notify('success', 'Véhicule supprimé.')
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setIsDeleting(false)
    }
  }

  const columns = [
    {
      key: 'imageUrl',
      label: 'Photo',
      render: (vehicle) => vehicle.imageUrl
        ? <img className="vehicle-thumbnail" src={getVehicleImageUrl(vehicle.imageUrl)} alt={`${vehicle.brand} ${vehicle.model}`} />
        : <span className="vehicle-image-placeholder">—</span>,
    },
    { key: 'registrationNumber', label: 'Immatriculation' },
    { key: 'model', label: 'Modèle' },
    { key: 'brand', label: 'Marque' },
    { key: 'category', label: 'Catégorie', render: (vehicle) => vehicle.category?.name || '—' },
    {
      key: 'status',
      label: 'Disponibilité',
      render: (vehicle) => {
        const label = vehicle.available
          ? 'Disponible'
          : vehicle.recordStatus === 'ARCHIVED'
            ? 'Archivé'
            : vehicle.conditionStatus === 'MAINTENANCE'
              ? 'En maintenance'
              : vehicle.available === false
                ? 'Indisponible'
                : 'À vérifier'
        return <span className={`badge ${label === 'Disponible' ? 'badge-success' : 'badge-muted'}`}>{label}</span>
      },
    },
    { key: 'dailyPrice', label: 'Tarif journalier', render: (vehicle) => `$${vehicle.dailyPrice}` },
  ]
  const detailColumns = [
    {
      key: 'imageUrl',
      label: 'Photo',
      detailLayout: 'image',
      render: (vehicle) => vehicle.imageUrl
        ? <img className="vehicle-detail-image" src={getVehicleImageUrl(vehicle.imageUrl)} alt={`${vehicle.brand} ${vehicle.model}`} />
        : <span className="vehicle-detail-image-placeholder">Aucune photo disponible</span>,
    },
    ...columns.filter((column) => column.key !== 'imageUrl'),
    { key: 'seats', label: 'Nombre de places' },
    { key: 'mileage', label: 'Kilométrage' },
    { key: 'color', label: 'Couleur' },
    { key: 'fuelType', label: 'Carburant' },
  ]
  const actions = [
    ...(canManage ? [{ label: 'Modifier', variant: 'primary', onClick: openEdit }] : []),
    ...(canDelete ? [{ label: 'Supprimer', variant: 'danger', onClick: (vehicle) => { setError(''); setDeleteTarget(vehicle) } }] : []),
  ]
  const fields = [
    { name: 'brand', label: 'Marque', required: true, maxLength: 100, placeholder: 'Toyota' },
    { name: 'model', label: 'Modèle', required: true, maxLength: 100, placeholder: 'Corolla' },
    { name: 'registrationNumber', label: 'Immatriculation', required: true, maxLength: 30, placeholder: 'AA-123-BB' },
    { name: 'categoryId', label: 'Catégorie', type: 'select', required: true, options: [
      { value: '', label: categoriesLoading ? 'Chargement…' : 'Choisir une catégorie' },
      ...categories.map((category) => ({ value: String(category.id), label: category.name })),
    ] },
    { name: 'manufactureYear', label: 'Année', type: 'number', required: true, min: 1900, max: currentYear + 1, step: 1 },
    { name: 'dailyPrice', label: 'Tarif journalier', type: 'number', required: true, min: 0.01, step: 0.01 },
    { name: 'seats', label: 'Nombre de places', type: 'number', required: true, min: 1, max: 100, step: 1 },
    { name: 'mileage', label: 'Kilométrage', type: 'number', required: true, min: 0, step: 1 },
    { name: 'color', label: 'Couleur', maxLength: 60 },
    { name: 'fuelType', label: 'Carburant', type: 'select', options: [
      { value: 'PETROL', label: 'Essence' }, { value: 'DIESEL', label: 'Diesel' },
      { value: 'HYBRID', label: 'Hybride' }, { value: 'ELECTRIC', label: 'Électrique' },
    ] },
    { name: 'conditionStatus', label: 'État', type: 'select', options: [
      { value: 'GOOD', label: 'Bon' }, { value: 'DAMAGED', label: 'Endommagé' },
      { value: 'MAINTENANCE', label: 'En maintenance' },
    ] },
    { name: 'recordStatus', label: 'Statut du dossier', type: 'select', options: [
      { value: 'ACTIVE', label: 'Actif' }, { value: 'ARCHIVED', label: 'Archivé' },
    ] },
  ]

  return (
    <div className="page-stack">
      <PageHeader
        title="Véhicules"
        subtitle="Gérez le parc automobile, les disponibilités et les tarifs."
        action={canManage ? <button type="button" className="primary-button" onClick={openCreate}>Ajouter un véhicule</button> : null}
      />
      {error && !showForm && !deleteTarget && <p className="error-message" role="alert">{error}</p>}
      <div className="users-toolbar">
        <label className="users-search">
          <span>Rechercher un véhicule</span>
          <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder="Marque, modèle ou immatriculation" />
        </label>
      </div>
      {isLoading && <p role="status">Chargement des véhicules…</p>}
      <DataTable columns={columns} detailColumns={detailColumns} rows={vehicles} rowKey="id" actions={actions} searchable={false} paginate={false} />
      <div className="users-pagination">
        <span>{total} véhicule(s) · Page {page} sur {pages}</span>
        <div>
          <button type="button" className="secondary-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={isLoading || page <= 1}>Précédent</button>
          <button type="button" className="secondary-button" onClick={() => setPage((current) => Math.min(pages, current + 1))} disabled={isLoading || page >= pages}>Suivant</button>
        </div>
      </div>

      {showForm ? (
        <div className="modal-backdrop" onClick={closeForm}>
          <div className="modal-card modal-card-large vehicle-form-modal" onClick={(event) => event.stopPropagation()}>
            <EntityForm
              title={editingId ? 'Modifier un véhicule' : 'Ajouter un véhicule'}
              fields={fields}
              values={formValues}
              error={error}
              isSubmitting={isSubmitting}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={closeForm}
              submitLabel={editingId ? 'Enregistrer les modifications' : 'Ajouter'}
            >
              <div className="vehicle-image-field">
                <label className="field-group">
                  <span>Photo du véhicule (JPG, PNG ou WebP, 5 Mo maximum)</span>
                  <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handleImageChange} />
                </label>
                {(imagePreview || editingVehicle?.imageUrl) && (
                  <img
                    className="vehicle-image-preview"
                    src={imagePreview || getVehicleImageUrl(editingVehicle.imageUrl)}
                    alt="Aperçu du véhicule"
                  />
                )}
              </div>
            </EntityForm>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Supprimer le véhicule"
        message={`Voulez-vous vraiment supprimer le véhicule ${deleteTarget?.registrationNumber || ''} ?`}
        error={deleteTarget ? error : ''}
        isSubmitting={isDeleting}
        submittingText="Suppression…"
        onConfirm={handleDelete}
        onCancel={() => { if (!isDeleting) { setDeleteTarget(null); setError('') } }}
        confirmText="Supprimer"
      />
    </div>
  )
}
