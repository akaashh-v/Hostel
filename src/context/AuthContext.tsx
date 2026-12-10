import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Student, Admin } from '../types';
import { api } from '../services/api';
import { useToast } from './ToastContext';

interface AuthContextType {
  student: Student | null;
  admin: Admin | null;
  isLoading: boolean;
  activePortal: 'student' | 'admin';
  setActivePortal: (portal: 'student' | 'admin') => void;
  authMode: 'login' | 'register';
  setAuthMode: (mode: 'login' | 'register') => void;
  studentLogin: (phone: string, pass: string) => Promise<boolean>;
  guestLogin: (phone: string, fullName?: string) => Promise<boolean>;
  verifyOtpLogin: (data: {
    email: string;
    otp: string;
    login_type: 'student' | 'guest';
    full_name?: string;
    phone_number?: string;
  }) => Promise<boolean>;
  studentRegister: (
    name: string,
    phone: string,
    pass: string,
    room?: string,
    email?: string,
    otp?: string
  ) => Promise<boolean>;
  adminLogin: (user: string, pass: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [student, setStudent] = useState<Student | null>(() => {
    try {
      const saved = localStorage.getItem('mess_student_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [admin, setAdmin] = useState<Admin | null>(() => {
    try {
      const saved = localStorage.getItem('mess_admin_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activePortal, setActivePortal] = useState<'student' | 'admin'>(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      return 'admin';
    }
    return 'student';
  });
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const { success, error } = useToast();

  const refreshSession = useCallback(async () => {
    try {
      const path = window.location.pathname;
      const hasToken = !!localStorage.getItem('mess_session_token');
      const hasAdminCache = !!localStorage.getItem('mess_admin_user');
      const hasStudentCache = !!localStorage.getItem('mess_student_user');

      // Fast exit: no cached credentials or token on initial visit -> render login immediately
      if (!hasToken && !hasAdminCache && !hasStudentCache) {
        if (path.startsWith('/admin')) {
          setActivePortal('admin');
        }
        setIsLoading(false);
        return;
      }

      // Check admin session if path has admin or admin is cached
      const isExplicitAdmin = path.startsWith('/admin') || hasAdminCache;
      if (isExplicitAdmin) {
        try {
          const res = await api.getAdminSession();
          if (res.authenticated && res.admin) {
            setAdmin(res.admin);
            localStorage.setItem('mess_admin_user', JSON.stringify(res.admin));
            setActivePortal('admin');
            setIsLoading(false);
            return;
          }
        } catch {
          localStorage.removeItem('mess_admin_user');
          setAdmin(null);
        }
      }

      // Check student session if student cache or token exists
      if (hasStudentCache || hasToken) {
        try {
          const studentRes = await api.getStudentSession();
          if (studentRes.authenticated && studentRes.student) {
            setStudent(studentRes.student);
            localStorage.setItem('mess_student_user', JSON.stringify(studentRes.student));
            if (!path.startsWith('/admin')) {
              setActivePortal('student');
            }
            setIsLoading(false);
            return;
          } else if (studentRes && studentRes.authenticated === false) {
            localStorage.removeItem('mess_student_user');
            setStudent(null);
          }
        } catch (err: any) {
          if (err?.message?.includes('401') || err?.message?.includes('deactivated')) {
            localStorage.removeItem('mess_student_user');
            setStudent(null);
          }
        }
      }

      if (path.startsWith('/admin')) {
        setActivePortal('admin');
      }
    } catch {
      // no session
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const studentLogin = async (phone: string, pass: string): Promise<boolean> => {
    try {
      const res = await api.loginStudent(phone, pass);
      if (res.token) {
        localStorage.setItem('mess_session_token', res.token);
      }
      if (res.student) {
        localStorage.setItem('mess_student_user', JSON.stringify(res.student));
      }
      setStudent(res.student);
      setActivePortal('student');
      success(`Welcome back, ${res.student.full_name}!`);
      return true;
    } catch (err: any) {
      error(err.message || 'Login failed. Please check your credentials.');
      return false;
    }
  };

  const guestLogin = async (phone: string, fullName?: string): Promise<boolean> => {
    try {
      const res = await api.guestLogin(phone, fullName);
      if (res.token) {
        localStorage.setItem('mess_session_token', res.token);
      }
      if (res.student) {
        localStorage.setItem('mess_student_user', JSON.stringify(res.student));
        // Save guest profile in localStorage for fast 1-tap login next time
        try {
          const raw = localStorage.getItem('mess_saved_guests');
          const saved: { full_name: string; phone_number: string; email?: string }[] = raw ? JSON.parse(raw) : [];
          const filtered = saved.filter(g => g.phone_number !== res.student.phone_number);
          const updated = [{ full_name: res.student.full_name, phone_number: res.student.phone_number, email: res.student.email }, ...filtered].slice(0, 5);
          localStorage.setItem('mess_saved_guests', JSON.stringify(updated));
        } catch {
          // ignore localStorage errors
        }
      }
      setStudent(res.student);
      setActivePortal('student');
      success(res.message || `Welcome, ${res.student.full_name}!`);
      return true;
    } catch (err: any) {
      error(err.message || 'Guest login failed.');
      return false;
    }
  };

  const verifyOtpLogin = async (data: {
    email: string;
    otp: string;
    login_type: 'student' | 'guest';
    full_name?: string;
    phone_number?: string;
  }): Promise<boolean> => {
    try {
      const res = await api.verifyGmailOtp(data);
      if (res.token) {
        localStorage.setItem('mess_session_token', res.token);
      }
      if (res.student) {
        localStorage.setItem('mess_student_user', JSON.stringify(res.student));
        if (data.login_type === 'guest') {
          try {
            const raw = localStorage.getItem('mess_saved_guests');
            const saved: { full_name: string; phone_number: string; email?: string }[] = raw ? JSON.parse(raw) : [];
            const filtered = saved.filter(g => g.phone_number !== res.student.phone_number);
            const updated = [{ full_name: res.student.full_name, phone_number: res.student.phone_number, email: res.student.email || data.email }, ...filtered].slice(0, 5);
            localStorage.setItem('mess_saved_guests', JSON.stringify(updated));
          } catch {
            // ignore
          }
        }
      }
      setStudent(res.student);
      setActivePortal('student');
      success(res.message || `Welcome, ${res.student.full_name}!`);
      return true;
    } catch (err: any) {
      error(err.message || 'OTP verification failed.');
      return false;
    }
  };

  const studentRegister = async (
    name: string,
    phone: string,
    pass: string,
    room?: string,
    email?: string,
    otp?: string
  ): Promise<boolean> => {
    try {
      const res = await api.registerStudent(name, phone, pass, room, email, otp);
      if (res.token) {
        localStorage.setItem('mess_session_token', res.token);
      }
      if (res.student) {
        localStorage.setItem('mess_student_user', JSON.stringify(res.student));
      }
      setStudent(res.student);
      setActivePortal('student');
      success(`Welcome to TASTEBOX MEALS CO., ${res.student.full_name}! Account verified.`);
      return true;
    } catch (err: any) {
      error(err.message || 'Registration failed. Phone number may already be registered.');
      return false;
    }
  };

  const adminLogin = async (user: string, pass: string): Promise<boolean> => {
    try {
      const res = await api.loginAdmin(user, pass);
      if (res.token) {
        localStorage.setItem('mess_session_token', res.token);
      }
      if (res.admin) {
        localStorage.setItem('mess_admin_user', JSON.stringify(res.admin));
      }
      setAdmin(res.admin);
      setActivePortal('admin');
      success(`Logged in as Administrator (${res.admin.full_name})`);
      return true;
    } catch (err: any) {
      error(err.message || 'Admin login failed');
      return false;
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('mess_session_token');
      localStorage.removeItem('mess_student_user');
      localStorage.removeItem('mess_admin_user');
      setStudent(null);
      setAdmin(null);
      setActivePortal('student');
      success('Logged out successfully');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        student,
        admin,
        isLoading,
        activePortal,
        setActivePortal,
        authMode,
        setAuthMode,
        studentLogin,
        guestLogin,
        verifyOtpLogin,
        studentRegister,
        adminLogin,
        logout,
        refreshSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
