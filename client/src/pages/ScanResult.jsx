import { useParams } from 'react-router-dom'
import PagePlaceholder from '../components/PagePlaceholder'

export default function ScanResult() {
  const { id } = useParams()
  return <PagePlaceholder title="Scan Result" description={`Scan ${id}`} />
}
