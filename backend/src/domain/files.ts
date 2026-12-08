import path from 'node:path';
import { badRequest } from './errors';

type FileType = { mimes: string[]; magic?: number[][] };
const ZIP = [[0x50, 0x4b, 0x03, 0x04]];

export const ALLOWED_FILES: Record<string, FileType> = {
  '.pdf': { mimes: ['application/pdf'], magic: [[0x25, 0x50, 0x44, 0x46, 0x2d]] },
  '.docx': { mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'], magic: ZIP },
  '.xlsx': { mimes: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], magic: ZIP },
  '.png': { mimes: ['image/png'], magic: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]] },
  '.jpg': { mimes: ['image/jpeg'], magic: [[0xff, 0xd8, 0xff]] },
  '.jpeg': { mimes: ['image/jpeg'], magic: [[0xff, 0xd8, 0xff]] },
  '.txt': { mimes: ['text/plain'] },
};

export function sanitizeFilename(name: string): string {
  const base = name.replace(/\\/g, '/').split('/').pop() ?? '';
  const clean = base.replace(/[\x00-\x1f\x7f"<>:|?*]/g, '').replace(/^\.+/, '').trim();
  const ext = path.extname(clean);
  return (clean.slice(0, clean.length - ext.length).slice(0, 120) + ext) || 'document';
}

/** Checks extension, declared MIME type, size and file signature. Returns the safe name and extension. */
export function validateUpload(file: { originalname: string; mimetype: string; buffer: Buffer }, maxBytes: number) {
  const name = sanitizeFilename(file.originalname);
  const ext = path.extname(name).toLowerCase();
  const type = ALLOWED_FILES[ext];
  if (!type) throw badRequest(`File type not allowed. Accepted: ${Object.keys(ALLOWED_FILES).join(', ')}`);
  if (!type.mimes.includes(file.mimetype)) throw badRequest('File content type does not match its extension');
  if (file.buffer.length === 0) throw badRequest('File is empty');
  if (file.buffer.length > maxBytes) throw badRequest('File is too large');
  if (type.magic) {
    if (!type.magic.some((sig) => sig.every((byte, i) => file.buffer[i] === byte))) throw badRequest('File contents do not match its extension');
  } else if (file.buffer.includes(0)) {
    throw badRequest('Text files must not contain binary data');
  }
  return { name, ext, mimeType: type.mimes[0] };
}
