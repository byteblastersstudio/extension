import { useState, useEffect, useRef, useCallback } from "react";

interface AwsLogsRequest {
  action: "fetchAwsLogs";
  startTime?: number;
  endTime?: number;
}

interface AuthStatus {
  datadog: boolean;
  pagerDuty: boolean;
  aws: boolean;
  jira: boolean;
  isInitialCheckComplete: boolean;
  login: boolean;
  selected: {
    isPagerdutySelected: boolean;
    isJiraSelected: boolean;
    isDatadogSelected: boolean;
    isAwsSelected: boolean;
  };
}

const parseSelectedNames = (val: any) => {
  const incident0 =
    Array.isArray(val?.incident) && val.incident.length > 0
      ? String(val.incident[0]).toLowerCase()
      : "";
  const monitoring0 =
    Array.isArray(val?.monitoring) && val.monitoring.length > 0
      ? String(val.monitoring[0]).toLowerCase()
      : "";
  const cloud0 =
    Array.isArray(val?.cloud) && val.cloud.length > 0
      ? String(val.cloud[0]).toLowerCase()
      : "";

  return {
    isPagerdutySelected: incident0 === "pagerduty",
    isJiraSelected: incident0 === "jira",
    isDatadogSelected: monitoring0 === "datadog",
    isAwsSelected: cloud0 === "aws cloud",
  };
};

const sendMessageAsync = (message: object): Promise<any> => {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        return reject(new Error(chrome.runtime.lastError.message));
      }
      if (response && response.success) {
        return resolve(response);
      }
      reject(new Error(response?.error || "Request failed"));
    });
  });
};

const useServiceAuthStatus = (pollingInterval = 5000): AuthStatus => {
  const [status, setStatus] = useState({
    datadog: false,
    pagerDuty: false,
    aws: false,
    jira: false,
  });

  const [login, setLogin] = useState<boolean>(false);
  const [mail, setEmail] = useState<string | boolean>("");
  const [selected, setSelected] = useState({
    isPagerdutySelected: false,
    isJiraSelected: false,
    isDatadogSelected: false,
    isAwsSelected: false,
  });

  const [initialChecks, setInitialChecks] = useState({
    datadog: false,
    pagerDuty: false,
    aws: false,
    jira: false,
  });

  const [disconnectedServices, setDisconnectedServices] = useState<
    string[] | null
  >([]);
  const disconnectedRef = useRef<string[] | null>(disconnectedServices);

  useEffect(() => {
    disconnectedRef.current = disconnectedServices;
  }, [disconnectedServices]);

  useEffect(() => {
    chrome.storage.local.get(["disconnected"], (result) => {
      if (result?.disconnected !== undefined)
        setDisconnectedServices(result.disconnected ?? null);
    });

    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area !== "local") return;
      if (changes.disconnected) {
        setDisconnectedServices(
          changes.disconnected.newValue === undefined
            ? null
            : changes.disconnected.newValue
        );
      }
    };

    chrome.storage.onChanged.addListener(onStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, []);

  const checkJira = async () => {
    const arr = (disconnectedRef.current ?? []).map((s) =>
      String(s).toLowerCase()
    );
    if (arr.includes("jira")) {
      setStatus((p) => ({ ...p, jira: false }));
      setInitialChecks((p) => ({ ...p, jira: true }));
      return;
    }
    try {
      await sendMessageAsync({ action: "fetch_org_jira_tickets", params: {} });
      setStatus((p) => ({ ...p, jira: true }));
    } catch (error) {
      setStatus((p) => ({ ...p, jira: false }));
    } finally {
      setInitialChecks((p) => ({ ...p, jira: true }));
    }
  };

  const checkDatadog = async () => {
    const arr = (disconnectedRef.current ?? []).map((s) =>
      String(s).toLowerCase()
    );
    if (arr.includes("datadog")) {
      setStatus((p) => ({ ...p, datadog: false }));
      setInitialChecks((p) => ({ ...p, datadog: true }));
      chrome.storage.local.remove(["Dgauthtoken", "datadogRegion"]);
      return;
    }
    try {
      const now = Date.now();
      await sendMessageAsync({
        action: "fetchDatadogLogs",
        from: now - 300000,
        to: now,
      });
      setStatus((p) => ({ ...p, datadog: true }));
    } catch (error) {
      setStatus((p) => ({ ...p, datadog: false }));
    } finally {
      setInitialChecks((p) => ({ ...p, datadog: true }));
    }
  };

  const checkPagerDuty = async () => {
    const arr = (disconnectedRef.current ?? []).map((s) =>
      String(s).toLowerCase()
    );
    if (arr.includes("pagerduty")) {
      setStatus((p) => ({ ...p, pagerDuty: false }));
      setInitialChecks((p) => ({ ...p, pagerDuty: true }));
      return;
    }
    try {
      const response = await sendMessageAsync({
        action: "fetch_incidents",
        params: {},
      });
      const pagerDutyStatus = !!response?.data?.incidents;
      setStatus((p) => ({ ...p, pagerDuty: pagerDutyStatus }));
    } catch (error) {
      setStatus((p) => ({ ...p, pagerDuty: false }));
    } finally {
      setInitialChecks((p) => ({ ...p, pagerDuty: true }));
    }
  };

  const checkAWS = async () => {
    const arr = (disconnectedRef.current ?? []).map((s) =>
      String(s).toLowerCase()
    );
    if (arr.includes("aws cloud")) {
      setStatus((p) => ({ ...p, aws: false }));
      setInitialChecks((p) => ({ ...p, aws: true }));
      chrome.storage.local.remove([
        "awsAccessKey",
        "awsSecretKey",
        "awsRegion",
      ]);
      return;
    }
    try {
      const endTime = Date.now();
      const startTime = endTime - 300000;
      await sendMessageAsync({ action: "fetchAwsLogs", startTime, endTime });
      setStatus((p) => ({ ...p, aws: true }));
    } catch (error) {
      setStatus((p) => ({ ...p, aws: false }));
    } finally {
      setInitialChecks((p) => ({ ...p, aws: true }));
    }
  };

  useEffect(() => {
    chrome.storage.local.get(["email", "selectedNames"], (result) => {
      const { email, selectedNames } = result;
      if (Boolean(email)) setEmail(email);
      setLogin(Boolean(email));
      if (selectedNames) {
        const parsed = parseSelectedNames(selectedNames);
        setSelected(parsed);
      }
    });

    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area !== "local") return;

      if (changes.email) {
        const newVal = changes.email.newValue;
        setEmail(newVal);
        setLogin(Boolean(newVal));
      }

      if (changes.selectedNames) {
        const newVal = changes.selectedNames.newValue;
        const newSelected = parseSelectedNames(newVal);
        setSelected(newSelected);
      }
    };

    chrome.storage.onChanged.addListener(onStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, []);

  useEffect(() => {
    if (!login) {
      return;
    }
    const checkServicesSequentially = async () => {
      if (!login) return;
      checkDatadog();
      checkPagerDuty();
      checkAWS();
      checkJira();
    };

    checkServicesSequentially();

    const intervalId = window.setInterval(
      checkServicesSequentially,
      pollingInterval
    );

    return () => clearInterval(intervalId);
  }, [pollingInterval, login, selected]);

  return {
    ...status,
    isInitialCheckComplete: Object.values(initialChecks).every(Boolean),
    login,
    selected,
  };
};

export default useServiceAuthStatus;
