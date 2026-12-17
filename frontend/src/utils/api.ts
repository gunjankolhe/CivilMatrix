const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://backend-brown-seven-73.vercel.app/api' : '/api');

export async function postApi<TReq, TRes>(path: string, body: TReq): Promise<TRes> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `API Error ${res.status}`);
  }
  return res.json() as Promise<TRes>;
}

export async function checkBackendHealth(): Promise<{ online: boolean; engine?: string }> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, engine: data.engine };
  } catch {
    return { online: false };
  }
}

