"use client";

import { useQuery } from "@tanstack/react-query";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { BlogEditor } from "@/components/blog/BlogEditor";
import { Skeleton } from "@/components/ui/Skeleton";
import { blogApi } from "@/lib/api/blog.api";

function Edit({ id }: { id: string }) {
  const { data, isLoading, isError } = useQuery({ queryKey: ["blog-admin", id], queryFn: () => blogApi.get(id) });
  if (isLoading) return <Skeleton className="mx-auto h-96 max-w-4xl" />;
  if (isError || !data) return <p className="p-6 text-center text-[var(--fg-muted)]">Story not found.</p>;
  return <BlogEditor post={data} />;
}

export default function EditStoryPage({ params }: { params: { id: string } }) {
  return (
    <AuthGuard permission="blog:write">
      <Edit id={params.id} />
    </AuthGuard>
  );
}
