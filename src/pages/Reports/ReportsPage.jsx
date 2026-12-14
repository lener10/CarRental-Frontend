import { useEffect, useState } from 'react'
import { CarFront, CircleDollarSign, FileSpreadsheet, FileText, TrendingDown, TrendingUp } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader.jsx'
import StatCard from '../../components/common/StatCard.jsx'
import DataTable from '../../components/tables/DataTable.jsx'
import { getReports } from '../../services/reportService.js'
import { getApiError } from '../../services/api.js'
import { useAuth } from '../../context/AuthContext.jsx'
import './ReportsPage.css'

function localDate(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function initialPeriod() {
  const today = new Date()
  return {
    from: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`,
    to: localDate(today),
  }
}

function currency(value) {
  return `$${Number(value || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function monthLabel(value) {
  const [year, month] = value.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}

function csvCell(value) {
  const text = String(value ?? '')
  return `"${text.replace(/"/g, '""')}"`
}

function csvAmount(value) {
  return Number(value || 0).toFixed(2).replace('.', ',')
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character])
}

export default function ReportsPage() {
  const { user } = useAuth()
  const isEmployee = user?.role === 'EMPLOYEE'
  const [filters, setFilters] = useState(initialPeriod)
  const [appliedFilters, setAppliedFilters] = useState(initialPeriod)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setReport(null)
    getReports(appliedFilters)
      .then((data) => { if (!cancelled) setReport(data) })
      .catch((err) => { if (!cancelled) setError(getApiError(err)) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [appliedFilters])

  const handleFilterChange = (event) => {
    const { name, value } = event.target
    setFilters((current) => ({ ...current, [name]: value }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setError('')
    if (!filters.from || !filters.to) {
      setError('Choisissez une date de début et une date de fin.')
      return
    }
    if (filters.from > filters.to) {
      setError('La date de début doit précéder ou correspondre à la date de fin.')
      return
    }
    setAppliedFilters({ ...filters })
  }

  const monthlyColumns = [
    { key: 'month', label: 'Mois', render: (row) => monthLabel(row.month) },
    { key: 'grossReceived', label: 'Encaissements', render: (row) => currency(row.grossReceived) },
    { key: 'refunds', label: 'Remboursements', render: (row) => currency(row.refunds) },
    ...(!isEmployee
      ? [
          { key: 'netRevenue', label: 'Revenus nets', render: (row) => currency(row.netRevenue) },
          { key: 'expenses', label: 'Dépenses', render: (row) => currency(row.expenses) },
          { key: 'netResult', label: 'Résultat net', render: (row) => currency(row.netResult) },
        ]
      : []),
  ]

  const exportExcel = () => {
    if (!report) return
    const monthlyRows = [...(report.monthly || [])].sort((a, b) =>
      a.month.localeCompare(b.month),
    )
    const rows = [
      [
        'Type',
        'Mois / période',
        'Encaissements bruts',
        'Remboursements',
        'Locations créées',
        'Locations terminées',
        'Locations annulées',
        ...(!isEmployee ? ['Revenus nets', 'Dépenses', 'Résultat net'] : []),
        'Réservations totales',
        'Réservations en attente',
        'Réservations confirmées',
        'Réservations annulées',
        'Réservations terminées',
      ],
      [
        'Synthèse',
        `${report.period.from} au ${report.period.to}`,
        csvAmount(report.financial?.grossReceived),
        csvAmount(report.financial?.refunds),
        Number(report.rentals?.created || 0),
        Number(report.rentals?.completed || 0),
        Number(report.rentals?.cancelled || 0),
        ...(!isEmployee
          ? [
              csvAmount(report.financial?.netRevenue),
              csvAmount(report.financial?.expenses),
              csvAmount(report.financial?.netResult),
            ]
          : []),
        Number(report.reservations?.total || 0),
        Number(report.reservations?.pending || 0),
        Number(report.reservations?.confirmed || 0),
        Number(report.reservations?.cancelled || 0),
        Number(report.reservations?.completed || 0),
      ],
      ...monthlyRows.map((row) => [
        'Mensuel',
        monthLabel(row.month),
        csvAmount(row.grossReceived),
        csvAmount(row.refunds),
        '',
        '',
        '',
        ...(!isEmployee ? ['', '', ''] : []),
        '',
        '',
        '',
        '',
        '',
      ]),
    ]
    const content = `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}`
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `rapport-carrental-${report.period.from}-${report.period.to}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const exportPdf = () => {
    if (!report) return
    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      setError('Autorisez les fenêtres contextuelles pour imprimer le rapport en PDF.')
      return
    }

    const monthlyRows = (report.monthly || []).map((row) => `
      <tr>
        <td>${escapeHtml(monthLabel(row.month))}</td>
        <td>${escapeHtml(currency(row.grossReceived))}</td>
        <td>${escapeHtml(currency(row.refunds))}</td>
        ${!isEmployee ? `
          <td>${escapeHtml(currency(row.netRevenue))}</td>
          <td>${escapeHtml(currency(row.expenses))}</td>
          <td>${escapeHtml(currency(row.netResult))}</td>
        ` : ''}
      </tr>
    `).join('')

    printWindow.document.open()
    printWindow.document.write(`<!doctype html>
      <html lang="fr">
        <head>
          <meta charset="utf-8">
          <title>Rapport CarRental — ${escapeHtml(report.period.from)} au ${escapeHtml(report.period.to)}</title>
          <style>
            *{box-sizing:border-box}body{margin:0;padding:36px;color:#172033;font:14px Arial,sans-serif}
            h1{margin:0 0 6px;font-size:26px}h2{margin:28px 0 12px;font-size:17px}
            .muted{color:#64748b}.period{margin-bottom:24px}
            .summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
            .card{padding:14px;border:1px solid #dbe3ee;border-radius:10px}
            .label{display:block;margin-bottom:6px;color:#64748b;font-size:12px}
            .value{font-size:18px;font-weight:700}
            table{width:100%;border-collapse:collapse;font-size:11px}
            th,td{padding:9px 8px;border-bottom:1px solid #dbe3ee;text-align:left}
            th{background:#f1f5f9;color:#475569}
            @page{margin:0}
            @media print{body{padding:36px}.card{break-inside:avoid}h2{break-after:avoid}}
          </style>
        </head>
        <body>
          <h1>Rapport CarRental</h1>
          <p class="period muted">Période du ${escapeHtml(report.period.from)} au ${escapeHtml(report.period.to)}</p>
          <h2>Synthèse financière</h2>
          <div class="summary">
            <div class="card"><span class="label">Encaissements bruts</span><strong class="value">${escapeHtml(currency(report.financial?.grossReceived))}</strong></div>
            <div class="card"><span class="label">Remboursements</span><strong class="value">${escapeHtml(currency(report.financial?.refunds))}</strong></div>
            ${!isEmployee ? `
              <div class="card"><span class="label">Revenus nets</span><strong class="value">${escapeHtml(currency(report.financial?.netRevenue))}</strong></div>
              <div class="card"><span class="label">Dépenses</span><strong class="value">${escapeHtml(currency(report.financial?.expenses))}</strong></div>
              <div class="card"><span class="label">Résultat net</span><strong class="value">${escapeHtml(currency(report.financial?.netResult))}</strong></div>
            ` : ''}
          </div>
          <h2>Suivi des locations</h2>
          <div class="summary">
            <div class="card"><span class="label">Créées</span><strong class="value">${escapeHtml(report.rentals?.created ?? 0)}</strong></div>
            <div class="card"><span class="label">Terminées</span><strong class="value">${escapeHtml(report.rentals?.completed ?? 0)}</strong></div>
            <div class="card"><span class="label">Annulées</span><strong class="value">${escapeHtml(report.rentals?.cancelled ?? 0)}</strong></div>
          </div>
          <h2>Réservations créées sur la période</h2>
          <div class="summary">
            <div class="card"><span class="label">Total</span><strong class="value">${escapeHtml(report.reservations?.total ?? 0)}</strong></div>
            <div class="card"><span class="label">En attente</span><strong class="value">${escapeHtml(report.reservations?.pending ?? 0)}</strong></div>
            <div class="card"><span class="label">Confirmées</span><strong class="value">${escapeHtml(report.reservations?.confirmed ?? 0)}</strong></div>
            <div class="card"><span class="label">Annulées</span><strong class="value">${escapeHtml(report.reservations?.cancelled ?? 0)}</strong></div>
            <div class="card"><span class="label">Terminées</span><strong class="value">${escapeHtml(report.reservations?.completed ?? 0)}</strong></div>
          </div>
          <h2>Résumé mensuel</h2>
          ${monthlyRows
            ? `<table><thead><tr><th>Mois</th><th>Encaissements</th><th>Remboursements</th>${!isEmployee ? '<th>Revenus nets</th><th>Dépenses</th><th>Résultat net</th>' : ''}</tr></thead><tbody>${monthlyRows}</tbody></table>`
            : '<p class="muted">Aucune transaction sur cette période.</p>'}
        </body>
      </html>`)
    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const financial = report?.financial || {}
  const rentals = report?.rentals || {}
  const reservations = report?.reservations || {}

  return (
    <div className="page-stack">
      <PageHeader
        title="Rapports"
        subtitle="Consultez les encaissements, locations et réservations sur une période."
        action={
          <div className="reports-export-actions">
            <button type="button" className="secondary-button" onClick={exportExcel} disabled={!report || loading}>
              <FileSpreadsheet size={16} aria-hidden="true" />
              Excel (CSV)
            </button>
            <button type="button" className="secondary-button" onClick={exportPdf} disabled={!report || loading}>
              <FileText size={16} aria-hidden="true" />
              Export PDF
            </button>
          </div>
        }
      />

      <form className="users-toolbar panel-card" onSubmit={handleSubmit}>
        <label className="field-group">
          <span>Du</span>
          <input type="date" name="from" value={filters.from} onChange={handleFilterChange} required />
        </label>
        <label className="field-group">
          <span>Au</span>
          <input type="date" name="to" value={filters.to} onChange={handleFilterChange} required />
        </label>
        <button type="submit" className="primary-button" disabled={loading}>Afficher le rapport</button>
      </form>

      {error ? <p className="error-message" role="alert">{error}</p> : null}
      {loading ? <p role="status">Chargement du rapport…</p> : null}
      {!loading && report ? (
        <>
          <div className="stats-grid">
            {!isEmployee ? (
              <>
                <StatCard title="Revenus nets" value={currency(financial.netRevenue)} detail={`Encaissements moins remboursements · ${report.period.from} au ${report.period.to}`} accent="primary" icon={<CircleDollarSign size={18} />} />
                <StatCard title="Dépenses" value={currency(financial.expenses)} detail="Dépenses enregistrées sur la période" accent="warning" icon={<TrendingDown size={18} />} />
                <StatCard title="Résultat net" value={currency(financial.netResult)} detail="Revenus nets moins dépenses" accent="success" icon={<TrendingUp size={18} />} />
              </>
            ) : null}
            <StatCard title="Locations créées" value={rentals.created ?? 0} detail="Créées pendant la période" accent="info" icon={<CarFront size={18} />} />
          </div>

          <div className="panel-card">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Locations</p>
                <h3>Suivi des locations sur la période</h3>
              </div>
            </div>
            <div className="kpi-list">
              <div className="kpi-item"><span>Terminées</span><strong>{rentals.completed ?? 0}</strong></div>
              <div className="kpi-item"><span>Annulées</span><strong>{rentals.cancelled ?? 0}</strong></div>
              <div className="kpi-item"><span>Encaissements bruts</span><strong>{currency(financial.grossReceived)}</strong></div>
              <div className="kpi-item"><span>Remboursements</span><strong>{currency(financial.refunds)}</strong></div>
            </div>
          </div>

          <div className="panel-card">
            <div className="panel-header">
              <div>
                <p className="eyebrow">Réservations créées sur la période</p>
                <h3>Réservations par statut</h3>
              </div>
            </div>
            <div className="kpi-list">
              <div className="kpi-item"><span>Total</span><strong>{reservations.total ?? 0}</strong></div>
              <div className="kpi-item"><span>En attente</span><strong>{reservations.pending ?? 0}</strong></div>
              <div className="kpi-item"><span>Confirmées</span><strong>{reservations.confirmed ?? 0}</strong></div>
              <div className="kpi-item"><span>Annulées</span><strong>{reservations.cancelled ?? 0}</strong></div>
              <div className="kpi-item"><span>Terminées</span><strong>{reservations.completed ?? 0}</strong></div>
            </div>
          </div>

          <section className="page-stack">
            <h2>Résumé mensuel</h2>
            {report.monthly?.length ? (
              <DataTable columns={monthlyColumns} rows={report.monthly} rowKey="month" searchable={false} pageSize={5} />
            ) : (
              <p className="dashboard-empty-state">Aucune transaction sur cette période.</p>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}


