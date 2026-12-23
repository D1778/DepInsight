// `error` is the { code, message } object produced by the api client.
export default function ErrorBox({ error, onRetry }) {
  if (!error) return null

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-900/60 bg-red-950/40 p-4 text-sm"
    >
      <p className="font-mono text-xs font-semibold tracking-wide text-red-400">
        {error.code}
      </p>
      <p className="mt-1 text-red-200">{error.message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-md border border-red-800 px-3 py-1.5 text-xs font-medium text-red-200 transition hover:bg-red-900/40"
        >
          Try again
        </button>
      )}
    </div>
  )
}
