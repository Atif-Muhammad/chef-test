import React, { createContext, useContext, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../config/shared/api';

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
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== '/auth/me' });
    setUser(nextUser);
  };
  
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

  const addToCart = (dish) => {
    setCart((prev) => {
      const exists = prev.dishes.some((d) => d._id === dish._id);
      if (exists) return prev;
      return {
        ...prev,
        dishes: [...prev.dishes, dish],
      };
    });
  };

  const removeFromCart = (dishId) => {
    setCart((prev) => ({
      ...prev,
      dishes: prev.dishes.filter((d) => d._id !== dishId),
    }));
  };

  const updateCartDetails = (details) => {
    setCart((prev) => ({
      ...prev,
      ...details,
    }));
  };

  const clearCart = () => {
    setCart({ dishes: [], guests: 2, visitDate: '', notes: '' });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        loginClient,
        registerClient,
        loginAdmin,
        logout,
        checkAuth,
        cart,
        addToCart,
        removeFromCart,
        updateCartDetails,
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
