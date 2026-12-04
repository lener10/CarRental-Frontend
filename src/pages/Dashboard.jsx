import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  CalendarDays,
  CarFront,
  CircleDollarSign,
  Clock3,
  Users,
} from "lucide-react";
import PageHeader from "../components/common/PageHeader.jsx";
import StatCard from "../components/common/StatCard.jsx";
import { getDashboardStats } from "../services/vehicleService.js";
import { useAuth } from "../context/AuthContext.jsx";
import "./Dashboard.css";

const initialStats = {
  totalVehicles: 0,
  availableVehicles: 0,
  rentedVehicles: 0,
  totalRentals: 0,
  ongoingRentals: 0,
  overdueRentals: 0,
  totalExpenses: 0,
  expenses: 0,
  estimatedProfit: 0,
  totalClients: 0,
  totalReservations: 0,
  occupancyRate: 0,
  revenue: 0,
  averageDailyPrice: 0,
  onTimeReturnRate: 0,
  monthlyRevenue: [],
  vehicleDistribution: [],
  availabilityDistribution: [],
  lastRentals: [],
  recentReservations: [],
};
const COLORS = ["#2563eb", "#0ea5e9", "#f59e0b", "#94a3b8"];
const rentalStatusLabels = {
  ONGOING: "En cours",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};
const reservationStatusLabels = {
  PENDING: "En attente",
  CONFIRMED: "Confirmée",
  CANCELLED: "Annulée",
  COMPLETED: "Terminée",
};

function formatCurrency(value) {
  return `$${Number(value || 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatMonth(month) {
  const date = new Date(`${month}-01T00:00:00`);
  return Number.isNaN(date.getTime())
    ? month
    : date.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
}

function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

function formatDateOnly(value) {
  if (!value) return "—";
  const parts = String(value).slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !part)) return value;
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString("fr-FR");
}

function clientName(record) {
  return (
    [record.client?.firstName, record.client?.lastName]
      .filter(Boolean)
      .join(" ") || "Client inconnu"
  );
}

function vehicleName(record) {
  const vehicle = record.vehicle;
  if (!vehicle) return "Véhicule inconnu";
  return (
    [vehicle.brand, vehicle.model].filter(Boolean).join(" ") +
    (vehicle.registrationNumber ? ` · ${vehicle.registrationNumber}` : "")
  );
}

function statusClass(status) {
  if (status === "COMPLETED" || status === "CONFIRMED") return "badge-success";
  if (status === "CANCELLED") return "badge-muted";
  return "badge-warning";
}

export default function Dashboard() {
  const { hasRole } = useAuth();
  const canViewFinancials = hasRole(["ADMIN", "MANAGER"]);
  const [stats, setStats] = useState(initialStats);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getDashboardStats()
      .then((data) => {
        if (!cancelled) setStats({ ...initialStats, ...data });
      })
      .catch(() => {
        if (!cancelled)
          setError("Impossible de charger les données du tableau de bord.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const revenueData = (stats.monthlyRevenue || []).map((item) => ({
    name: formatMonth(item.month),
    revenue: Number(item.revenue || 0),
  }));
  const vehicleData = (stats.vehicleDistribution || []).map((item) => ({
    ...item,
    total: Number(item.total || 0),
  }));
  const occupancyData = (stats.availabilityDistribution || []).map((item) => ({
    ...item,
    value: Number(item.value || 0),
  }));

  return (
    <div className="page-stack dashboard-page">
      <PageHeader
        title="Tableau de bord"
        subtitle="Vue d’ensemble du parc et des locations."
      />
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      <div className="stats-grid">
        <StatCard
          title="Véhicules"
          value={stats.totalVehicles}
          detail="Véhicules au total"
          accent="primary"
          icon={<CarFront size={18} />}
        />
        <StatCard
          title="Disponibles"
          value={stats.availableVehicles}
          detail="Prêts à être loués"
          accent="success"
          icon={<Activity size={18} />}
        />
        <StatCard
          title="Locations"
          value={stats.totalRentals}
          detail="Locations créées au total"
          accent="warning"
          icon={<CarFront size={18} />}
        />
        <StatCard
          title="Locations en cours"
          value={stats.ongoingRentals}
          detail="Locations actuellement actives"
          accent="info"
          icon={<CarFront size={18} />}
        />
        <StatCard
          title="Locations en retard"
          value={stats.overdueRentals}
          detail="Retour prévu dépassé"
          accent="warning"
          icon={<Clock3 size={18} />}
        />
        {canViewFinancials && (
          <>
            <StatCard
              title="Dépenses"
              value={formatCurrency(stats.expenses)}
              detail={`${stats.totalExpenses} dépense(s) enregistrée(s)`}
              accent="warning"
              icon={<Activity size={18} />}
            />
            <StatCard
              title="Bénéfice estimé"
              value={
                <span
                  style={{
                    color:
                      Number(stats.estimatedProfit) < 0
                        ? "var(--danger)"
                        : undefined,
                  }}
                >
                  {formatCurrency(stats.estimatedProfit)}
                </span>
              }
              detail="Chiffre d’affaires net − dépenses"
              accent="success"
              icon={<CircleDollarSign size={18} />}
            />
          </>
        )}
        <StatCard
          title="Clients"
          value={stats.totalClients}
          detail="Nombre de clients"
          accent="info"
          icon={<Users size={18} />}
        />
      </div>

      <div className="panel-grid two-columns">
        {canViewFinancials && (
          <div className="panel-card panel-card-large">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Performance</p>
                <h3>Évolution du chiffre d’affaires net</h3>
              </div>
              <div className="panel-tag">
                <CircleDollarSign size={16} />
                CA net : {formatCurrency(stats.revenue)}
              </div>
            </div>
            <div className="chart-wrap">
              {revenueData.length ? (
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={revenueData}>
                    <defs>
                      <linearGradient
                        id="revenueFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="#2563eb"
                          stopOpacity={0.6}
                        />
                        <stop
                          offset="95%"
                          stopColor="#2563eb"
                          stopOpacity={0.05}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#dfe7f5" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip formatter={(value) => formatCurrency(value)} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#2563eb"
                      fill="url(#revenueFill)"
                      strokeWidth={3}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="dashboard-empty-state">
                  Aucun revenu enregistré pour le moment.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="panel-card">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Répartition</p>
              <h3>Composition du parc</h3>
            </div>
          </div>
          <div className="chart-wrap">
            {vehicleData.length ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={vehicleData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dfe7f5" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar
                    dataKey="total"
                    name="Véhicules"
                    radius={[8, 8, 0, 0]}
                    fill="#0ea5e9"
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="dashboard-empty-state">
                Aucun véhicule à répartir.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="panel-grid two-columns">
        <div className="panel-card">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Utilisation</p>
              <h3>Disponibilité des véhicules</h3>
            </div>
          </div>
          <div className="chart-wrap">
            {occupancyData.some((item) => item.value > 0) ? (
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={occupancyData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={2}
                  >
                    {occupancyData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="dashboard-empty-state">
                Aucune donnée de disponibilité.
              </p>
            )}
          </div>
        </div>

        <div className="panel-card">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Indicateurs</p>
              <h3>Résumé des opérations</h3>
            </div>
          </div>
          <div className="kpi-list">
            <div className="kpi-item">
              <span>Réservations</span>
              <strong>{stats.totalReservations}</strong>
            </div>
            <div className="kpi-item">
              <span>Taux d’occupation</span>
              <strong>{stats.occupancyRate}%</strong>
            </div>
            {canViewFinancials && (
              <div className="kpi-item">
                <span>Tarif journalier moyen</span>
                <strong>{formatCurrency(stats.averageDailyPrice)}</strong>
              </div>
            )}
            <div className="kpi-item">
              <span>Retours à l’heure</span>
              <strong>{stats.onTimeReturnRate}%</strong>
            </div>
          </div>
        </div>
      </div>

      <div className="panel-grid two-columns dashboard-recent-grid">
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Activité récente</p>
              <h3>Dernières locations</h3>
            </div>
            <div className="panel-tag">{stats.lastRentals.length} récentes</div>
          </div>
          {stats.lastRentals.length ? (
            <div className="dashboard-activity-list">
              {stats.lastRentals.map((rental) => (
                <article className="dashboard-activity-item" key={rental.id}>
                  <div className="dashboard-activity-main">
                    <span className="dashboard-activity-client">
                      {clientName(rental)}
                    </span>
                    <strong className="dashboard-activity-title">
                      {vehicleName(rental)}
                    </strong>
                    <div className="dashboard-activity-meta">
                      <span>
                        <CalendarDays size={12} />{" "}
                        {formatDateTime(rental.startAt)}
                      </span>
                      <span>
                        <Clock3 size={12} /> Retour prévu :{" "}
                        {formatDateTime(rental.expectedReturnAt)}
                      </span>
                    </div>
                  </div>
                  <div className="dashboard-activity-side">
                    <div className={`badge ${statusClass(rental.status)}`}>
                      {rentalStatusLabels[rental.status] || rental.status}
                    </div>
                    {canViewFinancials && (
                      <span className="dashboard-activity-amount">
                        {formatCurrency(rental.totalAmount)}
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty-state">
              Aucune location enregistrée pour le moment.
            </p>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Activité récente</p>
              <h3>Réservations récentes</h3>
            </div>
            <div className="panel-tag">
              {stats.recentReservations.length} récentes
            </div>
          </div>
          {stats.recentReservations.length ? (
            <div className="dashboard-activity-list">
              {stats.recentReservations.map((reservation) => (
                <article
                  className="dashboard-activity-item"
                  key={reservation.id}
                >
                  <div className="dashboard-activity-main">
                    <span className="dashboard-activity-client">
                      {clientName(reservation)}
                    </span>
                    <strong className="dashboard-activity-title">
                      {vehicleName(reservation)}
                    </strong>
                    <div className="dashboard-activity-meta">
                      <span>
                        <CalendarDays size={12} />{" "}
                        {formatDateOnly(reservation.startDate)} –{" "}
                        {formatDateOnly(reservation.endDate)}
                      </span>
                      {canViewFinancials && (
                        <span>
                          <CarFront size={12} />{" "}
                          {formatCurrency(reservation.estimatedTotal)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="dashboard-activity-side">
                    <div className={`badge ${statusClass(reservation.status)}`}>
                      {reservationStatusLabels[reservation.status] ||
                        reservation.status}
                    </div>
                    {canViewFinancials && (
                      <span className="dashboard-activity-amount muted">
                        Estimation
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty-state">
              Aucune réservation enregistrée pour le moment.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
