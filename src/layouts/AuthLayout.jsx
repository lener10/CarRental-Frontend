import './AuthLayout.css'

export default function AuthLayout({ children, mode = 'login' }) {
  const isRegistration = mode === 'register'

  return (
    <div className="auth-layout">
      <div className={`auth-card${isRegistration ? ' auth-card-register' : ''}`}>
        <div className="auth-side-panel auth-visual-panel">
          <div className="auth-visual-brand">
            <div className="brand-mark">CR</div>
            <span>CarRental <span className="auth-visual-brand-muted">· Gestion de flotte</span></span>
          </div>
          <img
            className="auth-visual-image"
            src="/images/login-fleet.svg"
            alt="Illustration d’un véhicule de location sur la route"
          />
          <div className="auth-visual-copy">
            <p className="eyebrow">{isRegistration ? 'Configuration initiale' : 'CarRental'}</p>
            <h1>{isRegistration ? 'Créez le compte administrateur.' : 'Gérez votre flotte simplement.'}</h1>
            <p>
              {isRegistration
                ? 'Ce premier compte configurera votre espace. La création initiale sera ensuite désactivée.'
                : 'Véhicules, réservations et locations réunis au même endroit.'}
            </p>
          </div>
        </div>
        <div className="auth-form-panel">{children}</div>
      </div>
    </div>
  )
}
