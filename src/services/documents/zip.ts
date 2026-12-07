import "server-only";
import type { Readable } from "node:stream";
import type JSZip from "jszip";

/**
 * Size-capped reads from an uploaded zip (DOCX). A 5 MB upload can expand to gigabytes ("zip bomb"),
 * so entries are streamed and the read is abandoned as soon as it passes `maxBytes`.
 */

export class ZipEntryTooLarge extends Error {
  constructor(public path: string) {
    super(`Zip entry too large: ${path}`);
  }
}

export function readZipText(file: JSZip.JSZipObject, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let done = false;
    const stream = file.nodeStream("nodebuffer") as Readable;
    stream.on("data", (chunk: Buffer) => {
      if (done) return;
      size += chunk.length;
      if (size > maxBytes) {
        done = true;
        stream.destroy();
        reject(new ZipEntryTooLarge(file.name));
        return;
      }
      chunks.push(chunk);
    });
    stream.on("error", (e) => {
      if (!done) {
        done = true;
        reject(e);
      }
    });
    stream.on("end", () => {
      if (!done) {
        done = true;
        resolve(Buffer.concat(chunks).toString("utf8"));
      }
    });
  });
}
