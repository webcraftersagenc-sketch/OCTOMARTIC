import { useState, type FormEvent } from 'react';
import type { z } from 'zod';

/** Minimal form helper: validates FormData with a Zod schema, returns first error per field. */
export function useZodForm<S extends z.ZodType>(schema: S, onValid: (data: z.output<S>) => void) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget));
    const result = schema.safeParse(raw);
    if (result.success) {
      setErrors({});
      onValid(result.data);
      return;
    }
    const next: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? '');
      next[key] ??= issue.message;
    }
    setErrors(next);
  };
  return { errors, onSubmit };
}
