/** @type {import('next').NextConfig} */
const week = 'public, max-age=604800, stale-while-revalidate=86400';
module.exports = {
  experimental: {
    // The encrypted pitch decks and investor videos are read at request time by their routes.
    outputFileTracingIncludes: { '/decks/[deck]': ['./decks/*.enc'], '/videos/file/[name]': ['./private-videos/*.enc'] },
  },
  // Photos, films and fonts change rarely, so browsers keep them for a week.
  // No "X-Powered-By: Next.js" header: it tells scanners what the site runs on and helps no visitor.
  poweredByHeader: false,
  async headers() {
    // Baseline security headers on every response, as banks, regulators and their security reviewers expect to see.
    // Pages may be framed only by T57 itself (the decks player), and the site asks for no camera, microphone or location.
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
    ];
    return [
      { source: '/:path*', headers: security },
      ...['/img/:path*', '/video/:path*', '/fonts/:path*'].map(source => ({ source, headers: [{ key: 'Cache-Control', value: week }] })),
    ];
  },
  // Addresses people guess, sent to the page that answers them.
  async redirects() {
    return [
      { source: '/who-we-serve/banks', destination: '/who-we-serve/financiers', permanent: false },
      { source: '/:lang(ar|ms|tr|hi)/who-we-serve/banks', destination: '/:lang/who-we-serve/financiers', permanent: false },
    ];
  },
};
