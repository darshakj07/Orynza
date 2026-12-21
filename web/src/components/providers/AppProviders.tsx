'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { apiFetch } from '@/lib/api';
import type { AuthUser, Product } from '@/types';

type ToastKind = 'success' | 'error' | 'info';
export type ThemeMode = 'light' | 'dark';

export interface GuestCartItem {
  productId: string;
  quantity: number;
  product: Pick<
    Product,
    '_id' | 'name' | 'slug' | 'price' | 'images' | 'metalType' | 'purity' | 'stock' | 'seller'
  >;
}

const GUEST_CART_KEY = 'orynzaGuestCart';

interface RegisterBuyerInput {
  name: string;
  email: string;
  phone: string;
  password: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  cartCount: number;
  guestCart: GuestCartItem[];
  unreadNotifications: number;
  theme: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
  setCartCount: React.Dispatch<React.SetStateAction<number>>;
  refreshUser: () => Promise<void>;
  refreshCartCount: () => Promise<void>;
  addToCart: (product: GuestCartItem['product'], quantity?: number) => Promise<boolean>;
  updateGuestCartQty: (productId: string, quantity: number) => void;
  removeGuestCartItem: (productId: string) => void;
  clearGuestCart: () => void;
  invalidateCart: () => void;
  invalidateOrders: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  login: (email: string, password: string) => Promise<{ success: boolean; user?: AuthUser; message?: string }>;
  registerBuyer: (input: RegisterBuyerInput) => Promise<{ success: boolean; user?: AuthUser; message?: string }>;
  logout: () => Promise<void>;
  notify: (text: string, kind?: ToastKind) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AppProviders');
  return ctx;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

function readGuestCart(): GuestCartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(i => i && i.productId && i.product) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: GuestCartItem[]) {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) localStorage.removeItem(GUEST_CART_KEY);
    else localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

function sumGuestCart(items: GuestCartItem[]): number {
  return items.reduce((acc, item) => acc + (item.quantity || 0), 0);
}

/**
 * Ultra-fast, non-blocking gold top progress bar for route transitions.
 * Never patches history.pushState (avoiding React 19 useInsertionEffect errors and stuck overlays).
 * Delays showing by 80ms so instant/prefetched route switches feel 0ms immediate.
 */
function RouteTransitionBarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);
  const [progress, setProgress] = useState(0);

  const routeKey = `${pathname}?${searchParams?.toString() || ''}`;
  const timersRef = React.useRef<{
    delay: ReturnType<typeof setTimeout> | null;
    trickle: ReturnType<typeof setInterval> | null;
    safety: ReturnType<typeof setTimeout> | null;
  }>({ delay: null, trickle: null, safety: null });

  const clearTimers = useCallback(() => {
    if (timersRef.current.delay) {
      clearTimeout(timersRef.current.delay);
      timersRef.current.delay = null;
    }
    if (timersRef.current.trickle) {
      clearInterval(timersRef.current.trickle);
      timersRef.current.trickle = null;
    }
    if (timersRef.current.safety) {
      clearTimeout(timersRef.current.safety);
      timersRef.current.safety = null;
    }
  }, []);

  // Immediately finish bar when route changes
  useEffect(() => {
    clearTimers();
    if (!navigating) return;
    setProgress(100);
    const done = setTimeout(() => {
      setNavigating(false);
      setProgress(0);
    }, 120);
    return () => clearTimeout(done);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey, clearTimers]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      const target = (e.target as HTMLElement | null)?.closest('a');
      if (!target) return;
      const href = target.getAttribute('href');
      if (
        !href ||
        href.startsWith('#') ||
        href.startsWith('http://') ||
        href.startsWith('https://') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:') ||
        target.getAttribute('target') === '_blank' ||
        target.hasAttribute('download')
      ) {
        return;
      }

      const currentUrl = window.location.pathname + window.location.search;
      if (href === currentUrl) return;

      clearTimers();
      timersRef.current.delay = setTimeout(() => {
        setNavigating(true);
        setProgress(35);
        timersRef.current.trickle = setInterval(() => {
          setProgress(p => (p < 92 ? p + Math.max(4, (94 - p) * 0.25) : p));
        }, 100);
        timersRef.current.safety = setTimeout(() => {
          clearTimers();
          setNavigating(false);
          setProgress(0);
        }, 3000);
      }, 80);
    };

    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      clearTimers();
    };
  }, [clearTimers]);

  return (
    <AnimatePresence>
      {navigating && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
          className="fixed top-0 left-0 right-0 z-[130] h-[2.5px] pointer-events-none"
        >
          <div
            className="h-full oz-progress-bar transition-all duration-150 ease-out shadow-[0_0_10px_rgba(198,161,91,0.85)]"
            style={{ width: `${progress}%` }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [guestCart, setGuestCart] = useState<GuestCartItem[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>('light');

  // Hydrate saved theme & guest cart
  useEffect(() => {
    try {
      const saved = localStorage.getItem('orynzaTheme');
      const resolved: ThemeMode = saved === 'dark' ? 'dark' : 'light';
      setTheme(resolved);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
    } catch {
      document.documentElement.classList.remove('dark');
    }

    const storedGuest = readGuestCart();
    setGuestCart(storedGuest);
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setTheme(mode);
    try {
      localStorage.setItem('orynzaTheme', mode);
    } catch {
      // ignore
    }
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(prev => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('orynzaTheme', next);
      } catch {
        // ignore
      }
      document.documentElement.classList.toggle('dark', next === 'dark');
      return next;
    });
  }, []);

  const notify = useCallback((_text: string, _kind: ToastKind = 'info') => {
    // Floating toast popups intentionally disabled across the entire app
  }, []);

  const invalidateCart = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['cart'] });
  }, []);

  const invalidateOrders = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['buyer-orders'] });
  }, []);

  const syncGuestCartToServer = useCallback(async () => {
    const stored = readGuestCart();
    if (stored.length === 0) return null;
    try {
      const res = await apiFetch<{ success: boolean; cartCount: number; mergedCount: number }>('/cart/sync', {
        method: 'POST',
        body: JSON.stringify({
          items: stored.map(i => ({ productId: i.productId, quantity: i.quantity }))
        })
      });
      if (res.success) {
        writeGuestCart([]);
        setGuestCart([]);
        setCartCount(res.cartCount || 0);
        queryClient.invalidateQueries({ queryKey: ['cart'] });
        return res;
      }
    } catch {
      // Keep guest cart if sync fails transiently
    }
    return null;
  }, []);

  const refreshCartCount = useCallback(async () => {
    if (!user) {
      const stored = readGuestCart();
      setGuestCart(stored);
      setCartCount(sumGuestCart(stored));
      return;
    }
    try {
      const res = await apiFetch<{ success: boolean; count: number }>('/cart/count');
      if (res.success) setCartCount(res.count || 0);
    } catch {
      setCartCount(0);
    }
  }, [user]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{
        success: boolean;
        user: AuthUser;
        cartCount: number;
        unreadNotifications?: number;
      }>('/auth/me');
      if (res.success) {
        setUser(res.user);
        setCartCount(res.cartCount || 0);
        setUnreadNotifications(res.unreadNotifications || 0);
      } else {
        setUser(null);
        const stored = readGuestCart();
        setGuestCart(stored);
        setCartCount(sumGuestCart(stored));
      }
    } catch {
      setUser(null);
      const stored = readGuestCart();
      setGuestCart(stored);
      setCartCount(sumGuestCart(stored));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const addToCart = useCallback(
    async (product: GuestCartItem['product'], quantity = 1): Promise<boolean> => {
      const qty = Math.max(1, quantity);
      if (product.stock <= 0) {
        notify('This piece is currently out of vault stock.', 'error');
        return false;
      }

      if (!user) {
        const current = readGuestCart();
        const existingIdx = current.findIndex(i => i.productId === product._id);
        let next: GuestCartItem[];
        if (existingIdx > -1) {
          const newQty = current[existingIdx].quantity + qty;
          if (newQty > product.stock) {
            notify(`Only ${product.stock} available in vault stock.`, 'error');
            return false;
          }
          next = current.map((item, idx) => (idx === existingIdx ? { ...item, quantity: newQty, product } : item));
        } else {
          if (qty > product.stock) {
            notify(`Only ${product.stock} available in vault stock.`, 'error');
            return false;
          }
          next = [...current, { productId: product._id, quantity: qty, product }];
        }
        writeGuestCart(next);
        setGuestCart(next);
        setCartCount(sumGuestCart(next));
        notify(`Added "${product.name}" to your bag`, 'success');
        return true;
      }

      try {
        const res = await apiFetch<{ success: boolean; cartCount?: number; message?: string }>('/cart/add', {
          method: 'POST',
          body: JSON.stringify({ productId: product._id, quantity: qty })
        });
        if (res.success) {
          if (typeof res.cartCount === 'number') setCartCount(res.cartCount);
          queryClient.invalidateQueries({ queryKey: ['cart'] });
          notify(`Added "${product.name}" to your bag`, 'success');
          return true;
        }
        return false;
      } catch (err: unknown) {
        notify(err instanceof Error ? err.message : 'Unable to add to bag', 'error');
        return false;
      }
    },
    [user, notify]
  );

  const updateGuestCartQty = useCallback(
    (productId: string, quantity: number) => {
      const current = readGuestCart();
      const target = current.find(i => i.productId === productId);
      if (!target) return;
      if (quantity < 1) return;
      if (quantity > target.product.stock) {
        notify(`Only ${target.product.stock} available in vault stock.`, 'error');
        return;
      }
      const next = current.map(i => (i.productId === productId ? { ...i, quantity } : i));
      writeGuestCart(next);
      setGuestCart(next);
      setCartCount(sumGuestCart(next));
    },
    [notify]
  );

  const removeGuestCartItem = useCallback(
    (productId: string) => {
      const next = readGuestCart().filter(i => i.productId !== productId);
      writeGuestCart(next);
      setGuestCart(next);
      setCartCount(sumGuestCart(next));
      notify('Piece removed from your bag', 'info');
    },
    [notify]
  );

  const clearGuestCart = useCallback(() => {
    writeGuestCart([]);
    setGuestCart([]);
    if (!user) setCartCount(0);
  }, [user]);

  const login = async (email: string, password: string) => {
    try {
      const res = await apiFetch<{ success: boolean; user: AuthUser; cartCount?: number }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      if (res.success) {
        setUser(res.user);
        setCartCount(res.cartCount || 0);
        const synced = await syncGuestCartToServer();
        queryClient.invalidateQueries({ queryKey: ['cart'] });
        if (synced && synced.mergedCount > 0) {
          notify(`Welcome back, ${res.user.name}! Your shopping bag has been synced.`, 'success');
        } else {
          notify(`Welcome back, ${res.user.name}`, 'success');
        }
        return { success: true, user: res.user };
      }
      return { success: false, message: 'Login failed' };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid credentials';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
  };

  const registerBuyer = async (input: RegisterBuyerInput) => {
    try {
      const res = await apiFetch<{ success: boolean; user: AuthUser; cartCount?: number; message: string }>(
        '/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(input)
        }
      );
      if (res.success) {
        setUser(res.user);
        setCartCount(res.cartCount || 0);
        const synced = await syncGuestCartToServer();
        queryClient.invalidateQueries({ queryKey: ['cart'] });
        if (synced && synced.mergedCount > 0) {
          notify(`Welcome to Orynza, ${res.user.name}! Your bag is ready for checkout.`, 'success');
        } else {
          notify(res.message || `Welcome to Orynza, ${res.user.name}!`, 'success');
        }
        return { success: true, user: res.user, message: res.message };
      }
      return { success: false, message: 'Registration failed' };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      notify(msg, 'error');
      return { success: false, message: msg };
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    } finally {
      setUser(null);
      const stored = readGuestCart();
      setGuestCart(stored);
      setCartCount(sumGuestCart(stored));
      setUnreadNotifications(0);
      queryClient.clear();
      notify('Signed out of Orynza', 'info');
    }
  };

  const toggleWishlist = async (productId: string) => {
    if (!user) {
      notify('Please sign in to save pieces to your wishlist.', 'info');
      return;
    }
    try {
      const res = await apiFetch<{ success: boolean; wishlist: string[]; message: string }>('/auth/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId })
      });
      if (res.success) {
        setUser(prev => (prev ? { ...prev, wishlist: res.wishlist } : prev));
        notify(res.message, 'success');
      }
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : 'Could not update wishlist', 'error');
    }
  };

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <AuthContext.Provider
          value={{
            user,
            loading,
            cartCount,
            guestCart,
            unreadNotifications,
            theme,
            toggleTheme,
            setThemeMode,
            setUser,
            setCartCount,
            refreshUser,
            refreshCartCount,
            addToCart,
            updateGuestCartQty,
            removeGuestCartItem,
            clearGuestCart,
            invalidateCart,
            invalidateOrders,
            toggleWishlist,
            login,
            registerBuyer,
            logout,
            notify
          }}
        >
          <Suspense fallback={null}>
            <RouteTransitionBarInner />
          </Suspense>

          {children}
        </AuthContext.Provider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
