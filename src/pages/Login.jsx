import { useEffect, useState } from "react";
import { LockKeyhole, UserRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useNotification } from "../components/common/Notification.jsx";
import { getApiError } from "../services/api.js";
import { changeOwnPassword } from "../services/authService.js";

export default function Login() {
  const navigate = useNavigate();
  const { login, user, updateUser } = useAuth();
  const { notify } = useNotification();
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [passwordChangeRequired, setPasswordChangeRequired] = useState(false);
  const [retryUntil, setRetryUntil] = useState(null);
  const [retrySeconds, setRetrySeconds] = useState(0);
  const mustChangePassword = passwordChangeRequired || Boolean(user?.mustChangePassword);

  useEffect(() => {
    if (!retryUntil) return undefined;

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((retryUntil - Date.now()) / 1000),
      );
      setRetrySeconds(remaining);
      if (remaining === 0) setRetryUntil(null);
    };

    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 250);
    return () => window.clearInterval(intervalId);
  }, [retryUntil]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setError("");
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleNewPasswordChange = (event) => {
    setError("");
    setNewPassword(event.target.value);
  };

  const handleConfirmationChange = (event) => {
    setError("");
    setConfirmation(event.target.value);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const payload = await login(form);
      const loggedInUser = payload.user || payload;
      if (loggedInUser.mustChangePassword ?? loggedInUser.must_change_password) {
        setPasswordChangeRequired(true);
        return;
      }
      notify(
        "success",
        "Connexion réussie. Vous êtes redirigé vers le tableau de bord.",
      );
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const serverRetrySeconds = Number(
        err?.response?.data?.retryAfterSeconds,
      );
      if (
        err?.response?.status === 429 &&
        Number.isFinite(serverRetrySeconds) &&
        serverRetrySeconds > 0
      ) {
        setRetrySeconds(serverRetrySeconds);
        setRetryUntil(Date.now() + serverRetrySeconds * 1000);
        console.error(
          err?.response?.data?.message ?? getApiError(err),
        );
      } else {
        setError(getApiError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setError("");
    if (newPassword !== confirmation) {
      setError("Les nouveaux mots de passe ne correspondent pas.");
      return;
    }
    if (newPassword === form.password) {
      setError("Le nouveau mot de passe doit être différent du mot de passe temporaire.");
      return;
    }

    setSubmitting(true);
    try {
      await changeOwnPassword(form.password, newPassword);
      updateUser({ mustChangePassword: false });
      notify("success", "Mot de passe modifié. Vous êtes maintenant connecté.");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-form-wrap">
      <div className="login-header">
        <p className="eyebrow">{mustChangePassword ? "Première connexion" : "Espace de connexion"}</p>
        <h2>{mustChangePassword ? "Modifiez votre mot de passe" : "Bienvenue"}</h2>
      </div>

      {mustChangePassword ? (
        <>
          <p className="recovery-copy" role="status">
            {user?.email ? `Compte : ${user.email}. ` : ""}
            Votre mot de passe temporaire est validé. Choisissez-en un nouveau pour accéder à l’application.
          </p>
          <form className="login-form" onSubmit={handlePasswordChange}>
            <label className="field-group">
              <span>Mot de passe temporaire reçu par e-mail</span>
              <div className="field-with-icon">
                <LockKeyhole size={16} aria-hidden="true" />
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleChange}
                  required
                />
              </div>
            </label>
            <label className="field-group">
              <span>Nouveau mot de passe (8 caractères minimum)</span>
              <input
                className="recovery-input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={newPassword}
                onChange={handleNewPasswordChange}
                required
              />
            </label>
            <label className="field-group">
              <span>Confirmer le nouveau mot de passe</span>
              <input
                className="recovery-input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={confirmation}
                onChange={handleConfirmationChange}
                required
              />
            </label>
            {error ? <p className="error-message" role="alert">{error}</p> : null}
            <button type="submit" className="primary-button" disabled={submitting}>
              {submitting ? "Enregistrement…" : "Modifier et se connecter"}
            </button>
          </form>
        </>
      ) : (
        <>
          <form className="login-form" onSubmit={handleLogin}>
            <label className="field-group">
              <span>E-mail ou nom d’utilisateur</span>
              <div className="field-with-icon">
                <UserRound size={16} aria-hidden="true" />
                <input
                  type="text"
                  name="identifier"
                  autoComplete="username"
                  value={form.identifier}
                  onChange={handleChange}
                  placeholder="lener ou lener@gmail.com"
                  required
                />
              </div>
            </label>
            <label className="field-group">
              <span>Mot de passe</span>
              <div className="field-with-icon">
                <LockKeyhole size={16} aria-hidden="true" />
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  required
                />
              </div>
            </label>
            {error ? <p className="error-message" role="alert">{error}</p> : null}
            <button
              type="submit"
              className="primary-button"
              disabled={submitting || retrySeconds > 0}
            >
              {submitting
                ? "Connexion…"
                : retrySeconds > 0
                  ? `Réessayez dans ${retrySeconds}s`
                  : "Se connecter"}
            </button>
          </form>
          <Link className="recovery-link recovery-back-link" to="/forgot-password">
            Mot de passe oublié ?
          </Link>
        </>
      )}
    </div>
  );
}
