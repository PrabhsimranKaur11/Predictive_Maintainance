import * as React from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Network,
  Search,
  Settings,
  ShieldAlert,
  User,
  Wrench,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useDataset } from '@/context/DatasetContext'
import { cn } from '@/lib/utils'

interface NavItem {
  label: string
  to: string
  icon: React.ComponentType<{ className?: string }>
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Overview', to: '/', icon: LayoutDashboard },
  { label: 'Machine Monitoring', to: '/machines', icon: Cpu },
  { label: 'Failure Prediction', to: '/prediction', icon: ShieldAlert },
  { label: 'Pattern Discovery', to: '/patterns', icon: Network },
  { label: 'Maintenance Advisor', to: '/recommendations', icon: Wrench },
  { label: 'Data Upload & Analysis', to: '/upload', icon: FileSpreadsheet },
  { label: 'Reports & Analytics', to: '/reports', icon: BarChart3 },
]

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview Dashboard',
  '/machines': 'Machine Monitoring',
  '/prediction': 'Failure Prediction',
  '/patterns': 'Pattern Discovery',
  '/recommendations': 'Maintenance Recommendations',
  '/upload': 'Data Upload & Analysis',
  '/reports': 'Reports & Analytics',
}

export function AppLayout() {
  const [collapsed, setCollapsed] = React.useState(false)
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [alertsOpen, setAlertsOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')
  const { alerts, isLiveBackend, isLoaded, datasetLabel } = useDataset()
  const location = useLocation()
  const navigate = useNavigate()

  const baseRoute =
    location.pathname.startsWith('/machines/') ? '/machines' : location.pathname
  const pageTitle = ROUTE_TITLES[baseRoute] ?? 'Machine Detail'

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim().toUpperCase()
    if (!q) return
    if (q.startsWith('CNC-')) {
      navigate(`/machines/${q}`)
    } else {
      navigate(`/machines?q=${encodeURIComponent(searchQuery.trim())}`)
    }
    setSearchQuery('')
  }

  return (
    <div className="flex min-h-screen w-full bg-[#0B1120] text-[#F8FAFC]">
      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Persistent Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#263449] bg-[#111827] transition-all duration-200 lg:static',
          collapsed ? 'w-16' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Brand */}
        <div className="flex h-14 items-center justify-between border-b border-[#263449] px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#22D3EE]/30 bg-[#22D3EE]/10 text-[#22D3EE]">
              <Activity className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-xs font-bold tracking-wide text-[#F8FAFC]">
                  PREDICTIVE PDM
                </div>
                <div className="truncate text-[10px] text-[#94A3B8]">
                  Industrial Sensor AI
                </div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded p-1 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC] lg:inline-flex cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1 text-[#94A3B8] hover:bg-[#1E293B] lg:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-2.5" aria-label="Sidebar Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-md px-2.5 py-2 text-xs font-medium transition-colors',
                    isActive
                      ? 'border border-[#22D3EE]/30 bg-[#22D3EE]/10 text-[#22D3EE]'
                      : 'border border-transparent text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]',
                    collapsed && 'justify-center px-0'
                  )
                }
                title={collapsed ? item.label : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            )
          })}
        </nav>

        {/* Bottom Section: System Status, Settings, User Profile */}
        <div className="space-y-1.5 border-t border-[#263449] p-2.5">
          {!collapsed && (
            <div className="rounded-md border border-[#263449] bg-[#0B1120] px-2.5 py-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#94A3B8]">System Status</span>
                <span className="flex items-center gap-1 font-medium text-[#10B981]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                  Operational
                </span>
              </div>
              <div className="mt-1 text-[10px] text-[#64748B]">
                {isLiveBackend
                  ? 'Connected to Colab ML Backend'
                  : isLoaded
                  ? `CSV: ${datasetLabel}`
                  : 'Awaiting CSV Upload'}
              </div>
            </div>
          )}

          <NavLink
            to="/reports"
            className={cn(
              'flex items-center gap-3 rounded-md px-2.5 py-1.5 text-xs text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]',
              collapsed && 'justify-center px-0'
            )}
            title="Settings & Export"
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Settings & Export</span>}
          </NavLink>

          <div
            className={cn(
              'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-xs text-[#F8FAFC]',
              collapsed && 'justify-center px-0'
            )}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#263449] bg-[#1E293B] text-[#22D3EE]">
              <User className="h-3.5 w-3.5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-xs font-medium">Plant Engineer</div>
                <div className="truncate text-[10px] text-[#94A3B8]">Milling Ops Lead</div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#263449] bg-[#111827]/95 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </Button>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                <span>Predictive Maintenance</span>
                <span>/</span>
                <span className="truncate text-[#22D3EE]">{pageTitle}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isLiveBackend ? (
              <Badge variant="healthy" className="hidden sm:inline-flex">
                LIVE COLAB ML
              </Badge>
            ) : isLoaded ? (
              <Badge variant="cyan" className="hidden sm:inline-flex">
                UPLOADED CSV
              </Badge>
            ) : (
              <Badge variant="muted" className="hidden sm:inline-flex">
                NO CSV LOADED
              </Badge>
            )}

            <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search CNC-001..."
                className="h-8 w-44 rounded-md border border-[#263449] bg-[#0B1120] pl-8 pr-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#22D3EE] focus:outline-none lg:w-56"
              />
            </form>

            <span className="hidden text-[11px] text-[#94A3B8] xl:inline">
              Sync: 2026-12-15 23:45 UTC
            </span>

            {/* Notification Dropdown */}
            <div className="relative">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setAlertsOpen((o) => !o)}
                aria-label="Toggle alerts"
                className="relative"
              >
                <Bell className="h-4 w-4 text-[#94A3B8]" />
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
              </Button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-lg border border-[#263449] bg-[#111827] p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between border-b border-[#263449] pb-2">
                    <span className="text-xs font-semibold text-[#F8FAFC]">
                      Active Machine Alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => setAlertsOpen(false)}
                      className="text-[11px] text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="space-y-2">
                    {alerts.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-[#94A3B8]">
                        No active alerts. Upload a CSV to scan machines.
                      </p>
                    ) : (
                      alerts.slice(0, 3).map((alert) => (
                        <button
                          key={alert.id}
                          type="button"
                          onClick={() => {
                            setAlertsOpen(false)
                            navigate(`/machines/${alert.machineId}`)
                          }}
                          className="w-full rounded border border-[#263449] bg-[#172033] p-2 text-left hover:border-[#22D3EE]/40 cursor-pointer"
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-mono font-semibold text-[#F8FAFC]">
                              {alert.machineId}
                            </span>
                            <Badge variant={alert.severity === 'Critical' ? 'critical' : 'warning'}>
                              {alert.severity}
                            </Badge>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] text-[#94A3B8]">
                            {alert.issue}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
