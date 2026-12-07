import {
  BarChart3,
  BriefcaseBusiness,
  CarFront,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileText,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Moon,
  ReceiptText,
  Sun,
  Users,
  Warehouse,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useNotification } from '../components/common/Notification.jsx'
import ConfirmModal from '../components/modals/ConfirmModal.jsx'
import ModalCloseButton from '../components/modals/ModalCloseButton.jsx'
import { getApiError } from '../services/api.js'
import { changeOwnPassword, getProfileImageUrl, updateOwnProfile, uploadProfilePhoto } from '../services/authService.js'
import { sanitizePhoneNumber } from '../utils/phoneNumber.js'
import './MainLayout.css'

const navigation = [
  { label: 'Tableau de bord', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Utilisateurs', to: '/users', icon: Users },
  { label: 'Clients', to: '/clients', icon: BriefcaseBusiness },
  { label: 'Véhicules', to: '/vehicles', icon: CarFront },
  { label: 'Catégories', to: '/categories', icon: Warehouse, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Réservations', to: '/reservations', icon: FileText },
  { label: 'Locations', to: '/rentals', icon: ReceiptText },
  { label: 'Paiements', to: '/payments', icon: CreditCard },
  { label: 'Dépenses', to: '/expenses', icon: FileText, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Fournisseurs', to: '/suppliers', icon: Warehouse, roles: ['ADMIN', 'MANAGER'] },
  { label: 'Rapports', to: '/reports', icon: BarChart3 },
  { label: 'Journal d’activité', to: '/activity-logs', icon: ClipboardList, roles: ['ADMIN', 'MANAGER'] },
]
const roleLabels = { ADMIN: 'Administrateur', MANAGER: 'Gestionnaire', EMPLOYEE: 'Employé' }
const acceptedImageTypes = ['image/jpeg', 'image/png', 'image/webp']
const maxProfileImageSize = 5 * 1024 * 1024

export default function MainLayout({ children }) {
  const { user, logout, updateUser } = useAuth()
  const { notify } = useNotification()
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [passwordFormOpen, setPasswordFormOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [theme, setTheme] = useState(() =>
    localStorage.getItem('carrental_theme') === 'dark' ? 'dark' : 'light',
  )
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [profileError, setProfileError] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [passwordValues, setPasswordValues] = useState({ currentPassword: '', newPassword: '', confirmation: '' })
  const [profileValues, setProfileValues] = useState({ firstName: '', lastName: '', username: '', phone: '' })
  const userName = user?.username || user?.userName || user?.user_name || user?.name || user?.fullname ||
    [user?.first_name, user?.last_name].filter(Boolean).join(' ') ||
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Utilisateur'
  const profileImage = user?.profileImageUrl || user?.profile_image_url
  const profileImageUrl = getProfileImageUrl(profileImage)
  const userInitial = userName.charAt(0).toUpperCase()

  useEffect(() => () => {
    if (photoPreview.startsWith('blob:')) URL.revokeObjectURL(photoPreview)
  }, [photoPreview])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('carrental_theme', theme)
  }, [theme])

  const handleLogout = () => setLogoutConfirmOpen(true)

  const confirmLogout = () => {
    setLogoutConfirmOpen(false)
    logout()
  }

  const openProfile = () => {
    setProfileError('')
    setPhotoFile(null)
    setPhotoPreview('')
    setPasswordValues({ currentPassword: '', newPassword: '', confirmation: '' })
    setPasswordFormOpen(false)
    setProfileValues({
      firstName: user?.firstName || user?.first_name || '',
      lastName: user?.lastName || user?.last_name || '',
      username: user?.username || '',
      phone: user?.phone || '',
    })
    setProfileOpen(true)
  }

  const handleProfileChange = (event) => {
    const { name, value } = event.target
    setProfileError('')
    setProfileValues((current) => ({
      ...current,
      [name]: name === 'phone' ? sanitizePhoneNumber(value) : value,
    }))
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    if (isSavingProfile) return
    setIsSavingProfile(true)
    setProfileError('')
    try {
      const updatedProfile = await updateOwnProfile({
        firstName: profileValues.firstName.trim(),
        lastName: profileValues.lastName.trim(),
        username: profileValues.username.trim(),
        phone: profileValues.phone.trim(),
      })
      updateUser(updatedProfile)
      notify('success', 'Profil mis à jour.')
    } catch (error) {
      setProfileError(getApiError(error))
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handlePasswordChange = (event) => {
    const { name, value } = event.target
    setProfileError('')
    setPasswordValues((current) => ({ ...current, [name]: value }))
  }

  const savePassword = async (event) => {
    event.preventDefault()
    if (isChangingPassword) return
    setProfileError('')
    if (passwordValues.newPassword !== passwordValues.confirmation) {
      setProfileError('Les nouveaux mots de passe ne correspondent pas.')
      return
    }
    if (passwordValues.newPassword === passwordValues.currentPassword) {
      setProfileError('Le nouveau mot de passe doit être différent du mot de passe actuel.')
      return
    }

    setIsChangingPassword(true)
    try {
      await changeOwnPassword(passwordValues.currentPassword, passwordValues.newPassword)
      setPasswordValues({ currentPassword: '', newPassword: '', confirmation: '' })
      setPasswordFormOpen(false)
      notify('success', 'Mot de passe modifié avec succès.')
    } catch (error) {
      setProfileError(getApiError(error))
    } finally {
      setIsChangingPassword(false)
    }
  }

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!acceptedImageTypes.includes(file.type.toLowerCase())) {
      setPhotoFile(null)
      setPhotoPreview('')
      setProfileError('Choisissez une image JPG, PNG ou WebP.')
      event.target.value = ''
      return
    }
    if (file.size > maxProfileImageSize) {
      setPhotoFile(null)
      setPhotoPreview('')
      setProfileError('La photo ne doit pas dépasser 5 Mo.')
      event.target.value = ''
      return
    }
    setProfileError('')
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const saveProfilePhoto = async (event) => {
    event.preventDefault()
    if (!photoFile || isUploading) return
    setIsUploading(true)
    setProfileError('')
    try {
      const updatedProfile = await uploadProfilePhoto(photoFile)
      updateUser(updatedProfile)
      setPhotoFile(null)
      setPhotoPreview('')
    } catch (error) {
      setProfileError(getApiError(error))
    } finally {
      setIsUploading(false)
    }
  }

  const closeProfile = () => {
    if (isUploading || isSavingProfile || isChangingPassword) return
    setProfileOpen(false)
    setPhotoFile(null)
    setPhotoPreview('')
    setPasswordValues({ currentPassword: '', newPassword: '', confirmation: '' })
    setPasswordFormOpen(false)
    setProfileError('')
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? '' : 'sidebar-closed'}`} aria-hidden={!sidebarOpen} inert={!sidebarOpen}>
        <div className="brand-block">
          <div className="brand-mark brand-mark-sidebar">CR</div>
          <div>
            <p className="eyebrow">Gestion de flotte</p>
            <h2>CarRental</h2>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navigation.filter(({ to, roles }) =>
            (to !== '/users' || user?.role === 'ADMIN') &&
            (!roles || roles.includes(user?.role)),
          ).map(({ label, to, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="danger-button"
            style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '.5rem' }}
            onClick={handleLogout}
          >
            <LogOut size={18} aria-hidden="true" />
            Déconnexion
          </button>
        </div>
      </aside>

      <div className="main-panel">
        <header className="topbar">
          <div className="topbar-heading">
            <button
              type="button"
              className="sidebar-toggle"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={sidebarOpen ? 'Masquer le menu' : 'Afficher le menu'}
              aria-expanded={sidebarOpen}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <div>
              <p className="eyebrow">Vue d’ensemble des opérations</p>
              <h3>Bienvenue, {userName}</h3>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setTheme((current) => current === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
              aria-pressed={theme === 'dark'}
              title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
            >
              {theme === 'dark' ? <Sun size={19} aria-hidden="true" /> : <Moon size={19} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="secondary-button profile-button"
              onClick={openProfile}
              aria-label="Ouvrir mon profil"
            >
              {profileImageUrl
                ? <img src={profileImageUrl} alt="" style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }} />
                : <span className="user-avatar" style={{ width: 34, height: 34 }}>{userInitial}</span>}
              <span>Mon profil</span>
            </button>
          </div>
        </header>
        <main className="content-area">{children}</main>

        {profileOpen && (
          <div className="modal-backdrop" onClick={closeProfile}>
            <section className="modal-card modal-card-large profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={(event) => event.stopPropagation()}>
              <ModalCloseButton onClick={closeProfile} disabled={isUploading || isSavingProfile || isChangingPassword} />
              <header className="profile-modal-header">
                <p className="eyebrow">Mon compte</p>
                <h2 id="profile-title">Mon profil</h2>
                <p className="subtitle">Gérez vos informations personnelles et la sécurité de votre compte.</p>
              </header>
              <div className="profile-identity">
                {photoPreview || profileImageUrl
                  ? <img className="profile-avatar" src={photoPreview || profileImageUrl} alt="Photo de profil" />
                  : <span className="user-avatar profile-avatar">{userInitial}</span>}
                <div className="profile-identity-info">
                  <strong>{userName}</strong>
                  <span>{roleLabels[user?.role] || 'Utilisateur'}</span>
                  {user?.email && <span>{user.email}</span>}
                </div>
              </div>
              {profileError && <p className="error-message" role="alert">{profileError}</p>}
              <form className="entity-form profile-section-form" onSubmit={saveProfile}>
                <h3 className="profile-section-title">Informations personnelles</h3>
                <div className="form-grid">
                  <label className="field-group form-field">
                    <span>Prénom</span>
                    <input name="firstName" value={profileValues.firstName} onChange={handleProfileChange} maxLength={100} required />
                  </label>
                  <label className="field-group form-field">
                    <span>Nom</span>
                    <input name="lastName" value={profileValues.lastName} onChange={handleProfileChange} maxLength={100} required />
                  </label>
                  <label className="field-group form-field">
                    <span>Nom d’utilisateur</span>
                    <input name="username" autoComplete="username" value={profileValues.username} onChange={handleProfileChange} minLength={3} maxLength={50} pattern="[A-Za-z0-9._-]{3,50}" required />
                  </label>
                  <label className="field-group form-field">
                    <span>Téléphone</span>
                    <input name="phone" type="tel" inputMode="tel" pattern="(?=.*[0-9])\+?[0-9().\s-]{1,40}" placeholder="+33 (0)1 23 45 67 89" value={profileValues.phone} onChange={handleProfileChange} maxLength={40} />
                  </label>
                  <label className="field-group form-field">
                    <span>Adresse e-mail</span>
                    <input value={user?.email || ''} type="email" readOnly />
                  </label>
                </div>
                <div className="modal-actions form-actions">
                  <button type="submit" className="primary-button" disabled={isSavingProfile}>
                    {isSavingProfile ? 'Enregistrement…' : 'Enregistrer le profil'}
                  </button>
                </div>
              </form>
              <form className="profile-photo-form profile-section-form" onSubmit={saveProfilePhoto}>
                <h3 className="profile-section-title">Photo de profil</h3>
                <label className="field-group form-field">
                  <span>Photo de profil (JPG, PNG ou WebP, 5 Mo maximum)</span>
                  <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={handlePhotoChange} />
                </label>
                <div className="modal-actions form-actions">
                  <button type="submit" className="secondary-button" disabled={!photoFile || isUploading}>
                    {isUploading ? 'Envoi…' : 'Enregistrer la photo'}
                  </button>
                </div>
              </form>
              <div className="profile-password-section">
                <button
                  type="button"
                  className="secondary-button profile-password-toggle"
                  aria-expanded={passwordFormOpen}
                  aria-controls="profile-password-form"
                  onClick={() => { setProfileError(''); setPasswordFormOpen((open) => !open) }}
                >
                  <span><LockKeyhole size={17} aria-hidden="true" /> Modifier le mot de passe</span>
                  <ChevronDown className={passwordFormOpen ? 'profile-password-chevron is-open' : 'profile-password-chevron'} size={18} aria-hidden="true" />
                </button>
                {passwordFormOpen && (
                  <form id="profile-password-form" className="profile-password-form entity-form" onSubmit={savePassword}>
                    <p className="profile-password-hint">Choisissez un nouveau mot de passe d’au moins 8 caractères.</p>
                    <div className="form-grid">
                      <label className="field-group form-field full-width">
                        <span>Mot de passe actuel</span>
                        <input
                          name="currentPassword"
                          type="password"
                          autoComplete="current-password"
                          value={passwordValues.currentPassword}
                          onChange={handlePasswordChange}
                          required
                        />
                      </label>
                      <label className="field-group form-field">
                        <span>Nouveau mot de passe</span>
                        <input
                          name="newPassword"
                          type="password"
                          autoComplete="new-password"
                          minLength={8}
                          maxLength={72}
                          value={passwordValues.newPassword}
                          onChange={handlePasswordChange}
                          required
                        />
                      </label>
                      <label className="field-group form-field">
                        <span>Confirmer le nouveau mot de passe</span>
                        <input
                          name="confirmation"
                          type="password"
                          autoComplete="new-password"
                          minLength={8}
                          maxLength={72}
                          value={passwordValues.confirmation}
                          onChange={handlePasswordChange}
                          required
                        />
                      </label>
                    </div>
                    <div className="modal-actions form-actions">
                      <button type="submit" className="primary-button" disabled={isChangingPassword}>
                        {isChangingPassword ? 'Modification…' : 'Enregistrer le nouveau mot de passe'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>
          </div>
        )}

        <ConfirmModal
          isOpen={logoutConfirmOpen}
          title="Confirmer la déconnexion"
          message="Voulez-vous vraiment vous déconnecter de votre compte ?"
          confirmText="Oui, me déconnecter"
          cancelText="Rester connecté"
          onConfirm={confirmLogout}
          onCancel={() => setLogoutConfirmOpen(false)}
        />
      </div>
    </div>
  )
}
