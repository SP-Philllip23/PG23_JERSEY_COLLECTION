import { Link } from 'react-router';
import { EmptyState } from '../components/States';

export function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      text="That page doesn’t exist."
      action={
        <Link to="/" className="btn-ghost">
          Back to collection
        </Link>
      }
    />
  );
}
