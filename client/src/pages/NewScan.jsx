import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createScan } from '../api/scans'
import ErrorBox from '../components/ErrorBox'
import Loader from '../components/Loader'

const TABS = [
  { id: 'paste', label: 'Paste' },
  { id: 'upload', label: 'Upload' },
  { id: 'github', label: 'GitHub' },
]

const MAX_FILE_BYTES = 1024 * 1024
// Same shape the backend accepts: https://github.com/<owner>/<repo>[.git][/]
const GITHUB_URL_RE =
  /^https:\/\/github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]+?(?:\.git)?\/?$/

const SAMPLE_PACKAGE_JSON = JSON.stringify(
  {
    name: 'sample-app',
    version: '1.0.0',
    dependencies: {
      express: '^4.18.0',
      request: '^2.88.2',
      lodash: '^4.17.21',
      react: '^17.0.2',
    },
    devDependencies: {
      nodemon: '^2.0.22',
    },
  },
  null,
  2,
)

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

// Returns { count } for a usable package.json, or { error } describing what is wrong.
function inspectPackageJson(text) {
  if (!text || text.trim() === '') return { error: 'Paste or upload a package.json first.' }

  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    return { error: 'This is not valid JSON.' }
  }

  const deps = isObject(parsed?.dependencies) ? parsed.dependencies : null
  const devDeps = isObject(parsed?.devDependencies) ? parsed.devDependencies : null
  if (!deps && !devDeps) {
    return { error: 'package.json must contain "dependencies" or "devDependencies".' }
  }

  const count = Object.keys(deps || {}).length + Object.keys(devDeps || {}).length
  if (count === 0) {
    return { error: 'package.json must list at least one dependency or devDependency.' }
  }

  return { count }
}

const inputClass = (hasError) =>
  `w-full rounded-md border bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:ring-2 disabled:opacity-60 ${
    hasError
      ? 'border-red-700 focus:ring-red-900'
      : 'border-slate-700 focus:border-sky-500 focus:ring-sky-900'
  }`

function FieldError({ id, message }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1.5 text-xs text-red-400">
      {message}
    </p>
  )
}

export default function NewScan() {
  const navigate = useNavigate()

  const [projectName, setProjectName] = useState('')
  const [tab, setTab] = useState('paste')
  const [pasteText, setPasteText] = useState('')
  const [fileText, setFileText] = useState('')
  const [fileName, setFileName] = useState('')
  const [repoUrl, setRepoUrl] = useState('')

  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState(null)
  const [scanning, setScanning] = useState(false)
  const [packageCount, setPackageCount] = useState(null)

  const clearError = (field) => setErrors((prev) => ({ ...prev, [field]: undefined }))

  function handleFile(event) {
    const file = event.target.files?.[0]
    setFileText('')
    setFileName('')
    clearError('content')
    if (!file) return

    if (!file.name.toLowerCase().endsWith('.json')) {
      setErrors((prev) => ({ ...prev, content: 'Only .json files are accepted.' }))
      event.target.value = ''
      return
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrors((prev) => ({ ...prev, content: 'The file is larger than 1MB.' }))
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result)
      setFileName(file.name)
      setFileText(text)
      const { error } = inspectPackageJson(text)
      if (error) setErrors((prev) => ({ ...prev, content: error }))
    }
    reader.onerror = () => {
      setErrors((prev) => ({ ...prev, content: 'Could not read the file.' }))
    }
    reader.readAsText(file)
  }

  function fillSample() {
    setTab('paste')
    setPasteText(SAMPLE_PACKAGE_JSON)
    if (!projectName.trim()) setProjectName('sample-app')
    setErrors({})
    setApiError(null)
  }

  function validate() {
    const next = {}
    const name = projectName.trim()
    if (name.length < 2 || name.length > 60) {
      next.projectName = 'Project name must be between 2 and 60 characters.'
    }

    let count = null
    if (tab === 'github') {
      if (!GITHUB_URL_RE.test(repoUrl.trim())) {
        next.content = 'Enter a URL like https://github.com/owner/repo.'
      }
    } else {
      const text = tab === 'paste' ? pasteText : fileText
      const result = inspectPackageJson(text)
      if (result.error) {
        next.content = tab === 'upload' && !text ? 'Choose a .json file first.' : result.error
      } else {
        count = result.count
      }
    }

    return { next, count }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (scanning) return

    const { next, count } = validate()
    setErrors(next)
    setApiError(null)
    if (Object.keys(next).length > 0) return

    const payload = { projectName: projectName.trim(), source: tab }
    if (tab === 'github') payload.repoUrl = repoUrl.trim()
    else payload.packageJson = tab === 'paste' ? pasteText : fileText

    setPackageCount(count)
    setScanning(true)
    try {
      const scan = await createScan(payload)
      navigate(`/scans/${scan._id}`)
    } catch (err) {
      setApiError(err)
      setScanning(false)
    }
  }

  return (
    <section className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold">New Scan</h1>
      <p className="mt-2 text-slate-400">
        Check your dependencies for outdated, deprecated and abandoned packages.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-6">
        <fieldset disabled={scanning} className="space-y-6">
          <div>
            <label htmlFor="projectName" className="mb-1.5 block text-sm font-medium text-slate-200">
              Project name
            </label>
            <input
              id="projectName"
              type="text"
              value={projectName}
              maxLength={60}
              placeholder="my-awesome-app"
              aria-invalid={Boolean(errors.projectName)}
              aria-describedby={errors.projectName ? 'projectName-error' : undefined}
              onChange={(e) => {
                setProjectName(e.target.value)
                clearError('projectName')
              }}
              className={inputClass(errors.projectName)}
            />
            <FieldError id="projectName-error" message={errors.projectName} />
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <div role="tablist" className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-1">
                {TABS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => {
                      setTab(id)
                      clearError('content')
                    }}
                    className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                      tab === id ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={fillSample}
                className="text-sm font-medium text-sky-400 transition hover:text-sky-300"
              >
                Try sample
              </button>
            </div>

            {tab === 'paste' && (
              <textarea
                aria-label="package.json contents"
                value={pasteText}
                rows={14}
                spellCheck={false}
                placeholder={'{\n  "dependencies": {\n    "express": "^4.18.0"\n  }\n}'}
                aria-invalid={Boolean(errors.content)}
                aria-describedby={errors.content ? 'content-error' : undefined}
                onChange={(e) => {
                  setPasteText(e.target.value)
                  clearError('content')
                }}
                className={`${inputClass(errors.content)} font-mono`}
              />
            )}

            {tab === 'upload' && (
              <div>
                <input
                  type="file"
                  accept=".json,application/json"
                  aria-label="package.json file"
                  aria-invalid={Boolean(errors.content)}
                  aria-describedby={errors.content ? 'content-error' : undefined}
                  onChange={handleFile}
                  className="block w-full rounded-md border border-dashed border-slate-700 bg-slate-900 px-3 py-6 text-sm text-slate-400 file:mr-4 file:rounded-md file:border-0 file:bg-slate-700 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-100 hover:file:bg-slate-600"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  {fileName ? `Loaded ${fileName}` : 'A .json file, up to 1MB.'}
                </p>
              </div>
            )}

            {tab === 'github' && (
              <div>
                <input
                  type="url"
                  aria-label="GitHub repository URL"
                  value={repoUrl}
                  placeholder="https://github.com/owner/repo"
                  aria-invalid={Boolean(errors.content)}
                  aria-describedby={errors.content ? 'content-error' : undefined}
                  onChange={(e) => {
                    setRepoUrl(e.target.value)
                    clearError('content')
                  }}
                  className={inputClass(errors.content)}
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Public repositories only. We read package.json from the repository root.
                </p>
              </div>
            )}

            <FieldError id="content-error" message={errors.content} />
          </div>

          <button
            type="submit"
            disabled={scanning}
            className="w-full rounded-md bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {scanning ? 'Scanning…' : 'Scan dependencies'}
          </button>
        </fieldset>
      </form>

      {scanning && (
        <Loader
          label={packageCount ? `Scanning ${packageCount} packages…` : 'Scanning packages…'}
        />
      )}

      {apiError && (
        <div className="mt-6">
          <ErrorBox error={apiError} />
        </div>
      )}
    </section>
  )
}
