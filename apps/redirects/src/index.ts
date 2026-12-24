export const CANONICAL_HOST = 'whatssettled.com';

/** One permanent redirect, keeping the path and query. */
export default {
  fetch(request: Request): Response {
    const { pathname, search } = new URL(request.url);
    return new Response(null, {
      status: 301,
      headers: {
        // Joined as text: a path such as `//evil.example` must not become a host.
        Location: `https://${CANONICAL_HOST}${pathname}${search}`,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  },
};
