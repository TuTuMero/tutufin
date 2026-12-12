import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './AuthContext';

const CooperativaContext = createContext();

// Supabase es la única fuente de verdad. Antes existía un "modo local" que inventaba
// cuentas con IDs falsos (coop_...) cuando fallaba la red: esos saldos nunca llegaban
// a la base de datos y luego no cuadraban. Ahora, si algo falla, se avisa y se recarga.
function showError(action, err) {
  console.error(`[Cooperativa] ${action}:`, err?.message || err);
  window.alert(`No se pudo ${action}. Revisa tu conexión e inténtalo de nuevo.\n\n${err?.message || ''}`);
}

export function CooperativaProvider({ children }) {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState([]);

  const fetchAccounts = useCallback(async () => {
    if (!user?.id) {
      setAccounts([]);
      return;
    }

    // Limpieza única del caché del antiguo modo local
    try { localStorage.removeItem(`tutufin_coop_accounts_${user.id}`); } catch { /* sin almacenamiento */ }

    const { data, error } = await supabase
      .from('coop_accounts')
      .select('id, name, balance')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('[Cooperativa] Error al cargar cuentas:', error.message);
      return;
    }
    setAccounts(data || []);
  }, [user]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const addAccount = async (name, initialBalance = 0) => {
    if (!user?.id) return null;
    const { data, error } = await supabase
      .from('coop_accounts')
      .insert({ user_id: user.id, name, balance: Number(initialBalance) || 0 })
      .select('id, name, balance')
      .single();

    if (error) {
      showError('crear la cuenta', error);
      return null;
    }
    setAccounts(prev => [...prev, data]);
    return data;
  };

  // Depósito / retiro: suma atómica en la base de datos (sin leer-y-reescribir)
  const updateBalance = async (accountId, amount) => {
    if (!user?.id) return;
    const { data: newBalance, error } = await supabase.rpc('adjust_coop_balance', {
      p_account_id: accountId,
      p_delta: Number(amount) || 0,
    });

    if (error) {
      showError('actualizar el saldo', error);
      fetchAccounts();
      return;
    }
    setAccounts(prev => prev.map(acc =>
      acc.id === accountId ? { ...acc, balance: Number(newBalance) || 0 } : acc
    ));
  };

  const deleteAccount = async (accountId) => {
    if (!user?.id) return;
    const { error } = await supabase
      .from('coop_accounts')
      .delete()
      .eq('id', accountId)
      .eq('user_id', user.id);

    if (error) {
      showError('eliminar la cuenta', error);
      return;
    }
    setAccounts(prev => prev.filter(acc => acc.id !== accountId));
  };

  const value = { accounts, addAccount, updateBalance, deleteAccount, refreshAccounts: fetchAccounts };

  return (
    <CooperativaContext.Provider value={value}>
      {children}
    </CooperativaContext.Provider>
  );
}

export const useCooperativa = () => useContext(CooperativaContext);
