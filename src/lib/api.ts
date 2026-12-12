let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'REQUEST_FAILED');
  }
  return data as T;
}

export function createRoomSocket(roomId: string, onMessage: (data: unknown) => void): WebSocket | null {
  if (!authToken) return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(authToken)}`);
  ws.addEventListener('open', () => {
    ws.send(JSON.stringify({ type: 'room:subscribe', roomId }));
  });
  ws.addEventListener('message', (evt) => {
    try {
      const parsed = JSON.parse(evt.data as string);
      onMessage(parsed);
    } catch {
      // Ignore invalid JSON
    }
  });
  return ws;
}

export function createClanSocket(clanId: string, onMessage: (data: unknown) => void): WebSocket | null {
  if (!authToken) return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(authToken)}`);
  ws.addEventListener('open', () => {
    ws.send(JSON.stringify({ type: 'clan:subscribe', clanId }));
  });
  ws.addEventListener('message', (evt) => {
    try {
      const parsed = JSON.parse(evt.data as string);
      onMessage(parsed);
    } catch {
      // Ignore invalid JSON
    }
  });
  return ws;
}

export function createUserSocket(onMessage: (data: unknown) => void): WebSocket | null {
  if (!authToken) return null;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const ws = new WebSocket(`${proto}//${window.location.host}/ws?token=${encodeURIComponent(authToken)}`);
  ws.addEventListener('message', (evt) => {
    try {
      const parsed = JSON.parse(evt.data as string);
      onMessage(parsed);
    } catch {
      // Ignore invalid JSON
    }
  });
  return ws;
}

