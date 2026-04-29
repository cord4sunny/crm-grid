import { verifyToken, assertTeamAccess } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { getGmailToken, gmailGetAttachment } from '@/lib/gmail';

// GET /api/teams/:teamId/emails/:emailId/attachments/:attachmentId
//   ?filename=foo.pdf&mime=application/pdf&inline=1
// Streams the raw attachment back to the browser. `inline=1` renders in-browser
// (image previews); otherwise sends Content-Disposition: attachment to trigger download.
export async function GET(req, { params }) {
  try {
    const { teamId, emailId, attachmentId } = await params;
    const payload = verifyToken(req);
    assertTeamAccess(payload, teamId);

    const url = new URL(req.url);
    const filename = url.searchParams.get('filename') || 'attachment';
    const mime = url.searchParams.get('mime') || 'application/octet-stream';
    const inline = url.searchParams.get('inline') === '1';

    const { accessToken } = await getGmailToken(payload.sub);
    const result = await gmailGetAttachment(accessToken, emailId, attachmentId);
    if (!result) {
      return new Response(JSON.stringify({ error: 'NOT_FOUND', message: 'Attachment not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const safeName = filename.replace(/"/g, '');
    return new Response(result.data, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Length': String(result.data.length),
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
