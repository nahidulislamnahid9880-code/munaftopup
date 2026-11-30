import React, {createContext, useContext, useEffect, useState} from 'react';
import {collection, doc, onSnapshot, orderBy, query, where} from 'firebase/firestore';
import {OperationType, db, handleFirestoreError, testConnection} from '../lib/firebase';
import {DEFAULT_PROGRAM_CONFIG} from '../lib/pricing';
import {DEFAULT_SITE_SHELL} from '../lib/seedData';
import type {
  ActiveWebsiteNotice,
  BannerItem,
  Category,
  Coupon,
  FlashSale,
  PaymentMethod,
  Product,
  SiteSettings,
  StoreProgramConfig,
} from '../types';

const BANNERS_CACHE_KEY = 'munaftopup_cached_banners';

function readCachedBanners(): BannerItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BANNERS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b): b is BannerItem =>
        Boolean(b) &&
        typeof b === 'object' &&
        typeof b.id === 'string' &&
        typeof b.imageUrl === 'string',
    );
  } catch {
    return [];
  }
}

function writeCachedBanners(banners: BannerItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (banners.length > 0) {
      window.localStorage.setItem(BANNERS_CACHE_KEY, JSON.stringify(banners));
    } else {
      window.localStorage.removeItem(BANNERS_CACHE_KEY);
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

interface StoreContextValue {
  siteSettings: SiteSettings;
  cachedBanners: BannerItem[];
  isLoadingBanners: boolean;
  activeNotice: ActiveWebsiteNotice | null;
  categories: Category[];
  products: Product[];
  paymentMethods: PaymentMethod[];
  flashSales: FlashSale[];
  coupons: Coupon[];
  programConfig: StoreProgramConfig;
  loading: boolean;
  catalogInitialized: boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({children}: {children: React.ReactNode}) {
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SHELL);
  const [cachedBanners, setCachedBanners] = useState<BannerItem[]>(() => readCachedBanners());
  const [isLoadingBanners, setIsLoadingBanners] = useState(true);
  const [activeNotice, setActiveNotice] = useState<ActiveWebsiteNotice | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [flashSales, setFlashSales] = useState<FlashSale[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [programConfig, setProgramConfig] = useState<StoreProgramConfig>(DEFAULT_PROGRAM_CONFIG);
  const [loading, setLoading] = useState(true);
  const [catalogInitialized, setCatalogInitialized] = useState(false);

  useEffect(() => {
    void testConnection();

    // Fetch server-authoritative non-secret loyalty/tier/gateway config
    fetch('/api/store/program-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data === 'object') {
          setProgramConfig((prev) => ({...prev, ...data}));
        }
      })
      .catch(() => {
        // fallback to defaults cleanly
      });

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'site'),
      (snap) => {
        if (snap.exists()) {
          const nextSettings = snap.data() as SiteSettings;
          const nextBanners = Array.isArray(nextSettings.banners) ? nextSettings.banners : [];
          setSiteSettings(nextSettings);
          setCachedBanners(nextBanners);
          writeCachedBanners(nextBanners);
          setCatalogInitialized(true);
        } else {
          setSiteSettings(DEFAULT_SITE_SHELL);
          setCachedBanners([]);
          writeCachedBanners([]);
          setCatalogInitialized(false);
        }
        setIsLoadingBanners(false);
        setLoading(false);
      },
      (err) => {
        setIsLoadingBanners(false);
        setLoading(false);
        handleFirestoreError(err, OperationType.GET, 'settings/site');
      },
    );

    const unsubActiveNotice = onSnapshot(
      doc(db, 'settings', 'activeNotice'),
      (snap) => {
        if (snap.exists()) {
          setActiveNotice(snap.data() as ActiveWebsiteNotice);
        } else {
          setActiveNotice(null);
        }
      },
      (err) => {
        console.warn('[activeNotice] subscription warning:', err.message);
      },
    );

    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), orderBy('displayOrder', 'asc')),
      (snap) => {
        setCategories(snap.docs.map((d) => d.data() as Category));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'categories');
      },
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), orderBy('displayOrder', 'asc')),
      (snap) => {
        setProducts(snap.docs.map((d) => d.data() as Product));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'products');
      },
    );

    const unsubPayments = onSnapshot(
      query(collection(db, 'paymentMethods'), orderBy('displayOrder', 'asc')),
      (snap) => {
        setPaymentMethods(snap.docs.map((d) => d.data() as PaymentMethod));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'paymentMethods');
      },
    );

    const unsubFlashSales = onSnapshot(
      query(collection(db, 'flashSales'), where('active', '==', true)),
      (snap) => {
        setFlashSales(snap.docs.map((d) => d.data() as FlashSale));
      },
      (err) => {
        console.warn('[flashSales] subscription warning:', err.message);
      },
    );

    // Must filter active == true to match Firestore rules for storefront users
    const unsubCoupons = onSnapshot(
      query(collection(db, 'coupons'), where('active', '==', true)),
      (snap) => {
        setCoupons(snap.docs.map((d) => d.data() as Coupon));
      },
      (err) => {
        console.warn('[coupons] subscription warning:', err.message);
      },
    );

    return () => {
      unsubSettings();
      unsubActiveNotice();
      unsubCategories();
      unsubProducts();
      unsubPayments();
      unsubFlashSales();
      unsubCoupons();
    };
  }, []);

  // Dynamically sync page title and favicon from Admin settings
  useEffect(() => {
    if (siteSettings.brandName) {
      document.title = `${siteSettings.brandName} — ${siteSettings.brandTagline || 'Instant Game Top-Up'}`;
    }
    if (siteSettings.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = siteSettings.faviconUrl;
    }
  }, [siteSettings.brandName, siteSettings.brandTagline, siteSettings.faviconUrl]);

  return (
    <StoreContext.Provider
      value={{
        siteSettings,
        cachedBanners,
        isLoadingBanners,
        activeNotice,
        categories,
        products,
        paymentMethods,
        flashSales,
        coupons,
        programConfig,
        loading,
        catalogInitialized,
      }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
