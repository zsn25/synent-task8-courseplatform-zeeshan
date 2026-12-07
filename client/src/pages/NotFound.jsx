import { Link } from 'react-router';
import { EmptyState } from '../components/ui.jsx';

export default function NotFound() {
  return (
    <div className="px-4 py-20">
      <EmptyState icon="🧭" title="Page not found" action={<Link to="/" className="btn-primary">Go home</Link>}>
        The page you're looking for doesn't exist or has moved.
      </EmptyState>
    </div>
  );
}
