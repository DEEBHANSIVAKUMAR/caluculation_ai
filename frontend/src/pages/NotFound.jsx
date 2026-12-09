import { Link } from 'react-router-dom';
import Button from '../components/common/Button';
import { Home, Search, RotateCcw } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary-50 px-4">
      <div className="text-center">
        <div className="mb-6">
          <span className="text-9xl font-bold text-secondary-200">404</span>
        </div>
        <h1 className="text-3xl font-bold text-secondary-900 mb-4">Page Not Found</h1>
        <p className="text-secondary-600 mb-8 max-w-md mx-auto">
          Sorry, we couldn't find the page you're looking for. It might have been moved or doesn't exist.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link to="/dashboard">
            <Button leftIcon={<Home className="w-4 h-4" />} size="lg">
              Go to Dashboard
            </Button>
          </Link>
          <Button variant="outline" leftIcon={<RotateCcw className="w-4 h-4" />} onClick={() => window.history.back()}>
            Go Back
          </Button>
        </div>
        <div className="mt-12 p-6 bg-white rounded-xl border border-secondary-200">
          <p className="text-sm text-secondary-500 mb-4">Or try one of these links:</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/projects/new/area" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
              New Area Project
            </Link>
            <Link to="/projects/new/volume" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
              New Volume Project
            </Link>
            <Link to="/login" className="text-primary-600 hover:text-primary-700 text-sm font-medium">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}