import { Link } from 'react-router';
import { isHttpError } from '@/shared/lib/api-client';
import { useJobPosting } from '../job-postings/use-job-postings-api';

/**
 * «Creado desde la vacante *título*» en Publicación (D11 de `add-intake-smart-defaults`). El
 * título sale de la vacante; mientras carga, o si falla por otra causa, se lee «Creado desde una
 * vacante». Si responde 404 (se borró y la caché del perfil todavía no lo refleja), no se muestra.
 */
export function SourceJobPostingNote({ postingId }: { postingId: string }) {
  const posting = useJobPosting(postingId);
  if (isHttpError(posting.error, 404)) return null;
  const href = `/admin/perfiles/desde-vacante?vacante=${encodeURIComponent(postingId)}`;
  return (
    <p className="text-sm">
      {posting.data ? (
        <>
          Creado desde la vacante{' '}
          <Link to={href} className="font-medium text-brand-ink hover:underline">
            {posting.data.title}
          </Link>
        </>
      ) : (
        <>
          <Link to={href} className="font-medium text-brand-ink hover:underline">
            Creado desde una vacante
          </Link>
        </>
      )}
    </p>
  );
}
