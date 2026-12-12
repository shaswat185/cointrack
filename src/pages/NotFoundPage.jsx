import { Link } from 'react-router-dom';
import { useTitle } from '../hooks/useTitle';

export default function NotFoundPage() {
  useTitle('Page not found');
  return (
    <div className="state">
      <h1>Page not found</h1>
      <Link to="/">Back to markets</Link>
    </div>
  );
}
