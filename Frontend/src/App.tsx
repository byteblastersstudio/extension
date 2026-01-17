import {
  HashRouter as Router,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";
import { useState, useEffect, useMemo, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import LoginToServices, {
  SelectedServices,
} from "./components/LoginToServices";
import Breadcrumbs from "./components/Breadcrumbs";
import SignUp from "./components/SignUp";

import { useLocation } from "react-router-dom";
import SideBar from "./components/SideBar";
import enter from "./svgs/enter.svg";
import cross from "./svgs/cross.svg";
import Pricing from "./components/Pricing";
import ChatButtonOnSvg from "./svgs/chatButtonOn.svg";
import ChatButtonOffSvg from "./svgs/chatButtonOff.svg";
import {
  selectCurrentScreen,
  setAllIncidents,
  setAllTickets,
  setScreen,
  loadSavedIncidents,
  loadSavedTickets,
  selectSavedIncidentIds,
  selectSavedTicketIds,
  selectAllIncidents,
} from "./store/screenSlice";
import chatIcon from "./svgs/chaticon.svg";
import "./App.css";

import ActiveIncidents from "./components/PanelPages/ActiveIncidents";
import MemoPage from "./components/PanelPages/MemoPage";
import NewMemo from "./components/PanelPages/NewMemo";
import HomeChatScreen from "./components/PanelPages/HomeChatScreen";
import RootCauseAnalysis from "./components/PanelPages/RootCauseAnalysis";
import FeedBackForm from "./components/PanelPages/FeedBackForm";
import NotificationPage from "./components/PanelPages/NotificationPage";
import AwsCredentialsForm from "./components/AwsCredentialsForm";
import { NotificationProvider } from "./components/NotificationContext";
import Profile from "../src/components/PanelPages/Profile";
import {
  NavigationProvider,
  useNavigation,
} from "./components/NavigationContext";
import SavedIncidents from "./components/SavedIncidents";
import ResolvedDetails from "./components/PanelPages/ResolvedDetails";
import ResolvedIncidents from "./components/PanelPages/ResolvedIncidents";
import SharePage from "./components/PanelPages/SharePage";
import ChatScreen from "./components/Chat/Chatbox";
import Settings from "./components/Settings";
import toggle from "./svgs/toggle.svg";
import BetaLanding from "./components/BetaLanding";
import alibaba from "./assets/alibaba.png";
import appdyn from "./assets/appdyn.png";
import blame from "./assets/blame.png";
import cast from "./assets/cast.png";
import digiocean from "./assets/digiocean.png";
import dynt from "./assets/dynt.png";
import fire from "./assets/fire.png";
import googlecloud from "./assets/googlecloud.png";
import graf from "./assets/graf.png";
import hero from "./assets/hero.png";
import ibm from "./assets/ibm.png";
import ji from "./assets/ji.png";
import ops from "./assets/ops.png";
import oracle from "./assets/oracle.png";
import pager from "./assets/pager.png";
import panda from "./assets/panda.png";
import service from "./assets/service.png";
import splu from "./assets/splu.png";
import zab from "./assets/zab.png";
import zen from "./assets/zen.png";
import Pagerduty from "./assets/Pagerduty.png";
import AWS from "./assets/AWS.png";
import Datadog from "./assets/Datadog.png";
import Jira from "./assets/Jira.png";
import Splunk from "./assets/Splunk.png";
import Servicenow from "./assets/Servicenow.png";
import Azure from "./assets/Azure.png";
import Zenduty from "./assets/Zenduty.png";
import FireHydrant from "./assets/FireHydrant.png";
import Blameless from "./assets/BlameLess.png";
import SquadCast from "./assets/SquadCast.png";
import Opsgenie from "./assets/Opsgenie.png";
import BigPanda from "./assets/BigPanda.png";
import NewRelic from "./assets/NewRelic.png";
import Prometheus from "./assets/Prometheus.png";
import Grafana from "./assets/Grafana.png";
import Dynatrace from "./assets/DynaTrace.png";
import AppDynamics from "./assets/AppDynamics.png";
import Zabbix from "./assets/Zabbix.png";
import GoogleCloudPlatform from "./assets/GoogleCloudPlatform.png";
import IBMCloud from "./assets/IBMCloud.png";
import OracleCloudWatch from "./assets/OracleCloudWatch.png";
import AlibabaCloud from "./assets/AlibabaCloud.png";
import DigitalOcean from "./assets/DigitalOcean.png";
import Linode from "./assets/Linode.png";
import Heroku from "./assets/Heroku.png";
import Authentication from "./components/Authentication";
import useServiceAuthStatus from "./Hooks/useServiceAuthStatus";
import LandingPage from "./components/LandingPage";
import { line } from "framer-motion/client";
import HelpPage from "./components/PanelPages/HelpPage";
import ErrorModal from "./ErrorModal";
import ErrorMessage from "./ErrorMessage";
import LoadingSkeleton from "./components/LoadingSkeleton";
import FAQPage from "./components/PanelPages/faq/FAQPage";
import ContactUs from "./components/PanelPages/contact-us/ContactUs";

function AppContent() {
  const location = useLocation();
  const [token, setToken] = useState<string>("");
  const [giveAccess, setGiveAccess] = useState<boolean | null>(null);
  const currentScreen = useSelector(selectCurrentScreen);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [show, setShow] = useState(false);
  const [blur, setBlur] = useState(true);
  const [showBox, setShowBox] = useState(true);
  const allIncidents = useSelector(selectAllIncidents);
  const [showSettings, setShowSettings] = useState(false);
  const [showLanding, setShowLanding] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [hover, setHover] = useState(false);
  const [notification, setNotification] = useState<boolean>(true);
  const [getIncidents, setGetIncidents] = useState<boolean>(true);
  const [integration, setIntegration] = useState<boolean>(true);
  const [prompts, setPrompts] = useState<boolean>(true);
  const [confirm, setConfirm] = useState(false);
  const [confirmLogs, setConfirmLogs] = useState(false);
  const [confirmIntegration, setConfirmIntegration] = useState(false);
  const [showbubble, setShowBubble] = useState<boolean>(true);
  const [jiraId, setJiraId] = useState<string | null>();
  const [getLogs, setGetLogs] = useState<boolean>(true);
  const [profilePic, setProfilePic] = useState("");
  const [isLanding, setIsLanding] = useState<boolean | null>();
  const [authError, setAuthError] = useState<string | null>(null);

  const [showSignUp, setShowSignUp] = useState(true);
  const [user, setUser] = useState<{
    name: string;
    email: string;
    profileImage: string;
  } | null>(null);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const { routeHistory, clearHistory, isHistoryLoaded } = useNavigation();
  const [hasCompletedSetup, setHasCompletedSetup] = useState(false);
  const savedIncidentIds = useSelector(selectSavedIncidentIds);
  const savedTicketIds = useSelector(selectSavedTicketIds);
  const { datadog, pagerDuty, aws, jira, isInitialCheckComplete } =
    useServiceAuthStatus();
  const [companyUser, setCompanyUser] = useState<boolean | null>(null);
  const [selectedOptions, setSelectedOptions] =
    useState<SelectedServices | null>(null);
  const [areSavedIncidentsLoaded, setAreSavedIncidentsLoaded] = useState(false);
  const [areSavedTicketsLoaded, setAreSavedTicketsLoaded] = useState(false);
  const [routeaftermounting, setRouteAfterMounting] = useState<string | null>(
    null
  );
  const [areServicesLoaded, setAreServicesLoaded] = useState(false);
  const [selectedServices, setSelectedServices] = useState<SelectedServices>({
    incident: [],
    monitoring: [],
    cloud: [],
  });
  type ChatMessage = {
    sender: "user" | "assistant" | "system";
    text: string;
    pending?: boolean;
    timestamp?: number;
  };
  const [showChatBox, setShowChatBox] = useState<boolean>(false);
  const [sidebarToggle, setSideBarToggle] = useState<boolean>(true);
  const [message, setMessage] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [textareaHeight, setTextareaHeight] = useState("2.5rem");
  const [userId, setUserId] = useState("");
  const [chatId, setChatId] = useState("");
  const [tour, setTour] = useState<boolean>(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [betaLanding, setBetaLanding] = useState<boolean | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [stagedFiles, setStagedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [startDate, setStartDate] = useState<Date | null>();
  const [period, setPeriod] = useState<number | null>();
  const [jwt, setJwt] = useState<String | null>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const url = "https://api.trailblazerops.com/api/v1";

  const refresh = async () => {
    if (user == null || jwt == null) {
      return;
    }
    const fullUrl = url + `/checkUser?email=${user.email}`;
    try {
      const res = await fetch(fullUrl, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-app-source": "extension",
          Authorization: `Bearer ${jwt}`,
        },
      });
      if (!res.ok) {
        //  setBetaLanding(null);
        setErrorMessage(
          "Looks like you are not registered yet.Please check again after some time"
        );
        return;
      }
      const data = await res.json();
      chrome.storage.local.set({ Access: true });
      if (data.message == "YES") {
        setShowLanding(null);
        setGiveAccess(true);
        // setBetaLanding(false);
        chrome.storage.local.set({
          TrialStartDate: data.userData.trialStartDate,
          TrialPeriodDate: data.userData.trialPeriodDays,
        });
        if (data.userData.trialStartDate) {
          setStartDate(new Date(data.userData.trialStartDate));
        }
        if (data.userData.trialPeriodDays) {
          setPeriod(data.userData.trialPeriodDays);
        }
      } else if (data.message == "NO") {
        chrome.storage.local.set({
          TrialStartDate: data.userData.trialStartDate,
          TrialPeriodDate: data.userData.trialPeriodDays,
        });
        setShowLanding(null);
        setGiveAccess(true);
        //  setBetaLanding(false);
        setStartDate(new Date(data.userData.trialStartDate));
        setPeriod(data.userData.trialPeriodDays);
      }
    } catch (err) {
      // console.error('Network or Fetch Error:', err);
    }
  };
  const checkUser = async () => {
    if (user == null || jwt == null) {
      return;
    }
    const fullUrl = url + `/checkUser?email=${user.email}`;
    try {
      const res = await fetch(fullUrl, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-app-source": "extension",
          Authorization: `Bearer ${jwt}`,
        },
      });

      if (!res.ok) {
        const errorData = await res.json();
        setGiveAccess(false);
        chrome.storage.local.set({ Access: false });
        navigate("/betaLanding");
        return;
      }
      const data = await res.json();
      chrome.storage.local.set({ Access: true });
      if (data.message == "YES") {
        setGiveAccess(true);

        chrome.storage.local.set({
          TrialStartDate: data.userData.trialStartDate,
          TrialPeriodDate: data.userData.trialPeriodDays,
        });
        if (data.userData.trialStartDate) {
          setStartDate(new Date(data.userData.trialStartDate));
        }
        if (data.userData.trialPeriodDays) {
          setPeriod(data.userData.trialPeriodDays);
        }
      } else if (data.message == "NO") {
        chrome.storage.local.set({
          TrialStartDate: data.userData.trialStartDate,
          TrialPeriodDate: data.userData.trialPeriodDays,
        });
        const trialStartDate = new Date(data.userData.trialStartDate);
        const trialPeriodDays = data.userData.trialPeriodDays;
        const now = new Date();
        const trialEndDate = new Date(
          trialStartDate.getTime() + trialPeriodDays * 24 * 60 * 60 * 1000
        );
        const differenceInMs = trialEndDate.getTime() - now.getTime();
        if (differenceInMs <= 0) {
          setGiveAccess(true);
          setErrorModal("Your subscription has been expired");
          return;
        } else {
          setGiveAccess(true);
          setStartDate(new Date(data.userData.trialStartDate));
          setPeriod(data.userData.trialPeriodDays);
        }
      }
    } catch (err) {
      console.error("Network or Fetch Error:", err);
    }
  };

  useEffect(() => {
    if (jwt == null) {
      chrome.storage.local.get("authToken", (res) => {
        if (res.authToken !== undefined) {
          const authData = JSON.parse(res.authToken);
          setJwt(authData.token);
        }
      });
    }

    if (user != null) {
      const email = user.email;
      let f = false;
      let s = "";
      for (let x = 0; x < email.length; x++) {
        if (email[x] == "@") {
          f = true;
        }
        if (f == true) {
          s += email[x];
        }
      }
      if (s == "@trailblazerops.com" || s == "@duneworks.ai") {
        setCompanyUser(true);
      } else {
        setCompanyUser(false);
      }
    }
    chrome.storage.local.get("Access", (res) => {
      if (res.Access == undefined || res.Access == true) {
        if (user != null && jwt != null) {
          if (companyUser != null && companyUser == false) {
            checkUser();
          } else if (companyUser == true) {
            setGiveAccess(true);
          }
        }
      } else {
        setGiveAccess(false);
        navigate("/betaLanding");
      }
    });
  }, [user, jwt, companyUser]);

  const handleFileSelectClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setSelectedFiles((prevFiles) => [
        ...prevFiles,
        ...Array.from(event.target.files!),
      ]);
    }
  };
  const removeFile = (indexToRemove: number) => {
    setSelectedFiles((prevFiles) =>
      prevFiles.filter((_, index) => index !== indexToRemove)
    );
  };

  const handleDragOver = (event: React.DragEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      setSelectedFiles((prevFiles) => [
        ...prevFiles,
        ...Array.from(event.dataTransfer.files),
      ]);
      event.dataTransfer.clearData();
    }
  };

  const formatFileSize = (bytes: number, decimals = 2) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  useEffect(() => {
    const handleStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area === "local" && changes.globalAuthError) {
        const errorMessage = changes.globalAuthError.newValue;
        if (errorMessage) {
          setAuthError(errorMessage);

          setTimeout(() => {
            setAuthError(null);
            chrome.storage.local.remove("globalAuthError");
            navigate("/");
          }, 5000);
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [navigate]);

  useEffect(() => {
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area === "local") {
        if (changes.Step) {
          if (changes.Step.newValue === 4) {
            setBlur(false);
          } else {
            setBlur(true);
          }
        }
        if (changes.hasCompletedSetup?.newValue !== undefined) {
          setHasCompletedSetup(Boolean(changes.hasCompletedSetup.newValue));
        }
        if (changes.jiraId) {
          if (changes.jiraId?.newValue === undefined) {
            setJiraId(null);
          } else {
            setJiraId(changes.jiraId.newValue);
          }
        }

        if (changes.showSignUp) {
          if (changes.showSignUp?.newValue === undefined) {
            setShowSignUp(true);
          } else {
            setShowSignUp(changes.showSignUp.newValue);
          }
        }
        if (changes.serviceTraxAutoSendPrompt?.newValue) {
          navigate("/chat");
        }
        if (changes.autonomousModeEnabled?.newValue == true) {
          handleAutonomous(
            "Duneworks AI please provide me the summary of this page"
          );
        }
      }
    };

    chrome.storage.onChanged.addListener(onStorageChange);

    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, [navigate]);

  useEffect(() => {
    const handleMessage = (message: any) => {
      if (message.type === "navigateToChat") {
        if (message.chatId) {
          setChatId(message.chatId);
        }
        navigate("/chat");
      }
    };

    chrome.runtime.onMessage.addListener(handleMessage);

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [navigate, setChatId]);

  useEffect(() => {
    const newRoute = location.pathname;
    chrome.storage.local.get(["Tour"], (res) => {
      setTour(res.Tour);
    });
    if (newRoute == "/loading") {
      setIsLoading(true);
    } else {
      setIsLoading(false);
    }
    if (newRoute == "/landing") {
      setIsLanding(true);
    } else {
      setIsLanding(false);
    }
    if (newRoute == "/chat") {
      setShowBubble(false);
      if (tour == true) {
        setShow(true);
        setShowSettings(true);
      }
    } else {
      if (newRoute === "/active-incidents") {
        setShowBubble(true);
      } else setShowBubble(false);
    }
  }, [location, tour]);

  useEffect(() => {
    if (
      selectedServices.incident.length > 0 ||
      selectedServices.monitoring.length > 0 ||
      selectedServices.cloud.length > 0
    ) {
      chrome.storage.local.set({ selectedServices });
    }
  }, [selectedServices]);

  useEffect(() => {
    chrome.storage.local.get("selectedServices", (result) => {
      if (result.selectedServices) {
        const validatedServices = {
          incident: result.selectedServices.incident || [],
          monitoring: result.selectedServices.monitoring || [],
          cloud: result.selectedServices.cloud || [],
        };
        setSelectedServices(validatedServices);
      }
      setAreServicesLoaded(true);
    });
  }, []);

  useEffect(() => {
    const textarea = document.getElementById("chat-textarea");
    if (textarea) {
      textarea.style.height = "auto";
      const newHeight = Math.min(textarea.scrollHeight, 150);
      textarea.style.height = `${newHeight}px`;
      setTextareaHeight(`${newHeight}px`);
    }
  }, [message]);

  useEffect(() => {
    chrome.storage.local.get(["savedIncidents"], (result) => {
      if (result.savedIncidents) {
        dispatch(loadSavedIncidents(result.savedIncidents));
      }
      setAreSavedIncidentsLoaded(true);
    });
    chrome.storage.local.get(["savedTickets"], (result) => {
      if (result.savedTickets !== undefined) {
        dispatch(loadSavedTickets(result.savedTickets));
      }
      setAreSavedTicketsLoaded(true);
    });
  }, [dispatch]);

  useEffect(() => {
    if (areSavedIncidentsLoaded) {
      chrome.storage.local.set({ savedIncidents: savedIncidentIds });
    }
  }, [savedIncidentIds, areSavedIncidentsLoaded]);
  useEffect(() => {
    if (areSavedTicketsLoaded) {
      chrome.storage.local.set({ savedTickets: savedTicketIds });
    }
  }, [savedTicketIds, areSavedTicketsLoaded]);

  useEffect(() => {
    if (
      !isHistoryLoaded ||
      hasCompletedSetup == false ||
      !isInitialCheckComplete ||
      !areServicesLoaded
    )
      return;
    const anyDisconnected = [
      ...selectedServices.incident.filter((s) => s.isSelected),
      ...selectedServices.monitoring.filter((s) => s.isSelected),
      ...selectedServices.cloud.filter((s) => s.isSelected),
    ].some((service) => {
      if (service.name === "PagerDuty") return !pagerDuty;
      if (service.name === "DataDog") return !datadog;
      if (service.name === "AWS Cloud") return !aws;
      if (service.name === "Jira") return !jira;
      return false;
    });

    if (anyDisconnected) {
      navigate("/authentication", { replace: false });
    } else {
      const lastValidRoute =
        routeHistory[routeHistory.length - 1] || "/buildsetup";
      if (location.pathname !== lastValidRoute) {
        navigate(lastValidRoute);
      }
    }
  }, [
    pagerDuty,
    datadog,
    aws,
    selectedServices,
    hasCompletedSetup,
    isInitialCheckComplete,
    isHistoryLoaded,
    areServicesLoaded,
  ]);

  useEffect(() => {
    if (pagerDuty == false) return;

    const fetchIncidents = () => {
      chrome.runtime.sendMessage(
        { action: "fetch_incidents", params: {} },
        (response) => {
          if (response) {
            if (response?.success) {
              dispatch(setAllIncidents(response?.data?.incidents || []));
              chrome.storage.local.get(["savedIncidents"], (result) => {
                if (result.savedIncidents) {
                  dispatch(loadSavedIncidents(result.savedIncidents));
                }
              });
            } else {
              if (response.error === "authentication failed.Please try again") {
                chrome.storage.local.set({
                  globalAuthError:
                    "Your session has expired. Please sign in again.",
                });
              }
            }
          }
        }
      );
    };
    fetchIncidents();
    const intervalId = setInterval(fetchIncidents, 2000);
    return () => clearInterval(intervalId);
  }, [pagerDuty]);

  useEffect(() => {
    if (
      giveAccess == null ||
      giveAccess == false ||
      startDate == null ||
      period == null
    )
      return;
    const validationCheck = () => {
      const trialStartDate = startDate;
      const trialPeriodDays = period;
      const now = new Date();
      const trialEndDate = new Date(
        trialStartDate.getTime() + trialPeriodDays * 24 * 60 * 60 * 1000
      );
      const differenceInMs = trialEndDate.getTime() - now.getTime();
      if (differenceInMs <= 0) {
        setErrorModal("Your subscription has been expired");
        return;
      } else {
        const daysLeft = Math.floor(differenceInMs / (1000 * 60 * 60 * 24));
        if (daysLeft === 0) {
          const hours = Math.floor(
            (differenceInMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
          );
          const minutes = Math.floor(
            (differenceInMs % (1000 * 60 * 60)) / (1000 * 60)
          );
          const seconds = Math.floor((differenceInMs % (1000 * 60)) / 1000);
        }
      }
    };
    validationCheck();
    const intervalId = setInterval(validationCheck, 2000);
    return () => clearInterval(intervalId);
  }, [giveAccess, startDate, period]);

  useEffect(() => {
    if (jira == false) return;
    const fetchTickets = () => {
      chrome.runtime.sendMessage(
        { action: "fetch_org_jira_tickets", params: {} },
        (response) => {
          if (response?.success) {
            dispatch(setAllTickets(response?.data || []));
          } else {
            if (response?.error === "authentication failed.Please try again") {
              chrome.storage.local.set({
                globalAuthError:
                  "Your session has expired. Please sign in again.",
              });
            }
          }
        }
      );
    };
    fetchTickets();
    const intervalId = setInterval(fetchTickets, 5 * 60 * 1000);
    return () => clearInterval(intervalId);
  }, [jira]);

  useEffect(() => {
    chrome.storage.local.get(
      [
        "hasCompletedSetup",
        "user",
        "jiraId",
        "authToken",
        "Lock",
        "NewUser",
        "selectedServices",
        "savedIncidents",
        "Landing",
        "Notification",
        "GetLogs",
        "GetIncidents",
        "Integration",
        "Prompts",
        "Tour",
        "Step",
        "access",
        "Subscription",
      ],
      (result) => {
        if (result.user !== undefined) {
          setUser(result.user);
          setShowSignUp(false);
          setShowLanding(false);
        }
        if (result.authToken !== undefined) {
          const authData = JSON.parse(result.authToken);
          setJwt(authData.token);
        }
        if (result.jiraId !== undefined) {
          setJiraId(result.jiraId);
        }
        if (result.access !== undefined) {
          setGiveAccess(result.access);
        }
        if (result.Tour !== undefined) {
          setTour(result.Tour);
        }

        if (result.Step === 4) {
          setBlur(false);
        }
        if (result.Notification === undefined) {
          chrome.storage.local.set({ Notification: true });
          setNotification(true);
        } else if (typeof result.Notification === "boolean") {
          setNotification(result.Notification);
        }

        if (result.GetLogs === undefined) {
          chrome.storage.local.set({ GetLogs: true });
          setGetLogs(true);
        } else if (typeof result.GetLogs === "boolean") {
          setGetLogs(result.GetLogs);
        }

        if (result.GetIncidents === undefined) {
          chrome.storage.local.set({ GetIncidents: true });
          setGetIncidents(true);
        } else if (typeof result.GetIncidents === "boolean") {
          setGetIncidents(result.GetIncidents);
        }
        if (result.Prompts === undefined) {
          chrome.storage.local.set({ Prompts: true });
          setPrompts(true);
        } else if (typeof result.Prompts === "boolean") {
          setPrompts(result.Prompts);
        }
        if (result.Integration === undefined) {
          chrome.storage.local.set({ Integration: true });
          setIntegration(true);
        } else if (typeof result.Integration === "boolean") {
          setIntegration(result.Integration);
        }
        if (result.hasCompletedSetup !== undefined) {
          setHasCompletedSetup(result.hasCompletedSetup);
        } else {
          chrome.storage.local.set({ hasCompletedSetup: false });
        }
        if (result.selectedServices !== undefined) {
          const validatedServices = {
            incident: result.selectedServices.incident || [],
            monitoring: result.selectedServices.monitoring || [],
            cloud: result.selectedServices.cloud || [],
          };
          setSelectedServices(validatedServices);
        }
        if (result.savedIncidents !== undefined) {
          dispatch(loadSavedIncidents(result.savedIncidents));
        }
      }
    );
  }, []);

  useEffect(() => {
    if (giveAccess == true) {
      chrome.storage.local.get(["history"], (result) => {
        if (result.history !== undefined) {
          const cleanedHistory = result.history.filter(
            (route: string) => route !== "/"
          );
          if (cleanedHistory.length >= 1) {
            setRouteAfterMounting(cleanedHistory[cleanedHistory.length - 1]);
            navigate(cleanedHistory[cleanedHistory.length - 1]);
          } else {
            // navigate("/landing");
            navigate("/chat");
          }
        }
      });
    } else {
      chrome.storage.local.get(["history"], (result) => {
        if (result.history !== undefined) {
          const cleanedHistory = result.history.filter(
            (route: string) => route !== "/"
          );
          navigate(cleanedHistory[cleanedHistory.length - 1]);
        }
      });
    }
  }, [giveAccess]);

  const handleNotification = () => {
    setNotification((prev) => {
      const next = !prev;
      chrome.storage.local.set({ Notification: next });
      return next;
    });
  };

  const handleGetIncidents = () => {
    if (getIncidents == true) {
      setConfirm(true);
    } else {
      setGetIncidents((prev) => {
        const next = !prev;
        chrome.storage.local.set({ GetIncidents: next });
        return next;
      });
      if (getLogs == true) {
        setIntegration(true);
        chrome.storage.local.set({ Integration: true });
      }
    }
  };
  const handleGetLogs = () => {
    if (getLogs == true) {
      setConfirmLogs(true);
    } else {
      setGetLogs((prev) => {
        const next = !prev;
        chrome.storage.local.set({ GetLogs: next });
        return next;
      });
      if (getIncidents == true) {
        setIntegration(true);
        chrome.storage.local.set({ Integration: true });
      }
    }
  };

  const handleIntegration = () => {
    if (integration == true) {
      setConfirmIntegration(true);
    } else {
      setIntegration((prev) => {
        const next = !prev;
        chrome.storage.local.set({ Integration: next });

        if (next === false) {
          if (getLogs) {
            handleGetLogs();
          }
          if (getIncidents) {
            handleGetIncidents();
          }
        } else {
          if (!getLogs) {
            handleGetLogs();
          }
          if (!getIncidents) {
            handleGetIncidents();
          }
        }

        return next;
      });
    }
  };

  const handlePrompts = () => {
    setPrompts((prev) => {
      const next = !prev;
      chrome.storage.local.set({ Prompts: next });
      return next;
    });
  };

  const incidentManagementSystem = useMemo(
    () => [
      {
        name: "PagerDuty",
        logo: Pagerduty,
        photo: pager,
        isSelected: false,
        isConnected: pagerDuty,
        homePage: "https://identity.pagerduty.com",
      },
      {
        name: "Jira",
        logo: Jira,
        photo: ji,
        isSelected: false,
        isConnected: jira,
        homePage: "https://id.atlassian.com",
      },
      {
        name: "Servicenow",
        logo: Servicenow,
        photo: service,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.servicenow.com/my-account/sign-in.html",
      },

      {
        name: "Opsgenie",
        logo: Opsgenie,
        photo: ops,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.opsgenie.com/",
      },
      {
        name: "Zenduty",
        logo: Zenduty,
        photo: zen,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.zenduty.com/",
      },
      {
        name: "FireHydrant",
        logo: FireHydrant,
        photo: fire,

        isSelected: false,
        isConnected: false,
        homePage: "https://www.firehydrant.io/",
      },
      {
        name: "Blameless",
        logo: Blameless,
        photo: blame,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.blameless.com/",
      },
      {
        name: "Squadcast",
        logo: SquadCast,
        photo: cast,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.squadcast.com/",
      },
      {
        name: "BigPanda",
        logo: BigPanda,
        photo: panda,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.bigpanda.io/",
      },
    ],
    [pagerDuty]
  );

  const monitoringSystem = useMemo(
    () => [
      {
        name: "DataDog",
        logo: Datadog,
        photo: datadog,
        isSelected: false,
        isConnected: datadog,
        homePage: "https://us5.datadoghq.com/account/login?redirect=f",
      },
      {
        name: "Splunk",
        logo: Splunk,
        photo: splu,
        isSelected: false,
        isConnected: false,
        homePage: "https://login.splunk.com/",
      },
      {
        name: "New Relic",
        logo: NewRelic,

        isSelected: false,
        isConnected: false,
        homePage: "https://newrelic.com/",
      },
      {
        name: "Prometheus",
        logo: Prometheus,

        isSelected: false,
        isConnected: false,
        homePage: "https://prometheus.io/",
      },
      {
        name: "Grafana",
        logo: Grafana,
        photo: graf,
        isSelected: false,
        isConnected: false,
        homePage: "https://grafana.com/",
      },
      {
        name: "Dynatrace",
        logo: Dynatrace,
        photo: dynt,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.dynatrace.com/",
      },
      {
        name: "AppDynamics",
        logo: AppDynamics,
        photo: appdyn,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.appdynamics.com/",
      },
      {
        name: "Zabbix",
        logo: Zabbix,
        photo: zab,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.zabbix.com/",
      },
    ],
    [datadog]
  );

  const cloudServiceProvider = useMemo(
    () => [
      {
        name: "AWS Cloud",
        photo: aws,
        logo: AWS,
        isSelected: false,
        isConnected: aws,
        homePage: "/AWSCredentials",
      },
      {
        name: "Azure Cloud",

        logo: Azure,
        isSelected: false,
        isConnected: false,
        homePage: "https://azure.microsoft.com/en-us/get-started/azure-portal",
      },
      {
        name: "Google Cloud",
        photo: googlecloud,
        logo: GoogleCloudPlatform,
        isSelected: false,
        isConnected: false,
        homePage: "https://console.cloud.google.com/",
      },
      {
        name: "IBM Cloud",
        photo: ibm,
        logo: IBMCloud,
        isSelected: false,
        isConnected: false,
        homePage: "https://cloud.ibm.com/",
      },
      {
        name: "Oracle Cloud",
        photo: oracle,
        logo: OracleCloudWatch,
        isSelected: false,
        isConnected: false,
        homePage: "https://cloud.oracle.com/",
      },
      {
        name: "Alibaba Cloud",
        logo: AlibabaCloud,
        photo: alibaba,
        isSelected: false,
        isConnected: false,
        homePage: "https://www.alibabacloud.com/",
      },
      {
        name: "DigitalOcean",
        logo: DigitalOcean,
        photo: digiocean,
        isSelected: false,
        isConnected: false,
        homePage: "https://cloud.digitalocean.com/login",
      },
      {
        name: "Linode",
        logo: Linode,
        photo: line,
        isSelected: false,
        isConnected: false,
        homePage: "https://login.linode.com/",
      },
      {
        name: "Heroku",
        logo: Heroku,
        photo: hero,
        isSelected: false,
        isConnected: false,
        homePage: "https://id.heroku.com/login",
      },
    ],
    [aws]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleAutonomous = async (msg: string) => {
    const text = msg;

    if (!text) return;
    chrome.runtime.sendMessage(
      {
        type: "chat_create",
      },
      (response) => {
        if (response.success) {
          const newChatId = response.data.chat_id;
          chrome.storage.local.set({ chatId: newChatId }, () => {
            setChatId(newChatId);
            setNewMessage(text);
            navigate("/chat");
          });
        } else {
          if (
            response.error?.toLowerCase() ==
            "authentication required. please log in."
          ) {
            setErrorModal("Your session is expired. Pls Login to continue");
            return;
          }
        }
      }
    );
  };

  const handleSubmit = async () => {
    const text = message.trim();
    const files = [...selectedFiles];

    if (!text && files.length === 0) return;

    chrome.storage.local.get(
      ["chatId", "userId"],
      async (result: { chatId?: string; userId?: string }) => {
        const { chatId = "" } = result;

        if (chatId === "") {
          chrome.runtime.sendMessage(
            {
              type: "chat_create",
            },
            (response) => {
              if (response.success) {
                const newChatId = response.data.chat_id;
                chrome.storage.local.set({ chatId: newChatId }, () => {
                  setChatId(newChatId);
                });
              } else {
                if (
                  response.error?.toLowerCase() ==
                  "authentication required. please log in."
                ) {
                  setErrorModal(
                    "Your session is expired. Pls Login to continue"
                  );
                  return;
                }
              }
            }
          );
        } else {
          setChatId(chatId);
        }
      }
    );
    setNewMessage(text);
    setStagedFiles(files);
    setMessage("");
    setSelectedFiles([]);
    setShowChatBox(false); // Hide the chat input box
    navigate("/chat");
  };

  const handleLogout = () => {
    chrome.runtime.sendMessage({ type: "logout" }, (response) => {
      if (response?.success) {
        setHasCompletedSetup(false);
        setUser(null);
        dispatch(setScreen(5));
        dispatch(setAllIncidents([]));
        localStorage.clear();
        chrome.storage.local.clear();
        clearHistory();
        setShowSignUp(true);
        navigate("/");
        setTimeout(() => window.location.reload(), 100);
      }
    });
  };

  if (showSignUp == false && giveAccess == null) {
    return <LoadingSkeleton />;
  }

  if (showLanding === true && showSignUp == false && giveAccess == true) {
    chrome.storage.local.set({ Tour: true });
    setShowLanding(false);
    navigate("/chat");
  }

  return (
    <>
      <div className="flex h-screen w-screen overflow-hidden bg-[#FAF6F1] text-black ">
        <div className="relative flex-1 flex flex-col overflow-hidden">
          <div className="overflow-hidden flex-1  custom-scrollbar">
            {!showSignUp && <Breadcrumbs />}

            {showSignUp ? (
              <SignUp
                onSignUpComplete={(userData) => {
                  if (userData) {
                    chrome.storage.local.get(
                      ["googleIdToken", "m365AccessToken"],
                      (res) => {
                        if (res.googleIDToken !== undefined)
                          setToken(res.googleIdToken);
                        else if (res.m365AccessToken !== undefined)
                          setToken(res.m365AccessToken);
                      }
                    );
                    chrome.storage.local.get(["userId"], (result) => {
                      if (!result.userId) {
                        const newUuid = crypto.randomUUID();
                        setUserId(newUuid);
                      } else {
                        setUserId(result.userId);
                      }
                    });

                    chrome.storage.local.get(
                      ["googleUserInfo", "m365UserInfo"],
                      (result) => {
                        let res;
                        if (result.googleUserInfo !== undefined)
                          res = JSON.parse(result.googleUserInfo);
                        else if (result.m365UserInfo !== undefined)
                          res = JSON.parse(result.m365UserInfo);

                        setName(res.name);
                        setEmail(res.email);

                        setProfilePic(res.picture || userData.profileImage);
                        chrome.storage.local.set({
                          user: {
                            name: res.name,
                            email: res.email,
                            profileImage: res.picture || userData.profileImage,
                          },
                        });

                        setUser({
                          name: res.name,
                          email: res.email,
                          profileImage: res.picture || userData.profileImage,
                        });

                        setShowSignUp(false);
                      }
                    );
                  }
                }}
              />
            ) : giveAccess == true ? (
              <Routes>
                <Route
                  path="/login-to-services"
                  element={
                    <LoginToServices
                      getDefaultIncidentManagementSystem={() =>
                        incidentManagementSystem
                      }
                      getDefaultMonitoringSystem={() => monitoringSystem}
                      getDefaultCloudServiceProvider={() =>
                        cloudServiceProvider
                      }
                      updateSelectedServices={setSelectedServices}
                      onSetupComplete={(options) => {
                        setSelectedOptions(options);
                      }}
                    />
                  }
                />
                <Route
                  path="/authentication"
                  element={
                    <Authentication
                      getDefaultIncidentManagementSystem={() =>
                        incidentManagementSystem
                      }
                      getDefaultMonitoringSystem={() => monitoringSystem}
                      getDefaultCloudServiceProvider={() =>
                        cloudServiceProvider
                      }
                      selectedServices={selectedServices}
                      globalAuth={{ datadog, pagerDuty, aws, jira }}
                      onEditServices={() => setHasCompletedSetup(false)}
                    />
                  }
                />
                <Route path="/active-incidents" element={<ActiveIncidents />} />
                <Route
                  path="/active-incidents/rootcauseanalysis"
                  element={<RootCauseAnalysis onLogout={handleLogout} />}
                />

                <Route
                  path="/active-incidents/resolved-incidents"
                  element={<ResolvedIncidents />}
                />
                <Route
                  path="/settings"
                  element={
                    <Settings
                      getDefaultIncidentManagementSystem={() =>
                        incidentManagementSystem
                      }
                      getDefaultMonitoringSystem={() => monitoringSystem}
                      getDefaultCloudServiceProvider={() =>
                        cloudServiceProvider
                      }
                    />
                  }
                />
                <Route
                  path="/active-incidents/resolved-incidents/resolved-details"
                  element={<ResolvedDetails />}
                />
                <Route path="/memos" element={<MemoPage />} />
                <Route
                  path="/AWSCredentials"
                  element={<AwsCredentialsForm />}
                />
                {/* <Route path="/loading" element = {<LoadingSkeleton message=""/>}/> */}
                <Route path="/homechatscreen" element={<HomeChatScreen />} />
                <Route path="/notification" element={<NotificationPage />} />
                <Route path="/feedback-form" element={<FeedBackForm />} />
                <Route
                  path="/profile"
                  element={
                    <Profile
                      profileImage={user?.profileImage}
                      username={user?.name}
                      email={user?.email}
                      getDefaultIncidentManagementSystem={() =>
                        incidentManagementSystem
                      }
                      getDefaultMonitoringSystem={() => monitoringSystem}
                      getDefaultCloudServiceProvider={() =>
                        cloudServiceProvider
                      }
                      onLogout={handleLogout}
                    />
                  }
                />
                <Route path="/saved-incidents" element={<SavedIncidents />} />
                <Route path="/share" element={<SharePage />} />

                <Route path="/help" element={<HelpPage />} />
                <Route
                  path="/chat"
                  element={
                    <ChatScreen
                      userId={userId}
                      chatId={chatId}
                      newMessage={newMessage}
                      filesToSend={stagedFiles}
                      onMessageHandled={() => setNewMessage("")}
                      onFilesHandled={() => setStagedFiles([])}
                      onChatIdChange={setChatId}
                      onNewMessage={setNewMessage}
                      onLogout={handleLogout}
                    />
                  }
                />
                <Route path="/loading" element={<LoadingSkeleton />} />
                <Route path="/homechat" element={<HomeChatScreen />} />
                <Route path="/newmemo" element={<NewMemo />} />
                <Route
                  path="/landing"
                  element={
                    <LandingPage
                      onLoginClick={() => {
                        setTour(true);
                        // chrome.storage.local.set({ Tour: true });
                        chrome.storage.local.set({ Step: 1 });
                        setShowLanding(false);
                        navigate("/authentication");
                      }}
                      onTryFreeClick={() => {
                        setShowLanding(false);
                      }}
                    />
                  }
                />

                <Route path="/" element={<HomeChatScreen />} />
                <Route
                  path="faq"
                  element={<FAQPage sidebarToggle={sidebarToggle} />}
                />
                <Route
                  path="contact"
                  element={<ContactUs sidebarToggle={sidebarToggle} />}
                />
              </Routes>
            ) : giveAccess == false ? (
              <Routes>
                <Route
                  path="/betaLanding"
                  element={<BetaLanding onRefresh={refresh} />}
                />
                <Route
                  path="*"
                  element={<Navigate to="/betaLanding" replace />}
                />
              </Routes>
            ) : null}

            {user &&
              giveAccess == true &&
              isLanding == false &&
              showChatBox && (
                <div
                  className="
                absolute
                bottom-1
                left-0
                h-12
                flex ml-2
                w-[calc(100%-10px)]
                items-center
                justify-between
                p-2
                rounded-lg
                border border-[#353B52]
                bg-[#FCFBFA]
                z-100
              "
                >
                  <img
                    src={cross}
                    className="absolute top-4 -right-1 h-8 transform -translate-y-full translate-x-1 cursor-pointer"
                    onClick={() => {
                      setShowChatBox(false);
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Type a message..."
                    className="flex-1 h-full w-full bg-[#FCFBFA] text-[14px] text-[#1D1B19] font-sofia placeholder-gray-300 focus:outline-none"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && message.trim()) {
                        e.preventDefault();
                        handleSubmit();
                      }
                    }}
                  />
                  <div
                    // className="flex gap-3 items-center"
                    className={`chat-touch-button flex gap-3inline-flex h-9 min-w-[25px] items-center justify-center rounded-lg px-2.5 text-white transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c2a4e] ${
                      message.trim()
                        ? "bg-[#051c36] shadow-[0_10px_22px_rgba(5,28,54,0.35)] hover:bg-[#0c2a4e] hover:shadow-[0_12px_26px_rgba(5,28,54,0.45)] hover:scale-[1.01]"
                        : "bg-[#d5c8b8]/80"
                    }`}
                  >
                    <img
                      src={message.trim() ? ChatButtonOnSvg : ChatButtonOffSvg}
                      className={`cursor-pointer h-8 w-8`}
                      onClick={() => {
                        if (message.trim()) handleSubmit();
                      }}
                    />
                  </div>
                </div>
              )}
          </div>

          {user && giveAccess == true && isLanding == false && !isLoading && (
            <>
              <button
                onClick={() => {
                  if (sidebarToggle) setSideBarToggle(false);
                  else setSideBarToggle(true);
                }}
                className="fixed top-2 right-1 z-50 bg-transparent w-12 p-3  rounded-lg shadow-md hover:cursor-pointer hover:shadow-lg"
              >
                <img src={toggle} />
              </button>
            </>
          )}
        </div>

        {user && giveAccess == true && isLanding == false && !isLoading && (
          <div
            className={`flex flex-col mt-13 transition-all duration-300 ease-in-out ${
              sidebarToggle ? "mr-1 ml-1 opacity-100" : "mr-0 ml-0 opacity-0"
            }`}
          >
            <div
              className={`h-full bg-[#FDFAF7] broder border-[#E5DDD3] rounded-t-lg rounded-b-lg mb-2 overflow-hidden transition-all duration-300 ease-in-out ${
                sidebarToggle ? "w-12 p-1 opacity-100" : "w-0 p-0 opacity-0"
              }`}
            >
              <SideBar
                profileImage={user.profileImage}
                showProfileDropdown={showProfileDropdown}
                onLogout={handleLogout}
              />
            </div>
          </div>
        )}
        <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 7px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }
        .custom-scrollbar { scrollbar-width: none; scrollbar-color: #353B52 #23243A; }
        .prose-invert h1, .prose-invert h2, .prose-invert h3 { color: #E6E6E6; }
        .prose-invert p { margin: 0.5em 0; }
        .bot-message-action-group { position: relative; }
        .bot-actions-row { pointer-events: auto; }
        .bot-message-action-group .bot-actions-row {
          opacity: 0;
          transition: opacity 0.2s;
        }
        .bot-message-action-group:hover .bot-actions-row,
        .bot-message-action-group:focus-within .bot-actions-row {
          opacity: 1;
        }
      `}</style>
      </div>
      {errorModal && <ErrorModal message={errorModal} onClose={handleLogout} />}
      {errorMessage && (
        <ErrorMessage
          message={errorMessage}
          onClose={() => {
            setErrorMessage(null);
          }}
        />
      )}
      {user &&
        giveAccess == true &&
        isLanding == false &&
        !showChatBox &&
        showbubble && (
          <img
            src={chatIcon}
            className="fixed bottom-0 left-0 h-15 z-150 hover:cursor-pointer rounded-full"
            onClick={() => {
              setShowChatBox(!showChatBox);
            }}
          />
        )}
    </>
  );
}

function App() {
  return (
    <NotificationProvider>
      <Router>
        <NavigationProvider>
          <AppContent />
        </NavigationProvider>
      </Router>
    </NotificationProvider>
  );
}

export default App;
