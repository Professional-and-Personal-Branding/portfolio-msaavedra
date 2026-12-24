import { Link } from 'react-router';
import { Button } from '@/shared/components/ui/button';
import { EmptyState } from './states';

/** Cualquier dirección de `/admin/*` que no corresponde a una pantalla (D2 de `fix-admin-quick-frictions`). */
export function NotFoundScreen() {
  return (
    <EmptyState
      headingLevel={1}
      title="Esta pantalla no existe"
      description="La dirección no corresponde a ninguna pantalla del panel."
      action={
        <Button asChild>
          <Link to="/admin">Ir al Dashboard</Link>
        </Button>
      }
    />
  );
}
