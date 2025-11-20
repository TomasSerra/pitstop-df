import { PostgrestError } from '@supabase/supabase-js';

/**
 * Handles Supabase errors by throwing them so React Query can catch them
 *
 * CRITICAL: Supabase promises never reject - errors are returned in the response.
 * You MUST explicitly throw errors for React Query to detect failures.
 *
 * @param data - The data returned from Supabase query
 * @param error - The error returned from Supabase query
 * @returns The data if no error occurred
 * @throws Error if there was an error or no data was returned
 *
 * @example
 * const { data, error } = await supabase.from('cars').select('*');
 * return handleSupabaseError(data, error);
 */
export function handleSupabaseError<T>(
  data: T | null,
  error: PostgrestError | null
): T {
  if (error) {
    throw new Error(`${error.message}${error.details ? `: ${error.details}` : ''}`);
  }
  if (data === null) {
    throw new Error('No data returned from Supabase');
  }
  return data;
}
