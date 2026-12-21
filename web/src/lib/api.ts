const API_PREFIX = process.env.NEXT_PUBLIC_API_URL || '/api';
const ASSET_PREFIX = process.env.NEXT_PUBLIC_ASSET_URL || '';

export const PLACEHOLDER_JEWEL = '/images/jewellery/gold-collection.jpg';

export const JEWELLERY_METALS = [
  'Gold',
  'Diamond',
  'Platinum',
  'Rose Gold',
  'White Gold',
  'Silver',
  'Mixed'
] as const;

export const JEWELLERY_PURITIES = [
  '24K',
  '22K',
  '18K',
  '14K',
  '950 Platinum',
  '925 Sterling',
  'N/A'
] as const;

export const CERTIFICATE_AUTHORITIES = [
  'BIS Hallmarked',
  'GIA',
  'IGI',
  'SGL',
  'HRD',
  'None'
] as const;

export function formatINR(amount: number | undefined | null): string {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function getAssetUrl(imgPath?: string | null): string {
  if (!imgPath) return PLACEHOLDER_JEWEL;
  if (imgPath.startsWith('http://') || imgPath.startsWith('https://') || imgPath.startsWith('data:')) {
    return imgPath;
  }
  if (imgPath.startsWith('/images/')) return imgPath;
  const normalized = imgPath.startsWith('/') ? imgPath : `/${imgPath}`;
  return `${ASSET_PREFIX}${normalized}`;
}

export interface ApiError extends Error {
  status?: number;
  data?: unknown;
}

export async function apiFetch<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = path.startsWith('http')
    ? path
    : `${API_PREFIX}${path.startsWith('/') ? path : `/${path}`}`;

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined)
  };

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include'
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || data?.error || `Request failed (${res.status})`) as ApiError;
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export async function serverFetch<T = Record<string, unknown>>(path: string): Promise<T | null> {
  const backendBase = process.env.BACKEND_URL || 'http://127.0.0.1:4000';
  try {
    const res = await fetch(`${backendBase}/api${path.startsWith('/') ? path : `/${path}`}`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(4000),
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
