import { handleApi } from '@/server/api';

// The API is a framework-agnostic module (src/server/api). Next.js only forwards the request to it.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const handler = (request: Request) => handleApi(request);
export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
