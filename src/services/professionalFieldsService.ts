import { useEffect, useState } from 'react';
import { apiRequest } from './api.js';

export function useProfessionalFields() {
  const [names, setNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<{ fields: { id: number; name: string }[] }>('/professional-fields', {
      signal: request.signal,
    })
      .then(({ fields }) => {
        if (!request.signal.aborted) setNames(fields.map(({ name }) => name));
      })
      .catch(() => {
        if (!request.signal.aborted) setError('Unable to load professional fields. Reopen this page to try again.');
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false);
      });
    return () => request.abort();
  }, []);

  const placeholder = loading ? 'Loading professional fields…'
    : error ? 'Professional fields unavailable'
    : names.length ? 'Select a professional field'
    : 'No active professional fields';

  return { names, placeholder, error };
}
