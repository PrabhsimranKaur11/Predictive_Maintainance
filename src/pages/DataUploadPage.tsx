import * as React from 'react'
import { Download, FileSpreadsheet, Play, Trash2, Upload } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useDataset } from '@/context/DatasetContext'
import { SAMPLE_CSV_CONTENT } from '@/data/mockData'
import { runCsvAiAnalysis, validateCsvText } from '@/services/api'
import type { CsvValidationSummary, UploadAnalysisResult } from '@/types/maintenance'

export function DataUploadPage() {
  const { applyUploadResult } = useDataset()
  const [file, setFile] = React.useState<File | null>(null)
  const [csvText, setCsvText] = React.useState<string>('')
  const [validation, setValidation] = React.useState<CsvValidationSummary | null>(null)
  const [analysis, setAnalysis] = React.useState<UploadAnalysisResult | null>(null)
  const [analyzing, setAnalyzing] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [dragOver, setDragOver] = React.useState(false)

  const handleFileSelected = async (selected: File) => {
    setError(null)
    setAnalysis(null)
    if (!selected.name.toLowerCase().endsWith('.csv')) {
      setError('Invalid file type. Please upload a .csv telemetry file.')
      return
    }
    try {
      const text = await selected.text()
      const summary = validateCsvText(selected.name, selected.size, text)
      setFile(selected)
      setCsvText(text)
      setValidation(summary)
      if (!summary.isValid) {
        setError(
          summary.totalRecords === 0
            ? 'The uploaded CSV file is empty.'
            : `Missing required columns: ${summary.missingRequiredColumns.join(', ')}`
        )
      }
    } catch {
      setError('Failed to read the selected CSV file.')
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setCsvText('')
    setValidation(null)
    setAnalysis(null)
    setError(null)
  }

  const handleRunAnalysis = async () => {
    if (!file || !validation?.isValid) return
    setAnalyzing(true)
    setError(null)
    try {
      const result = await runCsvAiAnalysis(file, csvText)
      setAnalysis(result)
      applyUploadResult(file.name, result)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.')
    } finally {
      setAnalyzing(false)
    }
  }

  const handleDownloadSample = () => {
    const blob = new Blob([SAMPLE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'ai4i2020_sample.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#F8FAFC]">
            Upload Machine Sensor Data
          </h1>
          <p className="text-xs text-[#94A3B8]">
            Ingest CSV telemetry datasets, validate sensor schemas, and run predictive maintenance analysis.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={handleDownloadSample}>
          <Download className="h-3.5 w-3.5" />
          Download Sample CSV
        </Button>
      </div>

      {/* Drag & Drop Upload Box */}
      <Card>
        <CardContent className="p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              const dropped = e.dataTransfer.files?.[0]
              if (dropped) handleFileSelected(dropped)
            }}
            className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
              dragOver
                ? 'border-[#22D3EE] bg-[#22D3EE]/5'
                : 'border-[#263449] bg-[#111827]/60'
            }`}
          >
            <Upload className="h-8 w-8 text-[#22D3EE]" />
            <p className="mt-3 text-sm font-medium text-[#F8FAFC]">
              Drag and drop your machine sensor CSV here
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Expected columns: Temperature, Rotational Speed, Torque, Tool Wear, Build Quality (Type)
            </p>

            <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#263449] bg-[#1E293B] px-4 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-[#263449]">
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#22D3EE]" />
              Browse Local CSV
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0]
                  if (picked) handleFileSelected(picked)
                }}
              />
            </label>
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-2.5 text-xs text-[#EF4444]">
              {error}
            </div>
          )}

          {file && validation && (
            <div className="mt-4 flex flex-col justify-between gap-3 rounded-md border border-[#263449] bg-[#111827] p-4 sm:flex-row sm:items-center">
              <div className="text-xs">
                <div className="font-mono font-semibold text-[#F8FAFC]">{file.name}</div>
                <div className="text-[#94A3B8]">
                  {(file.size / 1024).toFixed(1)} KB • {validation.totalRecords} records •{' '}
                  {validation.machineCount} units
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleRemoveFile}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
                <Button
                  size="sm"
                  disabled={!validation.isValid || analyzing}
                  onClick={handleRunAnalysis}
                >
                  <Play className="h-3.5 w-3.5" />
                  {analyzing ? 'Running AI Analysis...' : 'Run AI Analysis'}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dataset Validation & Preview */}
      {validation && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Dataset Overview & Validation</CardTitle>
              <CardDescription>
                Columns detected: {validation.detectedColumns.join(', ')}
              </CardDescription>
            </div>
            <Badge variant={validation.isValid ? 'healthy' : 'critical'}>
              {validation.isValid ? 'Schema Validated' : 'Validation Failed'}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Total Records</div>
                <div className="mt-1 font-mono text-lg font-bold">{validation.totalRecords}</div>
              </div>
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Unique Machines</div>
                <div className="mt-1 font-mono text-lg font-bold">{validation.machineCount}</div>
              </div>
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Missing Values</div>
                <div className="mt-1 font-mono text-lg font-bold">{validation.missingValues}</div>
              </div>
              <div className="rounded border border-[#263449] bg-[#111827] p-3 text-xs">
                <div className="text-[#94A3B8]">Duplicate Rows</div>
                <div className="mt-1 font-mono text-lg font-bold">{validation.duplicateRecords}</div>
              </div>
            </div>

            {validation.previewRows.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#263449] text-[#94A3B8]">
                      {validation.detectedColumns.map((col) => (
                        <th key={col} className="py-2 pr-4 font-medium whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#263449]/60">
                    {validation.previewRows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {validation.detectedColumns.map((col) => (
                          <td key={col} className="py-2 pr-4 font-mono whitespace-nowrap">
                            {String(row[col] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Analysis Results */}
      {analysis && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>AI Analysis Results</CardTitle>
              <CardDescription>
                Completed at {analysis.analyzedAt} • {analysis.predictedFailures} high-risk units •{' '}
                {analysis.anomaliesDetected} anomalies flagged
              </CardDescription>
            </div>
            {analysis.isDemoResult && (
              <Badge variant="warning">DEMO INFERENCE (Backend Offline)</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#263449] text-[#94A3B8]">
                    <th className="py-2 pr-4 font-medium">Machine ID</th>
                    <th className="py-2 pr-4 font-medium">Torque</th>
                    <th className="py-2 pr-4 font-medium">Tool Wear</th>
                    <th className="py-2 pr-4 font-medium">Risk Prob.</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Recommended Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#263449]/60">
                  {analysis.machines.slice(0, 20).map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-4 font-mono font-semibold">{m.id}</td>
                      <td className="py-2 pr-4 font-mono">{m.torqueNm} Nm</td>
                      <td className="py-2 pr-4 font-mono">{m.toolWearMin} min</td>
                      <td className="py-2 pr-4 font-mono font-semibold">{m.failureProbability}%</td>
                      <td className="py-2 pr-4">
                        <Badge
                          variant={
                            m.status === 'Critical'
                              ? 'critical'
                              : m.status === 'Warning'
                              ? 'warning'
                              : 'healthy'
                          }
                        >
                          {m.status}
                        </Badge>
                      </td>
                      <td className="py-2 font-medium text-[#22D3EE]">{m.recommendedAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
