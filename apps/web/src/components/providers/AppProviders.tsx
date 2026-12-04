"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "sonner";
import { ThemeProvider } from "./ThemeProvider";
import { DialogHost } from "@/components/ui/dialogs";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        {children}
        <DialogHost />
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{ style: { maxWidth: "92vw" } }}
        />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
