import express from 'express';
import fs from 'fs';
import compression from 'compression';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { IpFilter } from 'express-ipfilter';
// import spdy from 'spdy';
import https from 'https';
import { app as appEn } from './server/en/server.mjs';
import { app as appRu } from './server/ru/server.mjs';
import { app as appUk } from './server/uk/server.mjs';

const HOME_REDIRECTS = {
  '/': '/en/',
  '/en': '/en/',
  '/ru': '/ru/',
  '/uk': '/uk/',
};

// Compares the exact path: an Express route '/en' would also match '/en/' and cause a redirect loop
function getRedirectTarget(path) {
  if (Object.hasOwn(HOME_REDIRECTS, path)) return HOME_REDIRECTS[path];
  // articles without a language prefix duplicate the English ones
  if (path.startsWith('/blog/')) return `/en${path}`;
  return null;
}

function redirectToLang(req, res, next) {
  const target = getRedirectTarget(req.path);
  if (!target || !['GET', 'HEAD'].includes(req.method)) return next();

  // www is dropped here too, to avoid a chain of two redirects
  const origin = req.hostname?.startsWith('www.') ? `https://${req.hostname.slice(4)}` : '';
  const queryIndex = req.originalUrl.indexOf('?');
  const query = queryIndex === -1 ? '' : req.originalUrl.slice(queryIndex);
  res.redirect(301, `${origin}${target}${query}`);
}

function run() {
  const port = process.env.PORT || 4000;
  const app = express();
  app.disable('x-powered-by');
  // nginx terminates TLS and HTTP/2, see deploy/nginx/README.md
  const behindProxy = process.env['BEHIND_PROXY'] === '1';
  // req.ip and req.protocol come from X-Forwarded-*, but only if nginx on this host sent them
  if (behindProxy) app.set('trust proxy', 'loopback');

  const limiter = rateLimit({
    windowMs: +(process.env['RATE_LIMIT_WINDOW'] || 10) * 60 * 1000,
    limit: +(process.env['RATE_LIMIT'] || 10000),
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  });
  const ips = process.env['IP_BLACK_LIST']?.split(',').map((ip) => ip.trim()).filter(Boolean) ?? [];

  if (process.env.NODE_ENV === 'production') {
    app.use(
      helmet({
        contentSecurityPolicy: {
          directives: {
            'script-src': ["'self'", "'unsafe-inline'", 'https://static.cloudflareinsights.com'],
            // Angular SSR loads styles via inline onload handlers
            'script-src-attr': ["'unsafe-inline'"],
            'connect-src': [
              "'self'",
              'https://*.firebasedatabase.app',
              'wss://*.firebasedatabase.app',
              'https://identitytoolkit.googleapis.com',
              'https://securetoken.googleapis.com',
              // Cloudflare Web Analytics beacon endpoint
              'https://cloudflareinsights.com',
            ],
            'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
            'img-src': ["'self'", 'data:', 'blob:', 'https:'],
            // embeds (YouTube, Google Maps) inside article content
            'frame-src': ["'self'", 'https://www.youtube.com', 'https://www.youtube-nocookie.com', 'https://www.google.com'],
          },
        },
      })
    );
    app.use(
      IpFilter(ips, {
        log: false,
        // Node reports IPv4 clients as ::ffff:x.x.x.x, which never matches plain IPv4 entries
        detectIp: (req) => req.ip?.replace(/^::ffff:/, '') ?? '',
      })
    );
    app.use(limiter);
  }

  if (process.env.NODE_ENV === 'production' && !behindProxy) {
    const privateKey = fs.readFileSync('/root/blog/server/security/private.key', 'utf8');
    const certificate = fs.readFileSync('/root/blog/server/security/certificate.crt', 'utf8');
    const ca = fs.readFileSync('/root/blog/server/security/ca_bundle.crt', 'utf8');

    const credentials = {
      key: privateKey,
      cert: certificate,
      ca: ca
    };

    //spdy HTTP2
    // const httpsServer = spdy.createServer(credentials, server);

    const httpsServer = https.createServer(credentials, app);

    httpsServer.listen(port, () => {
      console.log(`Node HTTPS server listening on port ${port}`);
    });
  
  } else {
    const host = behindProxy ? '127.0.0.1' : undefined;
    app.listen(port, host, () => {
      console.log(`Node Express server listening on http://localhost:${port}`);
    });
  }

  // Brotli or gzip for text; images are skipped by content type
  app.use(compression());
  app.use(redirectToLang);
  app.use('/uk', appUk());
  app.use('/ru', appRu());
  app.use('/en', appEn());
  app.use('/', appEn());
}

run();