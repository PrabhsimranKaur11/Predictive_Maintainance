import { useNavigate } from 'react-router-dom'
import { FileSpreadsheet, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export function EmptyDatasetNotice({ title = 'No CSV Dataset Loaded' }: { title?: string }) {
  const navigate = useNavigate()
  return (
    <Card className="border-dashed border-[#263449]">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <FileSpreadsheet className="h-9 w-9 text-[#22D3EE]" />
        <h2 className="mt-3 text-sm font-semibold text-[#F8FAFC]">{title}</h2>
        <p className="mt-1 max-w-md text-xs text-[#94A3B8]">
          Upload your machine sensor CSV file (e.g. ai4i2020.csv) to populate all dashboard tables,
          charts, predictions, and maintenance recommendations from your dataset.
        </p>
        <Button className="mt-4" size="sm" onClick={() => navigate('/upload')}>
          <Upload className="h-3.5 w-3.5" />
          Go to Data Upload & Analysis
        </Button>
      </CardContent>
    </Card>
  )
}
