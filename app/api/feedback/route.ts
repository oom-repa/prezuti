import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { issueBody, issueTitle, parseFeedbackInput, type FeedbackRecord } from "@/lib/feedback";
import { createFeedbackIssue, feedbackContext } from "@/lib/feedback-server";
import { feedback } from "@/lib/schema";
import { takeFeedbackSlot } from "@/lib/feedback-limit";

/**
 * Zpětná vazba (i od nepřihlášených): uloží se do tabulky `feedback` a s FEEDBACK_GITHUB_TOKEN
 * se založí i issue v soukromém repu FEEDBACK_GITHUB_REPO.
 */
export async function POST(request: Request) {
  const input = parseFeedbackInput(await request.json().catch(() => null));
  if (!input) return Response.json({ ok: false, error: "Napište prosím pár slov." }, { status: 400 });

  const ctx = await feedbackContext();
  const limited = await takeFeedbackSlot(db(), request.headers, ctx.userId);
  if (limited) return Response.json({ ok: false, error: limited }, { status: 429 });
  const record: FeedbackRecord = { ...input, ref: ctx.ref, user_email: ctx.userEmail, role: ctx.role, app_version: ctx.appVersion };

  const [saved] = await db()
    .insert(feedback)
    .values({
      kind: input.kind,
      topic: input.topic ?? null,
      rating: input.rating ?? null,
      message: input.message ?? null,
      author: input.author ?? null,
      ref: ctx.ref,
      userId: ctx.userId,
      userEmail: ctx.userEmail,
      role: ctx.role,
      pageUrl: input.page_url ?? null,
      appVersion: ctx.appVersion,
      userAgent: input.user_agent ?? null,
      viewport: input.viewport ?? null,
      lastError: input.last_error ?? null,
    })
    .returning({ id: feedback.id });

  const issueUrl = await createFeedbackIssue(issueTitle(record), issueBody(record));
  if (issueUrl) await db().update(feedback).set({ githubIssueUrl: issueUrl }).where(eq(feedback.id, saved.id));

  return Response.json({ ok: true });
}
