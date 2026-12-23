import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteProject, getProjects } from '../api/scans'
import ConfirmDialog from '../components/ConfirmDialog'
import ErrorBox from '../components/ErrorBox'
import GradeBadge from '../components/GradeBadge'
import Loader from '../components/Loader'
import useApi from '../hooks/useApi'
import { formatDate } from '../utils/scan'

const SOURCE_LABELS = { paste: 'Pasted', upload: 'Uploaded file', github: 'GitHub' }

export default function Projects() {
  const fetcher = useCallback(() => getProjects(), [])
  const { status, data, error, reload, setData } = useApi(fetcher)

  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const closeDialog = useCallback(() => {
    setToDelete(null)
    setDeleteError(null)
  }, [])

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteProject(toDelete._id)
      setData((projects) => projects.filter((p) => p._id !== toDelete._id))
      closeDialog()
    } catch (err) {
      setDeleteError(err)
    } finally {
      setDeleting(false)
    }
  }

  if (status === 'loading') return <Loader label="Loading projects…" />
  if (status === 'error') {
    return (
      <div className="mx-auto max-w-xl">
        <ErrorBox error={error} onRetry={reload} />
      </div>
    )
  }

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Projects</h1>
        <Link
          to="/"
          className="rounded-md bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          New scan
        </Link>
      </div>

      {data.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-800 py-16 text-center">
          <p className="text-slate-300">No projects yet.</p>
          <p className="mt-1 text-sm text-slate-500">Scan a package.json to create your first one.</p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-md bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            Start a new scan
          </Link>
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((project) => (
            <li
              key={project._id}
              className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <Link
                  to={`/projects/${project._id}`}
                  className="min-w-0 truncate text-lg font-semibold text-slate-100 transition hover:text-sky-400"
                >
                  {project.name}
                </Link>
                <GradeBadge score={project.latestScore} grade={project.latestGrade} />
              </div>

              <dl className="mt-3 space-y-1 text-sm text-slate-400">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Source</dt>
                  <dd>{SOURCE_LABELS[project.source] || '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Last scanned</dt>
                  <dd>{formatDate(project.updatedAt)}</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-center justify-between">
                <Link
                  to={`/projects/${project._id}`}
                  className="text-sm font-medium text-sky-400 transition hover:text-sky-300"
                >
                  View history →
                </Link>
                <button
                  type="button"
                  onClick={() => setToDelete(project)}
                  className="rounded-md border border-slate-700 px-3 py-1 text-xs font-medium text-slate-400 transition hover:border-red-800 hover:text-red-400"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {toDelete && (
        <ConfirmDialog
          title={`Delete "${toDelete.name}"?`}
          message="This permanently deletes the project and all of its scans. This cannot be undone."
          confirmLabel="Delete project"
          busy={deleting}
          error={deleteError}
          onConfirm={confirmDelete}
          onCancel={closeDialog}
        />
      )}
    </section>
  )
}
