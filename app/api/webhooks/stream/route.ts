import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { redis, isRedisEnabled } from '@/lib/redis';
import Invoice from '@/lib/models/Invoice';

/**
 * GET /api/webhooks/stream?orderCode=xxx
 * Authenticated Server-Sent Events endpoint for real-time payment status updates.
 */
export async function GET(request: NextRequest) {
  const userId = request.headers.get('x-user-id');
  const userRole = request.headers.get('x-user-role');

  if (!userId) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { searchParams } = new URL(request.url);
  const orderCode = searchParams.get('orderCode');

  if (!orderCode) {
    return new Response(JSON.stringify({ error: 'orderCode is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const orderCodeNum = Number(orderCode);
  if (!Number.isSafeInteger(orderCodeNum) || orderCodeNum <= 0) {
    return new Response(JSON.stringify({ error: 'Invalid orderCode' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await connectDB();

  const initialInvoice = await Invoice.findOne({ orderCode: orderCodeNum }).lean<{
    userId?: string;
    status?: string;
  }>();
  if (!initialInvoice) {
    return new Response(JSON.stringify({ error: 'Invoice not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (initialInvoice.userId !== userId && userRole !== 'admin') {
    return new Response(JSON.stringify({ error: 'Forbidden' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const cleanup = () => {
    closed = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const customReadable = new ReadableStream({
    async start(controller) {
      const checkStatus = async (): Promise<'done' | 'failed' | 'expired' | 'pending'> => {
        if (isRedisEnabled && redis) {
          try {
            const cachedStatus = await redis.get<string>(`payment-status:${orderCodeNum}`);
            if (cachedStatus === 'done') return 'done';
            if (cachedStatus === 'failed') return 'failed';
            if (cachedStatus === 'expired') return 'expired';
          } catch (redisError) {
            console.error('[Stream Webhook] Redis get status error:', redisError);
          }
        }

        try {
          const inv = await Invoice.findOne({ orderCode: orderCodeNum })
            .select('status expiresAt')
            .lean<{ status?: string; expiresAt?: Date }>();
          if (!inv) return 'failed';
          if (inv.status === 'completed') {
            if (isRedisEnabled && redis) {
              await redis.set(`payment-status:${orderCodeNum}`, 'done', { ex: 3600 });
            }
            return 'done';
          }
          if (inv.status === 'failed') return 'failed';
          if (inv.status === 'expired' || (inv.expiresAt && new Date(inv.expiresAt) < new Date())) {
            return 'expired';
          }
        } catch (dbError) {
          console.error('[Stream Webhook] DB find invoice error:', dbError);
        }

        return 'pending';
      };

      const initialCheck =
        initialInvoice.status === 'completed' ? 'done' : await checkStatus();

      if (initialCheck === 'done' || initialCheck === 'failed' || initialCheck === 'expired') {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ status: initialCheck })}\n\n`)
          );
          controller.close();
        } catch {}
        cleanup();
        return;
      }

      try {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ status: 'pending' })}\n\n`));
      } catch {
        cleanup();
        return;
      }

      let ticks = 0;
      const maxTicks = 60; // 60 * 2s = 120s

      const pollTick = async () => {
        if (closed) return;
        ticks++;

        if (ticks > maxTicks) {
          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ status: 'timeout' })}\n\n`)
            );
            controller.close();
          } catch {}
          cleanup();
          return;
        }

        const currentState = await checkStatus();
        if (closed) return;

        if (currentState === 'done' || currentState === 'failed' || currentState === 'expired') {
          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ status: currentState })}\n\n`)
            );
            controller.close();
          } catch {}
          cleanup();
          return;
        }

        try {
          controller.enqueue(encoder.encode(': keep-alive\n\n'));
          timer = setTimeout(pollTick, 2000);
        } catch {
          cleanup();
        }
      };

      timer = setTimeout(pollTick, 2000);

      request.signal?.addEventListener('abort', () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(customReadable, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Content-Encoding': 'none',
    },
  });
}
