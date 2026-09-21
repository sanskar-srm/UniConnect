import { ApiError } from "./errors";

export interface Cursor {
  createdAt: Date;
  id: string;
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(`${cursor.createdAt.toISOString()}|${cursor.id}`, "utf8").toString("base64url");
}

export function decodeCursor(value: string): Cursor {
  let decoded: string;
  try {
    decoded = Buffer.from(value, "base64url").toString("utf8");
  } catch {
    throw ApiError.badRequest("Malformed cursor");
  }

  const separatorIndex = decoded.indexOf("|");
  if (separatorIndex === -1) throw ApiError.badRequest("Malformed cursor");

  const isoDate = decoded.slice(0, separatorIndex);
  const id = decoded.slice(separatorIndex + 1);
  const createdAt = new Date(isoDate);

  if (Number.isNaN(createdAt.getTime()) || !id) {
    throw ApiError.badRequest("Malformed cursor");
  }

  return { createdAt, id };
}
