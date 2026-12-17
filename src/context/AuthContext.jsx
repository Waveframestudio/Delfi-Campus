import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { AuthContext } from './useAuth';

const DEV_PREVIEW_USERS = {
  student: {
    user: { id: 'dev-student-1', email: 'sofia.alumno@speakflow.dev' },
    profile: {
      id: 'dev-student-1',
      role: 'student',
      full_name: 'Sofía Gómez (Preview)',
      email: 'sofia.alumno@speakflow.dev',
      level: 'B1',
    },
  },
  teacher: {
    user: { id: 'dev-teacher-1', email: 'delfina@speakflow.dev' },
    profile: {
      id: 'dev-teacher-1',
      role: 'teacher',
      full_name: 'Delfina (Preview)',
      email: 'delfina@speakflow.dev',
      level: null,
    },
  },
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [devPreviewRole, setDevPreviewRole] = useState(null);

  const fetchProfile = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error cargando perfil:', error.message);
      setProfile(null);
      return null;
    }

    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!mounted) return;
      setSession(initialSession);
      if (initialSession?.user) {
        await fetchProfile(initialSession.user.id);
      }
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.user) {
        await fetchProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signIn = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    if (data.user) {
      await fetchProfile(data.user.id);
    }
    return data;
  };

  const signUp = async ({ email, password, fullName }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });
    if (error) throw error;
    return data;
  };

  const signOut = async () => {
    if (devPreviewRole) {
      setDevPreviewRole(null);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setProfile(null);
    setSession(null);
  };

  const signInWithGoogle = async () => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });
    if (error) throw error;
    return data;
  };

  const startDevPreview = (role) => {
    if (!import.meta.env.DEV) return;
    if (role === 'student' || role === 'teacher') {
      setDevPreviewRole(role);
    }
  };

  const previewEntry = import.meta.env.DEV && devPreviewRole ? DEV_PREVIEW_USERS[devPreviewRole] : null;
  const activeUser = previewEntry ? previewEntry.user : session?.user ?? null;
  const activeProfile = previewEntry ? previewEntry.profile : profile;

  const value = {
    session,
    user: activeUser,
    profile: activeProfile,
    loading,
    isTeacher: activeProfile?.role === 'teacher',
    isDevPreview: Boolean(previewEntry),
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    startDevPreview,
    refreshProfile: () => fetchProfile(session?.user?.id),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
