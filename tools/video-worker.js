// Cloudflare static files ignore Range requests, and without them a browser cannot jump to another moment of a film.
// Runs only for /video/* (see wrangler.jsonc).
export default {
  async fetch(request, env) {
    const file = await env.ASSETS.fetch(request);
    if (file.status !== 200) return file;
    const headers = new Headers(file.headers);
    headers.set("Accept-Ranges", "bytes");
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
    if (request.method !== "GET" || !range || (!range[1] && !range[2])) return new Response(file.body, { headers });
    const data = await file.arrayBuffer(), size = data.byteLength;
    const start = range[1] ? Number(range[1]) : Math.max(size - Number(range[2]), 0);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    headers.delete("Content-Length");
    if (start > end) { headers.set("Content-Range", `bytes */${size}`); return new Response(null, { status: 416, headers }); }
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    return new Response(data.slice(start, end + 1), { status: 206, headers });
  },
};
