import { useEffect, useState } from 'react';

async function probeJadeWs({ timeoutMs = 2500 } = {}) {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  const host = window.location.hostname || 'localhost';
  const port = 8765; // ML_HELPER_PORT default
  const url = `${proto}://${host}:${port}`;

  return await new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      resolve(Boolean(ok));
    };

    let ws;
    try {
      ws = new WebSocket(url);
    } catch {
      finish(false);
      return;
    }

    const t = setTimeout(() => {
      try {
        ws.close();
      } catch {
        // ignore
      }
      finish(false);
    }, timeoutMs);

    ws.onopen = () => {
      try {
        ws.send(JSON.stringify({ type: 'PING', timestamp: Date.now() }));
      } catch {
        clearTimeout(t);
        try {
          ws.close();
        } catch {
          // ignore
        }
        finish(false);
      }
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data || ''));
        if (msg?.type === 'PONG') {
          clearTimeout(t);
          try {
            ws.close();
          } catch {
            // ignore
          }
          finish(true);
        }
      } catch {
        // ignore
      }
    };

    ws.onerror = () => {
      clearTimeout(t);
      finish(false);
    };
    ws.onclose = () => {
      clearTimeout(t);
      finish(false);
    };
  });
}

export function useJadeStatus({ pollMs = 5000 } = {}) {
  const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiSupported, setApiSupported] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function fetchStatus() {
      try {
        // Prefer API (when backend has the endpoint), fallback to direct WS probe.
        if (apiSupported) {
          const res = await fetch('/api/ml/jade/status');
          const data = await res.json().catch(() => null);
          if (!mounted) return;
          if (res.ok && typeof data?.online === 'boolean') {
            setOnline(Boolean(data.online));
            return;
          }
          // If backend doesn't have the endpoint (404 or catch-all), stop trying API.
          if (res.status === 404 || data?.error === 'API endpoint not found') {
            setApiSupported(false);
          }
        }

        const ok = await probeJadeWs({ timeoutMs: 2500 });
        if (!mounted) return;
        setOnline(ok);
      } catch {
        if (!mounted) return;
        const ok = await probeJadeWs({ timeoutMs: 2500 });
        if (!mounted) return;
        setOnline(ok);
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    }

    fetchStatus();
    const t = setInterval(fetchStatus, pollMs);
    return () => {
      mounted = false;
      clearInterval(t);
    };
  }, [pollMs]);

  return { online, loading };
}
























