import { useState } from "react";
import { LockKeyhole, Mail, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useNotification } from "../components/common/Notification.jsx";
import { getApiError } from "../services/api.js";
import { registerInitialAdmin } from "../services/authService.js";

export default function Register() {
  const navigate = useNavigate();
  const { notify } = useNotification();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    confirmation: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setError("");
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleRegister = async (event) => {
    event.preventDefault();
    setError("");
    if (form.password !== form.confirmation) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setSubmitting(true);
    try {
      const { confirmation, ...details } = form;
      await registerInitialAdmin(details);
      notify("success", "Compte administrateur créé. Vous pouvez vous connecter.");
      navigate("/login", {
        replace: true,
        state: { initialAdminCreated: true },
      });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-form-wrap">
      <div className="login-header">
        <p className="eyebrow">Première configuration</p>
        <h2>Créer le compte administrateur</h2>
      </div>
      <form className="login-form register-form" onSubmit={handleRegister}>
        <label className="field-group">
          <span>Nom d’utilisateur (pour vous connecter)</span>
          <div className="field-with-icon">
            <UserRound size={16} aria-hidden="true" />
            <input
              type="text"
              name="username"
              autoComplete="username"
              minLength={3}
              maxLength={50}
              pattern="[A-Za-z0-9._-]{3,50}"
              title="3 à 50 caractères : lettres, chiffres, point, tiret ou soulignement."
              placeholder="ex. lener10"
              value={form.username}
              onChange={handleChange}
              required
            />
          </div>
        </label>
        <div className="register-name-fields">
          <label className="field-group">
            <span>Prénom</span>
            <div className="field-with-icon">
              <UserRound size={16} aria-hidden="true" />
              <input
                type="text"
                name="firstName"
                autoComplete="given-name"
                maxLength={100}
                value={form.firstName}
                onChange={handleChange}
                required
              />
            </div>
          </label>
          <label className="field-group">
            <span>Nom</span>
            <div className="field-with-icon">
              <UserRound size={16} aria-hidden="true" />
              <input
                type="text"
                name="lastName"
                autoComplete="family-name"
                maxLength={100}
                value={form.lastName}
                onChange={handleChange}
                required
              />
            </div>
          </label>
        </div>
        <label className="field-group">
          <span>Adresse e-mail</span>
          <div className="field-with-icon">
            <Mail size={16} aria-hidden="true" />
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={190}
              value={form.email}
              onChange={handleChange}
              placeholder="lener@gmail.com"
              required
            />
          </div>
        </label>
        <label className="field-group">
          <span>Mot de passe (8 caractères minimum)</span>
          <div className="field-with-icon">
            <LockKeyhole size={16} aria-hidden="true" />
            <input
              type="password"
              name="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>
        </label>
        <label className="field-group">
          <span>Confirmer le mot de passe</span>
          <div className="field-with-icon">
            <LockKeyhole size={16} aria-hidden="true" />
            <input
              type="password"
              name="confirmation"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={form.confirmation}
              onChange={handleChange}
              required
            />
          </div>
        </label>
        {error ? <p className="error-message" role="alert">{error}</p> : null}
        <button type="submit" className="primary-button" disabled={submitting}>
          {submitting ? "Création…" : "Créer l’administrateur"}
        </button>
      </form>
    </div>
  );
}
