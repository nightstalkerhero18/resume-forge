import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { resumeDocumentSchema } from "@/features/resume/schema";
import { formatSettingsSchema } from "@/features/resume/format";

const MAX_BODY_BYTES = 1_000_000;

export const exportRequestSchema = z.object({
  document: resumeDocumentSchema,
  format: formatSettingsSchema,
  fileName: z.string().trim().max(100).default("resume"),
  /** Embed the (visible) resume data + formatting so the file can be reopened and edited. */
  embed: z.boolean().default(true),
});
export type ExportRequest = z.infer<typeof exportRequestSchema>;

export class HttpError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/**
 * Reads a request body, refusing more than `maxBytes` without buffering the rest: checks Content-Length
 * first, then counts bytes while streaming (the header can be missing or wrong).
 */
export async function readBodyCapped(req: Request, maxBytes: number): Promise<Uint8Array> {
  if (Number(req.headers.get("content-length")) > maxBytes) throw new HttpError("Request too large", 413);
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new HttpError("Request too large", 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function readTextCapped(req: Request, maxBytes: number): Promise<string> {
  return new TextDecoder().decode(await readBodyCapped(req, maxBytes));
}

/** Reads and validates an export request body (size-limited). */
export async function readExportRequest(req: Request): Promise<ExportRequest> {
  const text = await readTextCapped(req, MAX_BODY_BYTES);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new HttpError("Body must be JSON", 400);
  }
  const parsed = exportRequestSchema.safeParse(json);
  if (!parsed.success) {
    throw new HttpError(parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), 422);
  }
  return parsed.data;
}

export function apiError(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error("[api]", e);
  return NextResponse.json({ error: "Could not generate the file. Please try again." }, { status: 500 });
}

/** Safe ASCII filename + RFC 5987 UTF-8 variant for Content-Disposition. */
export function attachment(name: string, ext: string) {
  const base = name.trim() || "resume";
  const ascii = base.replace(/[^\w\- ]+/g, "").replace(/\s+/g, "_").slice(0, 80) || "resume";
  return `attachment; filename="${ascii}.${ext}"; filename*=UTF-8''${encodeURIComponent(base)}.${ext}`;
}
