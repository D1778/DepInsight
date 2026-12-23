import { useParams } from 'react-router-dom'
import PagePlaceholder from '../components/PagePlaceholder'

export default function ProjectHistory() {
  const { id } = useParams()
  return <PagePlaceholder title="Project History" description={`Project ${id}`} />
}
