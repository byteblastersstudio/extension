// PagerDutyNotification.tsx
import React, { useEffect, useState } from "react";
import {
  useNotification,
  IncidentInfo,
  TicketInfo,
} from "./NotificationContext";
import Bell from "../svgs/notification.svg";
import useServiceAuthStatus from "../Hooks/useServiceAuthStatus";
import { useDispatch, useSelector } from "react-redux";
import { selectAllTickets, selectAllIncidents } from "../store/screenSlice";

const PagerDutyNotification: React.FC = () => {
  const { notifications, addIncidents, addTickets, jiranotifications } =
    useNotification();
  const [enabled, setEnabled] = useState<boolean>(true);
  const [getIncidents, setGetIncidents] = useState<boolean>(true);
  const [service, setService] = useState<string | null>();
  const allTickets = useSelector(selectAllTickets) as TicketInfo[];
  const allIncidents = useSelector(selectAllIncidents) as IncidentInfo[];
  const { pagerDuty, jira } = useServiceAuthStatus();

  useEffect(() => {
    chrome.storage.local.get("Notification", (res) => {
      setEnabled(res.Notification ?? true);
    });

    chrome.storage.local.get("GetIncidents", (res) => {
      setGetIncidents(res.GetIncidents ?? true);
    });
    chrome.storage.local.get("selectedNames", (res) => {
      if (res.selectedNames !== undefined) {
        const svc =
          (res.selectedNames.incident && res.selectedNames.incident[0]) || null;
        setService(svc ? String(svc).toLowerCase() : null);
      }
    });

    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area === "local" && changes.Notification) {
        setEnabled(changes.Notification.newValue as boolean);
      }
      if (area === "local" && changes.GetIncidents) {
        setGetIncidents(changes.GetIncidents.newValue as boolean);
      }
      if (area === "local" && changes.selectedNames) {
        setService(changes.selectedNames.newValue.incident[0]);
      }
    };

    chrome.storage.onChanged.addListener(onStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, []);

  useEffect(() => {
    if (
      enabled == false ||
      getIncidents == false ||
      service?.toLowerCase() != "pagerduty" ||
      pagerDuty == false
    )
      return;
    addIncidents(allIncidents);
  }, [allIncidents, service, enabled, pagerDuty]);

  useEffect(() => {
    if (enabled == false || service?.toLowerCase() != "jira" || jira == false)
      return;
    addTickets(allTickets);
  }, [allTickets, service, enabled, jira]);

  let total = notifications.length + jiranotifications.length;
  useEffect(() => {}, [notifications, jiranotifications]);
  return (
    <div className="relative">
      <img src={Bell} className="w-5 h-5 text-black" alt="🔔" />
      {(notifications.length > 0 || jiranotifications.length > 0) && (
        <span
          className="
          absolute
          top-[calc(var(--spacing)*-1)]
          inline-flex items-center justify-center
          px-1 text-xs font-bold text-black
          bg-red-300 rounded-full
        "
        >
          {total}
        </span>
      )}
    </div>
  );
};

export default PagerDutyNotification;
