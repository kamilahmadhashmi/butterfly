import { get, put, del } from "@vercel/blob";
import { verifiedOwner } from "../../../lib/owner";
async function archive(req: Request) {
  if (
    process.env.NEXT_PUBLIC_ARCHIVE !== "yes" ||
    !process.env.BLOB_READ_WRITE_TOKEN
  )
    return new Response(null, { status: 404 });
  const uid = await verifiedOwner(req);
  if (!uid) return new Response(null, { status: 403 });
  const path = "owners/" + encodeURIComponent(uid) + "/source.bin";
  try {
    if (req.method === "GET") {
      const blob = await get(path, { access: "private", useCache: false });
      if (!blob || !blob.stream) return new Response(null, { status: 404 });
      return new Response(blob.stream, {
        headers: {
          "Cache-Control": "private,no-store",
          "Content-Type": "application/octet-stream",
          "Content-Disposition": 'attachment; filename="source.bin"',
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (req.method === "DELETE") await del(path);
    else {
      const size = Number(req.headers.get("content-length"));
      if (!Number.isSafeInteger(size) || size <= 0 || size > 3145728)
        return new Response(null, { status: 413 });
      const data = await req.arrayBuffer();
      if (data.byteLength !== size) return new Response(null, { status: 400 });
      await put(path, data, {
        access: "private",
        contentType: "application/octet-stream",
        allowOverwrite: true,
        addRandomSuffix: false,
      });
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
export { archive as GET, archive as PUT, archive as DELETE };
