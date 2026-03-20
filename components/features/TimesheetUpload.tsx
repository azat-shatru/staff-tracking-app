'use client'

import { useRef, useState } from 'react'
import { processTimesheet, type TimesheetRow, type TimesheetResult } from '@/app/staffing/timesheet-actions'

export default function TimesheetUpload() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<TimesheetResult | null>(null)

  function parseCSV(text: string): TimesheetRow[] {
    const lines = text.trim().split(/\r?\n/)
    if (lines.length < 2) return []
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase())
    return lines.slice(1).filter(l => l.trim()).map(line => {
      const values = line.split(',').map(v => v.trim())
      const obj: Record<string, string> = {}
      headers.forEach((h, i) => { obj[h] = values[i] ?? '' })
      return {
        email:        obj['email'] ?? '',
        project_name: obj['project_name'] ?? obj['project'] ?? '',
        week_start:   obj['week_start'] ?? '',
        hours:        obj['hours'] ?? '',
      }
    })
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setProcessing(true)
    setResult(null)
    const text = await file.text()
    const rows = parseCSV(text)
    if (rows.length === 0) {
      setResult({ imported: 0, errors: [{ row: 0, message: 'No data rows found in file.' }] })
      setProcessing(false)
      return
    }
    const res = await processTimesheet(rows)
    setResult(res)
    setProcessing(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  function downloadTemplate() {
    const csv = 'email,project_name,week_start,hours\nalice@company.com,Brand Health Q2 2026,2026-03-16,15\n'
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'timesheet_template.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <button
          onClick={() => inputRef.current?.click()}
          disabled={processing}
          className="text-xs px-3 py-1.5 border border-gray-200 rounded text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          {processing ? 'Processing...' : '↑ Upload Timesheet'}
        </button>
        <button
          onClick={downloadTemplate}
          className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
          title="Download CSV template"
        >
          ↓ Template
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="hidden"
        />
      </div>

      {result && (
        <div className={`mt-2 text-xs rounded-md px-3 py-2 ${result.errors.length > 0 ? 'bg-yellow-50 border border-yellow-200' : 'bg-green-50 border border-green-200'}`}>
          <p className={result.errors.length > 0 ? 'text-yellow-800' : 'text-green-700'}>
            {result.imported} row{result.imported !== 1 ? 's' : ''} imported.
            {result.errors.length > 0 && ` ${result.errors.length} error${result.errors.length !== 1 ? 's' : ''}.`}
          </p>
          {result.errors.map((e, i) => (
            <p key={i} className="text-yellow-700 mt-0.5">
              Row {e.row}: {e.message}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
