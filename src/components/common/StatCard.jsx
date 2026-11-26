export default function StatCard({ title, value, detail, accent = 'primary', icon }) {
  return (
    <div className="stat-card">
      <div className="stat-header">
        <div>
          <p className="stat-label">{title}</p>
          <h3>{value}</h3>
        </div>
        <div className={`stat-icon stat-${accent}`}>{icon}</div>
      </div>
      <span className="stat-detail">{detail}</span>
    </div>
  )
}
