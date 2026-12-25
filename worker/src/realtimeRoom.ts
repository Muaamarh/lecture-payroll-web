/**
 * Cloudflare Durable Object لإيصال التبليغات والرسائل وتأكيدات الاستلام (✓✓) لحظياً عبر WebSockets.
 */

interface WebSocketLike {
  accept?: () => void;
  send: (data: string) => void;
  close?: (code?: number, reason?: string) => void;
  addEventListener: (event: string, listener: (ev: { data?: unknown }) => void) => void;
}

interface CloudflareResponseInit extends ResponseInit {
  webSocket?: WebSocketLike;
}

declare const WebSocketPair: {
  new (): { 0: WebSocketLike; 1: WebSocketLike };
};

export class RealtimeRoom {
  private sessions = new Set<WebSocketLike>();

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Internal broadcast endpoint triggered after /api/sync/push
    if (url.pathname.endsWith('/broadcast') && request.method === 'POST') {
      const message = await request.text();
      for (const socket of this.sessions) {
        try {
          socket.send(message);
        } catch {
          this.sessions.delete(socket);
        }
      }
      return new Response(JSON.stringify({ ok: true, clients: this.sessions.size }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept?.();
    this.sessions.add(server);

    server.addEventListener('close', () => {
      this.sessions.delete(server);
    });
    server.addEventListener('error', () => {
      this.sessions.delete(server);
    });
    server.addEventListener('message', (ev) => {
      if (typeof ev.data === 'string' && ev.data === 'ping') {
        server.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
      }
    });

    const init: CloudflareResponseInit = {
      status: 101,
      webSocket: client,
    };
    return new Response(null, init);
  }
}
