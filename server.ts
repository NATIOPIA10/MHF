import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, {type NextFunction, type Request, type Response} from 'express';
import multer from 'multer';
import type {RowDataPacket} from 'mysql2/promise';
import {createServer as createViteServer} from 'vite';
import {checkDbHealth, queryOne, resolveDbConfig} from './src/server/db';
import {ApiHttpError, apiError, findLocalUploadFile, getUploadsDir} from './src/server/helpers';
import {handleAdminOpsRoute} from './src/server/routes/adminOps';
import {handleAuthRoute} from './src/server/routes/auth';
import {handleCatalogRoute} from './src/server/routes/catalog';
import {handlePublicSiteRoute} from './src/server/routes/publicSite';
import {readSession, verifyCsrfToken} from './src/server/session';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {fileSize: 300 * 1024 * 1024},
  fileFilter: (_req, file, cb) => {
    const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new ApiHttpError(400, 'Video must be MP4, WebM, or MOV format.'));
    }
  },
}).single('video');

function extractApiRoute(req: Request): string {
  const queryRoute = req.query.route;
  if (typeof queryRoute === 'string' && queryRoute.trim()) {
    return queryRoute.trim();
  }
  const stripped = req.path.replace(/^\/api(?:\/index\.php)?/i, '');
  return stripped || '/';
}

async function handleUploadRequest(req: Request, res: Response): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).type('text/plain').send('Method not allowed');
    return;
  }
  const cleanPath = req.path.replace(/^\/+/, '');
  if (!cleanPath || cleanPath.includes('/') || cleanPath.includes('\\') || !/^[a-zA-Z0-9._-]+$/.test(cleanPath)) {
    res.status(404).type('text/plain').send('Upload not found');
    return;
  }

  const storedPath = `/uploads/${cleanPath}`;
  const diskFile = findLocalUploadFile(storedPath);
  if (diskFile) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(diskFile);
    return;
  }

  try {
    const healthy = await checkDbHealth();
    if (healthy) {
      const row = await queryOne<RowDataPacket>(
        'SELECT mime_type, data FROM media_blobs WHERE stored_name = ? OR stored_name = ? LIMIT 1',
        [storedPath, `uploads/${cleanPath}`],
      );
      if (row && row.data) {
        const buffer = Buffer.isBuffer(row.data) ? row.data : Buffer.from(row.data as Uint8Array);
        try {
          const dest = path.join(getUploadsDir(), cleanPath);
          if (!fs.existsSync(dest)) {
            fs.writeFileSync(dest, buffer);
          }
        } catch {
          // Serve directly from memory if disk write fails
        }
        res.setHeader('Content-Type', String(row.mime_type || 'application/octet-stream'));
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Content-Length', String(buffer.length));
        res.status(200).send(buffer);
        return;
      }
    }
  } catch (err) {
    console.warn('[MHF Upload Lookup Warning]', err instanceof Error ? err.message : err);
  }

  res.status(404).type('text/plain').send('Upload not found');
}

async function handleApiRequest(req: Request, res: Response, next: NextFunction) {
  const route = extractApiRoute(req);
  const segments = route.split('/').filter(Boolean);
  const method = req.method.toUpperCase();

  if (method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  // Health endpoint probed by src/admin/api/mockApi.ts on startup.
  // When DB is unreachable or unconfigured (e.g. sandbox preview), return plain text 503
  // so the frontend seamlessly operates in client demo mode.
  if (method === 'GET' && segments[0] === 'health' && !segments[1]) {
    const healthy = await checkDbHealth();
    if (healthy) {
      res.status(200).json({ok: true, database: 'connected'});
    } else {
      res.status(503).type('text/plain').send('Database unavailable (demo mode)');
    }
    return;
  }

  try {
    const healthy = await checkDbHealth();
    if (!healthy) {
      res.status(503).json({error: 'Database connection unavailable.'});
      return;
    }

    // Parse multipart video upload when uploading direct videos
    if (method === 'POST' && segments[0] === 'media' && segments[1] === 'upload-video' && !segments[2]) {
      await new Promise<void>((resolve, reject) => {
        videoUpload(req, res, (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    }

    const session = readSession(req);
    const isLogin = method === 'POST' && segments[0] === 'auth' && segments[1] === 'login';
    const isPublicInquiry = method === 'POST' && segments[0] === 'inquiries' && !segments[1] && !session.userId;

    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && !isLogin && !isPublicInquiry) {
      verifyCsrfToken(req, session);
    }

    const result =
      (await handlePublicSiteRoute(method, segments)) ??
      (await handleAuthRoute(req, res, method, segments, session)) ??
      (await handleAdminOpsRoute(req, method, segments, session)) ??
      (await handleCatalogRoute(req, method, segments, session));

    if (!result) {
      apiError(404, 'API endpoint not found.');
    }

    res.status(result.status).json(result.body);
  } catch (err) {
    if (err instanceof ApiHttpError) {
      res.status(err.status).json({error: err.message});
      return;
    }
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Video file exceeds the 300 MB upload limit.'
          : err.message || 'Video upload failed.';
      res.status(400).json({error: msg});
      return;
    }
    if (res.headersSent) {
      next(err);
      return;
    }
    console.error('[API Error]', err);
    res.status(500).json({error: 'Server error while processing your request.'});
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(cookieParser());
  app.use(express.json({limit: '64mb'}));

  // Uploaded media directory (disk + MySQL media_blobs fallback, strict 404 when missing)
  app.use(['/uploads', '/api/uploads'], (req, res) => {
    void handleUploadRequest(req, res);
  });

  // Explicitly serve SEO crawl files with canonical MIME types before Vite / SPA fallback
  app.get('/sitemap.xml', (_req, res, next) => {
    const candidates = [
      path.resolve(process.cwd(), 'dist', 'sitemap.xml'),
      path.resolve(process.cwd(), 'public', 'sitemap.xml'),
    ];
    const target = candidates.find((p) => fs.existsSync(p));
    if (!target) {
      next();
      return;
    }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.sendFile(target);
  });

  app.get('/robots.txt', (_req, res, next) => {
    const candidates = [
      path.resolve(process.cwd(), 'dist', 'robots.txt'),
      path.resolve(process.cwd(), 'public', 'robots.txt'),
    ];
    const target = candidates.find((p) => fs.existsSync(p));
    if (!target) {
      next();
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.sendFile(target);
  });

  // API endpoints (both /api/index.php?route=... and RESTful /api/...)
  app.all(['/api', '/api/*'], (req, res, next) => {
    void handleApiRequest(req, res, next);
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    const baseHtml = fs.existsSync(distIndexPath) ? fs.readFileSync(distIndexPath, 'utf8') : '';

    const escapeHtml = (value: string): string =>
      value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const renderRouteHtml = (reqPath: string): string => {
      if (!baseHtml) return '';
      const cleanPath = reqPath.replace(/\/+$/, '') || '/';
      const origin = 'https://modernhomefinishing.com';

      type RouteMeta = {
        canonical: string;
        robots: string;
        title: string;
        description: string;
      };

      let meta: RouteMeta | null = null;
      if (cleanPath === '/materials') {
        meta = {
          canonical: `${origin}/materials`,
          robots: 'index, follow',
          title: 'Building Materials & Supplier Prices — Modern Home Finishing',
          description:
            'Compare verified finishing material prices in ETB across Ethiopian suppliers — gypsum, ceramic tiles, paint, electrical, plumbing, and timber.',
        };
      } else if (cleanPath === '/properties') {
        meta = {
          canonical: `${origin}/properties`,
          robots: 'index, follow',
          title: 'Properties & Turnkey Homes — Modern Home Finishing',
          description:
            'Browse villas, apartments, condominiums, and residential plots finished across Addis Ababa and Ethiopia by Modern Home Finishing.',
        };
      } else if (/^\/properties\/[a-zA-Z0-9_-]+$/.test(cleanPath)) {
        meta = {
          canonical: `${origin}${cleanPath}`,
          robots: 'index, follow',
          title: 'Property Details — Modern Home Finishing',
          description:
            'Inspect building specifications, finishing quality, and viewing availability with Modern Home Finishing.',
        };
      } else if (cleanPath === '/partners') {
        meta = {
          canonical: `${origin}/partners`,
          robots: 'index, follow',
          title: 'Linked Companies & Partners — Modern Home Finishing',
          description:
            'Verified Ethiopian material suppliers, interior finishing partners, and hardware brands working with Modern Home Finishing.',
        };
      } else if (cleanPath === '/admin' || cleanPath.startsWith('/admin/')) {
        meta = {
          canonical: `${origin}${cleanPath.replace(/[^a-zA-Z0-9/_-]/g, '')}`,
          robots: 'noindex, nofollow',
          title: 'Admin — Modern Home Finishing',
          description: 'Modern Home Finishing Administration Portal.',
        };
      }

      if (!meta) return baseHtml;

      const safeCanonical = escapeHtml(meta.canonical);
      const safeRobots = escapeHtml(meta.robots);
      const safeTitle = escapeHtml(meta.title);
      const safeDesc = escapeHtml(meta.description);

      return baseHtml
        .replace(
          /<link rel="canonical" href="[^"]*"\s*\/?>/i,
          `<link rel="canonical" href="${safeCanonical}" />`,
        )
        .replace(
          /<meta name="robots" content="[^"]*"\s*\/?>/i,
          `<meta name="robots" content="${safeRobots}" />`,
        )
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`)
        .replace(
          /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="description" content="${safeDesc}" />`,
        )
        .replace(
          /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:url" content="${safeCanonical}" />`,
        )
        .replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:title" content="${safeTitle}" />`,
        )
        .replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:description" content="${safeDesc}" />`,
        )
        .replace(
          /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:title" content="${safeTitle}" />`,
        )
        .replace(
          /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:description" content="${safeDesc}" />`,
        );
    };

    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (baseHtml) {
        res.setHeader('Content-Type', 'text/html; charset=UTF-8');
        res.send(renderRouteHtml(req.path));
        return;
      }
      res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    const cfg = resolveDbConfig();
    console.log(`[MHF] Server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
    if (cfg) {
      void checkDbHealth().then((ok) => {
        console.log(
          ok
            ? `[MHF] Connected to MySQL database "${cfg.database}" at ${cfg.host}:${cfg.port}`
            : `[MHF] MySQL database "${cfg.database}" at ${cfg.host}:${cfg.port} is unreachable from this environment; demo fallback active.`,
        );
      });
    } else {
      console.log('[MHF] No MySQL connection env vars configured; demo fallback active.');
    }
  });
}

void startServer();
