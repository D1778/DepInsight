export default function PagePlaceholder({ title, description }) {
  return (
    <section>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {description && <p className="mt-2 text-slate-400">{description}</p>}
    </section>
  )
}
