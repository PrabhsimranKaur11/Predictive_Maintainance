import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { DatasetProvider } from '@/context/DatasetContext'
import { DataUploadPage } from '@/pages/DataUploadPage'
import { FailurePredictionPage } from '@/pages/FailurePredictionPage'
import { MachineDetailPage } from '@/pages/MachineDetailPage'
import { MachineMonitoringPage } from '@/pages/MachineMonitoringPage'
import { MaintenanceRecommendationsPage } from '@/pages/MaintenanceRecommendationsPage'
import { OverviewDashboard } from '@/pages/OverviewDashboard'
import { PatternDiscoveryPage } from '@/pages/PatternDiscoveryPage'
import { ReportsAnalyticsPage } from '@/pages/ReportsAnalyticsPage'

export function App() {
  return (
    <DatasetProvider>
      <HashRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<OverviewDashboard />} />
            <Route path="/machines" element={<MachineMonitoringPage />} />
            <Route path="/machines/:id" element={<MachineDetailPage />} />
            <Route path="/prediction" element={<FailurePredictionPage />} />
            <Route path="/patterns" element={<PatternDiscoveryPage />} />
            <Route path="/recommendations" element={<MaintenanceRecommendationsPage />} />
            <Route path="/upload" element={<DataUploadPage />} />
            <Route path="/reports" element={<ReportsAnalyticsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </DatasetProvider>
  )
}

export default App
