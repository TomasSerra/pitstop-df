'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState, type ReactNode } from 'react';

export function QueryProvider({ children }: { children: ReactNode }) {
  // Create QueryClient inside component to avoid sharing cache between requests
  const [queryClient] = useState(
    () => new QueryClient({
      defaultOptions: {
        queries: {
          // Data stays fresh for 2 minutes before refetch
          staleTime: 1000 * 60 * 2, // 2 minutes

          // Inactive queries remain in cache for 5 minutes
          gcTime: 1000 * 60 * 5, // 5 minutes (formerly cacheTime)

          // Disable automatic refetching on window focus for better UX
          refetchOnWindowFocus: false,

          // Retry failed requests once
          retry: 1,

          // Refetch on mount only if data is stale
          refetchOnMount: true,
        },
        mutations: {
          // Retry failed mutations once
          retry: 1,
        },
      },
    })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
