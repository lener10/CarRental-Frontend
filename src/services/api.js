import axios from "axios";

export const TOKEN_KEY = "carrental_access_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000/api",
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function getApiError(error) {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.join(" ");
  if (typeof message === "string") return message;
  if (error?.code === "ECONNABORTED") return "La requête a expiré. Réessayez.";
  if (!error?.response)
    return "Impossible de joindre le serveur. Vérifiez que l’API est démarrée.";
  return `Une erreur est survenue (${error.response.status}).`;
}

export default api;
