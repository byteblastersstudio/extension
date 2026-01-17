import React, { createContext, useState, useContext, useEffect } from "react";
import { useSelector } from "react-redux";
import { selectAllTickets , selectAllIncidents } from "../store/screenSlice";
export interface IncidentInfo {
  id: string;
  title: string;

  description: string;
  urgency: string;
  createdAt: string;
  incidentNumber: number;
  incident_id: string;
  incident_type: string;
  rootCause: string;
  impactOverview: string[];
  assignedTo: string;
  status?: string;
}
export interface TicketInfo {
  assignee: { name?: string; email?: string };
  company: { domain?: string; name?: string };
  created?: string;
  description?: string;
  id: string;
  issueType?: string;
  key: string;
  priority: string;
  project: { key: string; name?: string };
  reporter: { name?: string; email?: string };
  status: { category?: string; name?: string };
  summary: string;
  updated?: string;
  url?: string;
  isSaved?: boolean;
}

interface NotificationContextProps {
  notifications: IncidentInfo[];
  jiranotifications: TicketInfo[];
  addTickets: (newOnes: TicketInfo[]) => void;
  addIncidents: (newOnes: IncidentInfo[]) => void;
  clearNotifications: () => void;
}

const NotificationContext = createContext<NotificationContextProps | undefined>(
  undefined
);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [seenIds, setSeenIds] = useState<Set<number>>(new Set());
  const [seenJiraIds, setJiraSeenIds] = useState<Set<number>>(new Set());
  const [notifications, setNotifications] = useState<IncidentInfo[]>([]);
  const [jiranotifications, setJiraNotifications] = useState<TicketInfo[]>([]);
  const allTickets = useSelector(selectAllTickets) as TicketInfo[];
  const allIncidents = useSelector(selectAllIncidents) as IncidentInfo[];

  useEffect(() => {
    if (allIncidents && allIncidents.length > 0) {
      addIncidents(allIncidents);
    }
  }, [allIncidents]);
  
 useEffect(() => {
  if (allTickets && allTickets.length > 0) {
    addTickets(allTickets);
  }
}, [allTickets]);

  useEffect(() => {
    chrome.storage.local.get(["seenNotificationIds"], (res) => {
      if (Array.isArray(res.seenNotificationIds)) {
        setSeenIds(new Set(res.seenNotificationIds));
      }
    });
    chrome.storage.local.get(["seenJiraNotificationIds"], (res) => {
      if (Array.isArray(res.seenJiraNotificationIds)) {
        setJiraSeenIds(new Set(res.seenJiraNotificationIds));
      }
    });
  }, []);

  useEffect(() => {
    chrome.storage.local.set({ seenNotificationIds: Array.from(seenIds) });
  }, [seenIds]);

  useEffect(() => {
    chrome.storage.local.set({
      seenJiraNotificationIds: Array.from(seenJiraIds),
    });
  }, [seenJiraIds]);

  const addIncidents = (newOnes: IncidentInfo[]) => {
    setNotifications(newOnes); 
   setSeenIds((prev) => {
    const next = new Set(prev);
    newOnes.forEach((i) => next.add(i.incidentNumber));
    return next;
  });
  };
  
  const addTickets = (allTickets: TicketInfo[]) => {
     setJiraNotifications(allTickets); 
   setJiraSeenIds((prev) => {
     const next = new Set(prev);
     allTickets.forEach((ticket) => next.add(Number(ticket.id)));
     return next;
   });
  };

  const clearNotifications = () => {
    setNotifications([]);
    setJiraNotifications([]);
  };

  return (
    <NotificationContext.Provider
      value={{
        jiranotifications,
        notifications,
        addTickets,
        addIncidents,
        clearNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotification = () => {
  const ctx = useContext(NotificationContext);
  if (!ctx)
    throw new Error("useNotification must be inside NotificationProvider");
  return ctx;
};
