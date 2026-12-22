import { Suspense, lazy, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import MasukDaftarPage from './pages/MasukDaftar';

const AuthenticatedWorkspace = lazy(
  () => import('./components/AuthenticatedWorkspace')
);

function AuthGate() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user) {
    return <MasukDaftarPage />;
  }

  return (
    <Suspense fallback={null}>
      <AuthenticatedWorkspace key={user.uid} />
    </Suspense>
  );
}

export default function App() {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.location.pathname !== '/'
    ) {
      window.history.replaceState(null, '', '/');
    }
  }, []);

  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
