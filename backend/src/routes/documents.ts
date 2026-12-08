import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import type { Env } from '../config/env';
import { assertWritable } from '../domain/caseRules';
import { CaseStatus, DOCUMENT_FOLDERS } from '../domain/constants';
import { badRequest, forbidden, notFound } from '../domain/errors';
import { validateUpload } from '../domain/files';
import { canModifyOwned } from '../domain/permissions';
import { allOf, enumParam, idParam, paginated, parsePagination, searchFilter } from '../domain/query';
import { validate } from '../domain/validation';
import { actorOf } from '../middleware/auth';
import { checkId, wrap } from '../middleware/http';
import { CaseDocument } from '../models';
import { loadCase, logActivity, visibleCaseIds } from '../services/cases';

export function documentRoutes(env: Env) {
  const router = Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.maxUploadBytes, files: 1, fields: 5 } });

  router.get('/', wrap(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query);
    const folder = enumParam(req.query, 'folder', DOCUMENT_FOLDERS);
    const caseId = idParam(req.query, 'case');
    const filter = allOf(
      { case: { $in: await visibleCaseIds(actorOf(req)) } },
      caseId ? { case: caseId } : null, folder ? { folder } : null,
      searchFilter(req.query.search, ['originalName', 'description']),
    );
    const [items, total] = await Promise.all([
      CaseDocument.find(filter).populate('case', 'caseNumber title').populate('uploadedBy', 'name').sort('-createdAt').skip(skip).limit(limit).lean(),
      CaseDocument.countDocuments(filter),
    ]);
    res.json(paginated(items, total, page, limit));
  }));

  router.post('/', upload.single('file'), wrap(async (req, res) => {
    const actor = actorOf(req);
    const data = validate({
      case: { type: 'id', required: true },
      folder: { type: 'enum', values: DOCUMENT_FOLDERS, required: true },
      description: { type: 'string', max: 500 },
    }, req.body);
    const found = await loadCase(actor, data.case);
    assertWritable(found.status as CaseStatus);
    if (!req.file) throw badRequest('Validation failed', { file: 'is required' });
    const file = validateUpload(req.file, env.maxUploadBytes);
    const storedName = `${randomUUID()}${file.ext}`;
    const target = path.join(env.uploadDir, storedName);
    await fs.mkdir(env.uploadDir, { recursive: true });
    await fs.writeFile(target, req.file.buffer, { flag: 'wx' });
    try {
      const doc = await CaseDocument.create({ ...data, originalName: file.name, storedName, mimeType: file.mimeType, size: req.file.size, uploadedBy: actor.id });
      await logActivity(found._id, actor, 'document.uploaded', `Uploaded ${file.name}`);
      const { storedName: _hidden, ...safe } = doc.toObject();
      res.status(201).json(safe);
    } catch (err) {
      await fs.rm(target, { force: true });
      throw err;
    }
  }));

  async function loadDocument(req: any) {
    const actor = actorOf(req);
    const doc = await CaseDocument.findById(checkId(req.params.id)).select('+storedName');
    if (!doc) throw notFound('Document');
    return { actor, doc, found: await loadCase(actor, doc.case) };
  }

  router.get('/:id/download', wrap(async (req, res) => {
    const { doc } = await loadDocument(req);
    const full = path.join(env.uploadDir, path.basename(doc.storedName));
    await fs.access(full).catch(() => { throw notFound('Stored file'); });
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.download(full, doc.originalName);
  }));

  router.delete('/:id', wrap(async (req, res) => {
    const { actor, doc, found } = await loadDocument(req);
    assertWritable(found.status as CaseStatus);
    if (!canModifyOwned(actor, doc.uploadedBy, found)) throw forbidden();
    await doc.deleteOne();
    await fs.rm(path.join(env.uploadDir, path.basename(doc.storedName)), { force: true });
    await logActivity(found._id, actor, 'document.deleted', `Deleted ${doc.originalName}`);
    res.status(204).end();
  }));

  return router;
}
