import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, isApiMode, isDemoMode, normalizeError, setOnSignOut } from '../services/api';
import { DEFAULT_OFFER_STRIP } from '../utils/constants';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const didInitRef = useRef(false);

  const [offerStrip, setOfferStrip] = useState(DEFAULT_OFFER_STRIP);
  const [templates, setTemplates] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [orders, setOrders] = useState([]);
  const [licenses, setLicenses] = useState([]);
  const [myLicenses, setMyLicenses] = useState([]);
  const [leads, setLeads] = useState([]);
  const [coupons, setCoupons] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [storageWarning, setStorageWarning] = useState(() => api.getStorageWarning?.() || null);

  const isAdmin = user?.role === 'ADMIN';

  const loadPublicData = useCallback(async (currentUser) => {
    const adminAccess = currentUser?.role === 'ADMIN';
    const [strip, tplList, bndList] = await Promise.all([
      api.offerStrip.get(),
      api.templates.list({ includeDrafts: adminAccess }),
      api.bundles.list({ includeInactive: adminAccess }),
    ]);
    setOfferStrip(strip || DEFAULT_OFFER_STRIP);
    setTemplates(Array.isArray(tplList) ? tplList : []);
    setBundles(Array.isArray(bndList) ? bndList : []);
  }, []);

  const loadPrivateData = useCallback(async (currentUser) => {
    if (!currentUser) {
      setMyLicenses([]);
      setOrders([]);
      setLicenses([]);
      setLeads([]);
      setCoupons([]);
      return;
    }

    const mine = await api.licenses.listMine();
    setMyLicenses(Array.isArray(mine) ? mine : []);

    if (currentUser.role === 'ADMIN') {
      const [ordList, allLic, leadList, couponList] = await Promise.all([
        api.orders.list(),
        api.licenses.listAll(),
        api.leads.list(),
        api.coupons.list(),
      ]);
      setOrders(Array.isArray(ordList) ? ordList : []);
      setLicenses(Array.isArray(allLic) ? allLic : []);
      setLeads(Array.isArray(leadList) ? leadList : []);
      setCoupons(Array.isArray(couponList) ? couponList : []);
    } else {
      setOrders([]);
      setLicenses([]);
      setLeads([]);
      setCoupons([]);
    }
  }, []);

  const refreshAll = useCallback(
    async (explicitUser) => {
      setLoading(true);
      setError(null);
      try {
        const targetUser = explicitUser !== undefined ? explicitUser : user;
        await Promise.all([loadPublicData(targetUser), loadPrivateData(targetUser)]);
        setStorageWarning(api.getStorageWarning?.() || null);
      } catch (err) {
        setError(normalizeError(err).message);
      } finally {
        setLoading(false);
      }
    },
    [loadPrivateData, loadPublicData, user]
  );

  // Register global 401 refresh failure handler
  useEffect(() => {
    setOnSignOut(() => {
      setUser(null);
      setMyLicenses([]);
      setOrders([]);
      setLicenses([]);
      setLeads([]);
      setCoupons([]);
    });
    return () => setOnSignOut(null);
  }, []);

  // Bootstrap session + initial data (guarded for React StrictMode)
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;

    async function init() {
      setLoading(true);
      setError(null);
      let currentUser = null;
      try {
        const me = await api.auth.me();
        currentUser = me?.user || null;
      } catch {
        currentUser = null;
      }
      setUser(currentUser);
      setAuthReady(true);

      try {
        await Promise.all([loadPublicData(currentUser), loadPrivateData(currentUser)]);
        setStorageWarning(api.getStorageWarning?.() || null);
      } catch (err) {
        setError(normalizeError(err).message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [loadPrivateData, loadPublicData]);

  // --- Auth Actions ---

  const register = useCallback(
    async (payload) => {
      const res = await api.auth.register(payload);
      const nextUser = res?.user || null;
      setUser(nextUser);
      await refreshAll(nextUser);
      return nextUser;
    },
    [refreshAll]
  );


  const login = useCallback(
    async (credentials) => {
      const res = await api.auth.login(credentials);
      const nextUser = res?.user || null;
      setUser(nextUser);
      await refreshAll(nextUser);
      return nextUser;
    },
    [refreshAll]
  );

  const logout = useCallback(async () => {
    await api.auth.logout();
    setUser(null);
    await refreshAll(null);
  }, [refreshAll]);

  const updateProfile = useCallback(async (payload) => {
    const res = await api.auth.updateProfile(payload);
    setUser(res.user);
  }, []);

  const changePassword = useCallback((payload) => api.auth.changePassword(payload), []);

  // --- Offer Strip ---
  const updateOfferStrip = useCallback(async (payload) => {
    const next = await api.offerStrip.update(payload);
    setOfferStrip(next);
    return next;
  }, []);

  // --- Templates ---
  const createTemplate = useCallback(async (payload) => {
    const created = await api.templates.create(payload);
    setTemplates((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateTemplate = useCallback(async (id, payload) => {
    const updated = await api.templates.update(id, payload);
    setTemplates((prev) => prev.map((t) => (t.id === id ? updated : t)));
    return updated;
  }, []);

  const deleteTemplate = useCallback(async (id) => {
    await api.templates.remove(id);
    setTemplates((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // --- Bundles ---
  const createBundle = useCallback(async (payload) => {
    const created = await api.bundles.create(payload);
    setBundles((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateBundle = useCallback(async (id, payload) => {
    const updated = await api.bundles.update(id, payload);
    setBundles((prev) => prev.map((b) => (b.id === id ? updated : b)));
    return updated;
  }, []);

  const deleteBundle = useCallback(async (id) => {
    await api.bundles.remove(id);
    setBundles((prev) => prev.filter((b) => b.id !== id));
  }, []);

  // --- Coupons ---
  const validateCoupon = useCallback(async ({ code, subtotal }) => {
    return api.coupons.validate({ code, subtotal });
  }, []);

  const createCoupon = useCallback(async (payload) => {
    const created = await api.coupons.create(payload);
    setCoupons((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateCoupon = useCallback(async (id, payload) => {
    const updated = await api.coupons.update(id, payload);
    setCoupons((prev) => prev.map((c) => (c.id === id ? updated : c)));
    return updated;
  }, []);

  const deleteCoupon = useCallback(async (id) => {
    await api.coupons.remove(id);
    setCoupons((prev) => prev.filter((c) => c.id !== id));
  }, []);

  // --- Orders & Licenses ---
  const grantManualAccess = useCallback(
    async (payload) => {
      const result = await api.orders.grantManual(payload);
      await loadPrivateData(user);
      return result;
    },
    [loadPrivateData, user]
  );

  // --- Checkout ---
  const completeDemoCheckout = useCallback(
    async (payload) => {
      const result = await api.checkout.completeDemo(payload);
      await loadPrivateData(user);
      return result;
    },
    [loadPrivateData, user]
  );

  const createCheckoutSession = useCallback(async (payload) => {
    return api.checkout.createSession(payload);
  }, []);

  // --- Leads ---
  const submitLead = useCallback(
    async (payload) => {
      const created = await api.leads.create(payload);
      if (isAdmin) {
        setLeads((prev) => [created, ...prev]);
      }
      return created;
    },
    [isAdmin]
  );

  const updateLeadStatus = useCallback(async (id, status) => {
    const updated = await api.leads.updateStatus(id, status);
    setLeads((prev) => prev.map((l) => (l.id === id ? updated : l)));
    return updated;
  }, []);

  const deleteLead = useCallback(async (id) => {
    await api.leads.remove(id);
    setLeads((prev) => prev.filter((l) => l.id !== id));
  }, []);

  // --- Uploads & Downloads ---
  const uploadImage = useCallback(async (file) => api.uploads.uploadImage(file), []);
  const uploadZip = useCallback(async (file) => api.uploads.uploadZip(file), []);
  const getTemplateDownload = useCallback(
    async (licenseId) => api.downloads.getTemplateDownload(licenseId),
    []
  );

  // --- Reset Store Data (Demo only) ---
  const resetStoreData = useCallback(async () => {
    await api.resetStoreData();
    await refreshAll(user);
  }, [refreshAll, user]);

  const publishedTemplates = useMemo(() => templates.filter((t) => t.isPublished), [templates]);
  const activeBundles = useMemo(() => bundles.filter((b) => b.isActive), [bundles]);

  const value = {
    mode: api.mode,
    isDemoMode,
    isApiMode,
    user,
    isAdmin,
    authReady,
    loading,
    error,
    storageWarning,
    dismissStorageWarning: () => {
      api.clearStorageWarning?.();
      setStorageWarning(null);
    },
    offerStrip,
    templates,
    publishedTemplates,
    bundles,
    activeBundles,
    orders,
    licenses,
    myLicenses,
    leads,
    coupons,
    refreshAll,
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    updateOfferStrip,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    createBundle,
    updateBundle,
    deleteBundle,
    validateCoupon,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    grantManualAccess,
    completeDemoCheckout,
    createCheckoutSession,
    submitLead,
    updateLeadStatus,
    deleteLead,
    uploadImage,
    uploadZip,
    getTemplateDownload,
    resetStoreData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}