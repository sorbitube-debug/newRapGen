
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';
import { supabase, isSupabaseConfigured } from '../services/supabase';

interface AuthContextType {
  user: User | null;
  login: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  signup: (name: string, email: string, pass: string) => Promise<void>;
  logout: () => void;
  updateCredits: (amount: number) => Promise<void>;
  updateProfile: (name: string, avatar: string) => Promise<void>;
  updateTheme: (theme: 'dark' | 'light' | 'neon' | 'classic') => Promise<void>;
  buyPlugin: (pluginId: string, cost: number) => Promise<boolean>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch user profile from 'profiles' table (Supabase Mode)
  const fetchProfile = async (userId: string, email: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        console.warn('Profile fetch warning:', error.message);
        // Strict Mode: Do not fallback to mock user.
        // If profile doesn't exist but user is authenticated, we might want to create one or just return.
        // For now, we'll assume if profile fetch fails, something is wrong or we need to handle it gracefully without mocking.
        return;
      }

      if (data) {
        const userData: User = {
          id: userId,
          email: email,
          name: data.full_name || 'کاربر',
          credits: data.credits || 0,
          avatar: data.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.full_name}`,
          ownedPlugins: data.owned_plugins || [] // Assuming Supabase has this column, or fallback to empty
        };
        setUser(userData);
      }
    } catch (err) {
      console.error('Profile fetch exception:', err);
    }
  };

  useEffect(() => {
    const initializeAuth = async () => {
      
      // Strict Check: Ensure Supabase is configured
      if (!isSupabaseConfigured) {
         console.warn("Supabase is not configured. Authentication is unavailable.");
         setLoading(false);
         return;
      }

      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) throw error;
        
        if (session?.user) {
            await fetchProfile(session.user.id, session.user.email!);
        }
      } catch (error: any) {
        console.warn("Supabase connection check failed:", error.message);
      }
      
      setLoading(false);

      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_IN' && session?.user) {
           await fetchProfile(session.user.id, session.user.email!);
        } else if (event === 'SIGNED_OUT') {
           setUser(null);
        }
      });
      return () => subscription.unsubscribe();
    };

    initializeAuth();
  }, []);

  const loginWithGoogle = async () => {
    if (!isSupabaseConfigured) {
      alert("سرویس احراز هویت پیکربندی نشده است. لطفاً فایل services/supabase.ts را تنظیم کنید.");
      return;
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });
    if (error) throw new Error(error.message);
  };

  const login = async (email: string, pass: string) => {
    if (!isSupabaseConfigured) {
        throw new Error("سرویس احراز هویت پیکربندی نشده است.");
    }

    try {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: pass,
        });
        if (error) throw error;
    } catch (error: any) {
        throw new Error(error.message);
    }
  };

  const signup = async (name: string, email: string, pass: string) => {
    if (!isSupabaseConfigured) {
        throw new Error("سرویس احراز هویت پیکربندی نشده است.");
    }

    try {
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email,
          password: pass,
          options: { data: { full_name: name } },
        });

        if (authError) throw authError;

        if (authData.user) {
          const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`;
          try {
              await supabase.from('profiles').insert([
                { id: authData.user.id, full_name: name, credits: 100, avatar_url: avatarUrl, owned_plugins: [] }
              ]);
          } catch(e) { console.warn("Profile creation skipped/failed", e); }

          if (authData.session) {
             await fetchProfile(authData.user.id, email);
          } else {
             throw new Error("ثبت نام انجام شد. اگر ایمیل تایید نیاز است، لطفاً اینباکس خود را چک کنید.");
          }
        }
    } catch (error: any) {
        throw new Error(error.message);
    }
  };

  const logout = async () => {
    if (isSupabaseConfigured) {
        try { await supabase.auth.signOut(); } catch(e) { console.warn(e); }
    }
    setUser(null);
  };

  const updateCredits = async (amount: number) => {
    if (!user) return;
    const newBalance = Math.max(0, user.credits + amount);
    
    const updatedUser = { ...user, credits: newBalance };
    setUser(updatedUser);

    if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('profiles')
          .update({ credits: newBalance })
          .eq('id', user.id);
        if (error) console.error('Error updating credits on server:', error);
    }
  };

  const updateProfile = async (name: string, avatar: string) => {
    if (!user) return;
    const updatedUser = { ...user, name, avatar };
    setUser(updatedUser);

    if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('profiles')
          .update({ full_name: name, avatar_url: avatar })
          .eq('id', user.id);
        if (error) console.error('Error updating profile on server:', error);
    }
  };

  const updateTheme = async (theme: 'dark' | 'light' | 'neon' | 'classic') => {
    if (!user) return;
    const updatedUser = { ...user, theme };
    setUser(updatedUser);

    if (isSupabaseConfigured) {
        const { error } = await supabase
          .from('profiles')
          .update({ theme })
          .eq('id', user.id);
        if (error) console.error('Error updating theme on server:', error);
    }
  };

  const buyPlugin = async (pluginId: string, cost: number): Promise<boolean> => {
      if (!user) return false;
      if (user.credits < cost) return false;
      if (user.ownedPlugins.includes(pluginId)) return true;

      const newBalance = user.credits - cost;
      const newPlugins = [...user.ownedPlugins, pluginId];
      
      const updatedUser = { ...user, credits: newBalance, ownedPlugins: newPlugins };
      setUser(updatedUser);

      if (isSupabaseConfigured) {
          // This assumes Supabase table has an 'owned_plugins' array column
          const { error } = await supabase
            .from('profiles')
            .update({ credits: newBalance, owned_plugins: newPlugins })
            .eq('id', user.id);
          if (error) console.error('Error syncing purchase:', error);
      }
      return true;
  };

  return (
    <AuthContext.Provider value={{ user, login, loginWithGoogle, signup, logout, updateCredits, updateProfile, updateTheme, buyPlugin, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};
