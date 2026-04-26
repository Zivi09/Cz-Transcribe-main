import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { transcripts } from "@/lib/schema";
import { eq, desc } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import DashboardClient from "@/components/DashboardClient";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/");

  const userTranscripts = await db
    .select()
    .from(transcripts)
    .where(eq(transcripts.userId, session.user.id))
    .orderBy(desc(transcripts.createdAt));

  return <DashboardClient initialTranscripts={userTranscripts} />;
}
