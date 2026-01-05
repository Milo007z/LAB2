import { useState, useEffect } from "react";
import { apiRequest } from "@/lib/queryClient";

interface User {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
}

export function useLogin() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    // Check login state from localStorage on mount
    const loginState = localStorage.getItem("isLoggedIn");
    const storedUser = localStorage.getItem("currentUser");
    
    setIsLoggedIn(loginState === "true");
    if (storedUser) {
      setCurrentUser(JSON.parse(storedUser));
    }
    setIsLoading(false);
  }, []);

  const login = async (username: string, password: string) => {
    try {
      const response = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      
      if (data.user) {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        setIsLoggedIn(true);
        setCurrentUser(data.user);
        return { success: true };
      } else {
        return { success: false, error: data.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' };
      }
    } catch (error: any) {
      console.error('Login error:', error);
      return { success: false, error: error.message || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' };
    }
  };

  const register = async (userData: {
    username: string;
    password: string;
    email: string;
    firstName: string;
    lastName: string;
  }) => {
    try {
      const response = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData),
      });
      const data = await response.json();
      
      if (data.user) {
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        setIsLoggedIn(true);
        setCurrentUser(data.user);
        return { success: true };
      } else {
        return { success: false, error: data.message || 'เกิดข้อผิดพลาดในการลงทะเบียน' };
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      return { success: false, error: error.message || 'เกิดข้อผิดพลาดในการลงทะเบียน' };
    }
  };

  const logout = () => {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("currentUser");
    setIsLoggedIn(false);
    setCurrentUser(null);
    // Force page refresh to show login page
    window.location.reload();
  };

  return {
    isLoggedIn,
    isLoading,
    currentUser,
    login,
    register,
    logout
  };
}