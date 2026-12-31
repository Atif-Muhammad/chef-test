import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { onSessionEnded } from '../config/shared/api';
import { clampServings, keepBatches } from '../utils/shopping';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const meQuery = useQuery({ queryKey: ['/auth/me'] });
  const user = meQuery.data?.user ?? null;
  const loading = meQuery.isLoading;
  const setUser = (nextUser) => queryClient.setQueryData(['/auth/me'], { user: nextUser });
  const checkAuth = () => meQuery.refetch();

  // Drop every cached response except the session itself so one account never sees another's data
  const resetSession = (nextUser) => {
    setSessionExpired(false);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== '/auth/me' });
    setUser(nextUser);
    localStorage.setItem('pcm_session', Date.now()); // tells the other open tabs
  };

  // Session over (tokens expired, or signed out in another tab): forget the user and everything loaded for
  // them, so the route guards replace the page with the login screen instead of leaving old data on it.
  const [sessionExpired, setSessionExpired] = useState(false);
  useEffect(
    () =>
      onSessionEnded(() => {
        const hadUser = Boolean(queryClient.getQueryData(['/auth/me'])?.user);
        if (hadUser) setSessionExpired(true); // before the user is cleared: the guards redirect right away
        queryClient.setQueryData(['/auth/me'], { user: null });
        if (hadUser) queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== '/auth/me' });
      }),
    [queryClient]
  );
  // All tabs share one sign-in. When another tab signs in or out, this one would keep its old page and load
  // the new account's data into it (a client page showing admin alerts), so switch it to that account.
  useEffect(() => {
    const onStorage = async (e) => {
      if (e.key !== 'pcm_session') return;
      const next = await api.get('/auth/me').then((res) => res.data.user, () => undefined);
      const key = (u) => (u ? `${u.role}:${u.id || u._id}` : '');
      if (next === undefined || key(next) === key(queryClient.getQueryData(['/auth/me'])?.user)) return;
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== '/auth/me' });
      queryClient.setQueryData(['/auth/me'], { user: next });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [queryClient]);
  // Back/forward can bring back a frozen page from memory: check the session again before trusting it
  useEffect(() => {
    const recheck = (e) => e.persisted && queryClient.invalidateQueries({ queryKey: ['/auth/me'] });
    window.addEventListener('pageshow', recheck);
    return () => window.removeEventListener('pageshow', recheck);
  }, [queryClient]);
  
  // Selection Cart state for client menu selection
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('pcm_cart');
      return saved ? JSON.parse(saved) : { dishes: [], guests: 2, visitDate: '', notes: '' };
    } catch {
      return { dishes: [], guests: 2, visitDate: '', notes: '' };
    }
  });

  useEffect(() => {
    localStorage.setItem('pcm_cart', JSON.stringify(cart));
  }, [cart]);

  // Latest cart for synchronous limit checks (several dishes can be added in one tick, e.g. "use menu again")
  const cartRef = useRef(cart);
  cartRef.current = cart;

  // Short message shown by the client layout when a selection limit blocks a dish
  const [cartNotice, setCartNotice] = useState('');
  const noticeTimer = useRef(null);
  const showCartNotice = (message) => {
    setCartNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setCartNotice(''), 4000);
  };

  const loginClientMutation = useMutation({
    mutationFn: (body) => api.post('/auth/login', body).then((res) => res.data.user),
    onSuccess: resetSession,
  });
  const registerClientMutation = useMutation({
    mutationFn: (body) => api.post('/auth/register', body).then((res) => res.data.user),
    onSuccess: resetSession,
  });
  const loginAdminMutation = useMutation({
    mutationFn: (body) => api.post('/auth/admin-login', body).then((res) => res.data.admin),
    onSuccess: resetSession,
  });
  const logoutMutation = useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSettled: () => resetSession(null),
  });

  const loginClient = (email, password) => loginClientMutation.mutateAsync({ email, password });

  // `code` = 4-digit email verification code from POST /auth/register/send-code
  const registerClient = (name, email, password, code, allergies = []) =>
    registerClientMutation.mutateAsync({ name, email, password, code, allergies });

  const loginAdmin = (email, password) => loginAdminMutation.mutateAsync({ email, password });

  const logout = () => logoutMutation.mutateAsync();

  // Selection limits per menu: 7 dishes, of which at most 2 marked "Extra Prep Time".
  // Enforced here so every "+ Add to Menu" (catalogue, favourites, dish page, past menus) behaves the same.
  const MAX_DISHES = 7;
  const MAX_EXTRA_PREP = 2;
  const addToCart = (dish) => {
    const current = cartRef.current;
    if (current.dishes.some((d) => d._id === dish._id)) return true;
    if (current.dishes.length >= MAX_DISHES) {
      showCartNotice('You can choose up to 7 dishes per menu.');
      return false;
    }
    if (dish.isTimeIntensive && current.dishes.filter((d) => d.isTimeIntensive).length >= MAX_EXTRA_PREP) {
      showCartNotice('You can choose up to 2 dishes marked Extra Prep Time per visit.');
      return false;
    }
    const next = { ...current, dishes: [...current.dishes, dish] };
    cartRef.current = next;
    setCart(next);
    return true;
  };

  const removeFromCart = (dishId) => {
    const dropServings = (servings) => {
      const { [dishId]: _removed, ...rest } = servings || {};
      return rest;
    };
    cartRef.current = {
      ...cartRef.current,
      dishes: cartRef.current.dishes.filter((d) => d._id !== dishId),
      dishServings: dropServings(cartRef.current.dishServings),
    };
    setCart((prev) => ({
      ...prev,
      dishes: prev.dishes.filter((d) => d._id !== dishId),
      dishServings: dropServings(prev.dishServings),
    }));
  };

  // Servings: cart.guests is the starting number for every dish; cart.dishServings holds per-dish changes (2-6)
  // (a batch dish is 1 batch unless Chef Missy set more on the booking)
  const getDishServings = (dishId) =>
    clampServings(cart.dishServings?.[dishId], cart.dishes.find((d) => d._id === dishId)?.isBatch ? undefined : clampServings(cart.guests));
  const setDishServings = (dishId, servings) => {
    const dishServings = { ...(cartRef.current.dishServings || {}), [dishId]: clampServings(servings) };
    updateCartDetails({ dishServings });
  };
  // Changing the starting number applies it to every dish
  const setStartingServings = (servings) => {
    const value = clampServings(servings);
    updateCartDetails({ guests: value, adults: value, dishServings: keepBatches(cartRef.current.dishes, cartRef.current.dishServings) });
  };

  // cartRef is updated straight away so an addToCart in the same tick (e.g. "use menu again") keeps these details
  const updateCartDetails = (details) => {
    cartRef.current = { ...cartRef.current, ...details };
    setCart((prev) => ({
      ...prev,
      ...details,
    }));
  };

  const clearCart = () => {
    setCart({ dishes: [], guests: 2, visitDate: '', notes: '', dishServings: {} });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        sessionExpired,
        loginClient,
        registerClient,
        loginAdmin,
        logout,
        checkAuth,
        cart,
        addToCart,
        cartNotice,
        showCartNotice,
        removeFromCart,
        updateCartDetails,
        getDishServings,
        setDishServings,
        setStartingServings,
        clearCart,
        isAdmin: user?.role === 'admin',
        isClient: user?.role === 'client',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
