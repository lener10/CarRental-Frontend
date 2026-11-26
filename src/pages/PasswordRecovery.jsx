import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { getApiError } from "../services/api.js";
import {
  requestPasswordReset,
  resetForgottenPassword,
} from "../services/authService.js";
import { useNotification } from "../components/common/Notification.jsx";

export default function PasswordRecovery({ mode }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useNotification();
  const token = searchParams.get("token") || "";
  const hasValidToken = /^[a-f0-9]{64}$/i.test(token);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleRequest = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordReset(email);
      setSubmitted(true);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (event) => {
    event.preventDefault();
    setError("");
    if (!hasValidToken) {
      setError("Le jeton de réinitialisation est absent ou invalide.");
      return;
    }
    if (password !== confirmation) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    setBusy(true);
    try {
      await resetForgottenPassword(token, password);
      notify("success", "Mot de passe modifié. Vous pouvez vous connecter.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  if (mode === "reset") {
    return (
      <div className="login-form-wrap">
        <div className="login-header">
          <p className="eyebrow">Sécurité du compte</p>
          <h2>Nouveau mot de passe</h2>
        </div>
        {!hasValidToken ? (
          <div className="recovery-message" role="alert">
            <p>Ce lien de réinitialisation est absent ou son jeton est invalide.</p>
            <Link className="recovery-link" to="/forgot-password">
              Demander un nouveau lien
            </Link>
          </div>
        ) : (
          <form className="login-form" onSubmit={handleReset}>
            <label className="field-group">
              <span>Nouveau mot de passe (8 caractères minimum)</span>
              <input
                className="recovery-input"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(event) => {
                  setError("");
                  setPassword(event.target.value);
                }}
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
                onChange={(event) => {
                  setError("");
                  setConfirmation(event.target.value);
                }}
                required
              />
            </label>
            {error ? (
              <p className="error-message" role="alert">
                {error}
              </p>
            ) : null}
            <button type="submit" className="primary-button" disabled={busy}>
              {busy ? "Enregistrement..." : "Enregistrer le mot de passe"}
            </button>
          </form>
        )}
        <Link className="recovery-link recovery-back-link" to="/login">
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div className="login-form-wrap">
      <div className="login-header">
        <p className="eyebrow">Accès au compte</p>
        <h2>Mot de passe oublié ?</h2>
      </div>
      {submitted ? (
        <div className="recovery-message" role="status">
          <p>
            Si un compte correspond à cette adresse, un lien de réinitialisation
            sera envoyé.
          </p>
        </div>
      ) : (
        <form className="login-form" onSubmit={handleRequest}>
          <p className="recovery-copy">
            Saisissez l'adresse e-mail associée à votre compte.
          </p>
          <label className="field-group">
            <span>Adresse e-mail</span>
            <input
              className="recovery-input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setError("");
                setEmail(event.target.value);
              }}
              maxLength={190}
              required
            />
          </label>
          {error ? (
            <p className="error-message" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? "Envoi..." : "Envoyer le lien"}
          </button>
        </form>
      )}
      <Link className="recovery-link recovery-back-link" to="/login">
        Retour à la connexion
      </Link>
    </div>
  );
}
