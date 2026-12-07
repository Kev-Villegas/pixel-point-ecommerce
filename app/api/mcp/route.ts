import { timingSafeEqual } from "crypto";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "@/app/_lib/mcp/server";

// Servidor MCP de administración de productos (Streamable HTTP, sin estado).
// Requiere el header `Authorization: Bearer <MCP_API_KEY>`.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Subir imágenes a Cloudinary puede tardar varios segundos.
export const maxDuration = 60;

function isAuthorized(req: Request): boolean {
  const expected = process.env.MCP_API_KEY;
  // Sin clave configurada (o demasiado corta) el endpoint queda cerrado.
  if (!expected || expected.length < 32) return false;
  const header = req.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  const given = Buffer.from(match[1].trim());
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

function unauthorized() {
  return Response.json(
    {
      jsonrpc: "2.0",
      error: { code: -32001, message: "No autorizado" },
      id: null,
    },
    { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
  );
}

async function handle(req: Request): Promise<Response> {
  if (!isAuthorized(req)) return unauthorized();

  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    // Con respuestas JSON el resultado ya está armado al volver handleRequest.
    await transport.close();
    await server.close();
  }
}

export async function POST(req: Request) {
  return handle(req);
}

// Sin sesiones no hay stream de notificaciones del servidor.
export async function GET(req: Request) {
  if (!isAuthorized(req)) return unauthorized();
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}

export async function DELETE(req: Request) {
  if (!isAuthorized(req)) return unauthorized();
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
