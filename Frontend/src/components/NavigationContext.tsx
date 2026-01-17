import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

interface NavigationContextProps {
  routeHistory: string[];
  addRoute: (route: string) => void;
  clearHistory: () => void;
  isHistoryLoaded: boolean;
}

const NavigationContext = createContext<NavigationContextProps>({
  routeHistory: [],
  addRoute: () => {},
  clearHistory: () => {},
  isHistoryLoaded: false,
});

export const NavigationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const initialLoadRef = useRef(true); // Track initial load
  
  const [routeHistory, setrouteHistory] = useState<string[]>([]);
  const [isHistoryLoaded, setIsHistoryLoaded] = useState(false);

  // Load history from chrome.storage when the extension starts
  useEffect(() => {
    chrome.storage.local.get("history", (data) => {
      if (data.history) {
        const cleanedHistory = data.history.filter((route: string) => route !== "/");
        setrouteHistory(cleanedHistory);
        chrome.storage.local.set({ history: cleanedHistory });
      }
      setIsHistoryLoaded(true);
    });
  }, []);

  // Update history on route change and save to chrome.storage
  useEffect(() => {
    if (!isHistoryLoaded) return;
    const newRoute = location.pathname;
    
    if(routeHistory[routeHistory.length-1]==newRoute) return;
    if (newRoute === "/" && routeHistory.length > 0) return;

    // Skip the initial route after first load
    // if (initialLoadRef.current) {
    //   initialLoadRef.current = false;
    //   return;
    // }

    setrouteHistory((prevHistory) => {
      const filtered = prevHistory.filter((r) => r !== newRoute);
      const updatedHistory = [...filtered, newRoute].slice(-3);
      chrome.storage.local.set({ history: updatedHistory });
      return updatedHistory;
    });
  }, [location, isHistoryLoaded]);

  const addRoute = (route: string) => {
    setrouteHistory((prevHistory) => {
      const filtered = prevHistory.filter((r) => r !== route);
      const updatedHistory = [...filtered, route].slice(-3);
      chrome.storage.local.set({ history: updatedHistory });
      return updatedHistory;
    });
  };

  const clearHistory = () => {
    setrouteHistory([]);
    chrome.storage.local.remove("history");
  };

  return (
    <NavigationContext.Provider value={{ routeHistory, addRoute, clearHistory, isHistoryLoaded }}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = () => {
  const context = useContext(NavigationContext);
  if (!context) {
    throw new Error("useNavigation must be used within a NavigationProvider");
  }
  return context;
};