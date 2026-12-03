"use client";

import { AuthGuard } from "@/components/auth/AuthGuard";
import { BlogEditor } from "@/components/blog/BlogEditor";

export default function NewStoryPage() {
  return (
    <AuthGuard permission="blog:write">
      <BlogEditor />
    </AuthGuard>
  );
}
