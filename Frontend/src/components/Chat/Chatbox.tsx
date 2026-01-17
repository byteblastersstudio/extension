import React, {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  useCallback,
} from "react";
import {
  Loader,
  Copy,
  ThumbsDown,
  ThumbsUp,
  Clock,
  X,
  Search,
  Star,
  MoreHorizontal,
  ArrowDown
} from "lucide-react";
import MarkdownPreview from "@uiw/react-markdown-preview";
import MarkdownAccordion from "../MarkdownAccordion";
import { motion } from "framer-motion";
import ErrorModal from "../../ErrorModal";
import LogoSvg from "../../svgs/Logo.svg";
import AddChatSvg from "../../svgs/addChat.svg";
import HistorySvg from "../../svgs/history.svg";
import ConnectTools from "../../svgs/connectTools.svg";
import SyncLatestData from "../../svgs/syncLatestData.svg";
import GenerateInsight from "../../svgs/generateInsight.svg";
import CreateAutomation from "../../svgs/createAutomation.svg";
import RenameChatSvg from "../../svgs/rename.svg";
import DeleteChatSvg from "../../svgs/delete.svg";
import { TabView, TabPanel, TabViewTabChangeEvent } from "primereact/tabview";
import { useAttachments } from "../../Hooks/useAttachments";
import { useTokenCount } from "../../Hooks/useTokenCount";
import { ChatFooter } from "./ChatFooter/ChatFooter";
import { RotateCcw } from "lucide-react";
import { Chat , ChatScreenProps ,ChatMessage } from "../../store/interfaces";
import {chatmethods } from "./Functions";
import './miscllaneous.css'
import downArrow from "../../svgs/solar_arrow-down-linear (1).svg"
const MAX_TOKENS = 8000;
const CHAT_HISTORY_PAGE_SIZE = 10;

const AssistantBadge = () => (
  <div className="h-8 w-8 overflow-hidden rounded-full border border-[#eadfce] shadow-sm">
    <img src={LogoSvg} alt="Assistant" className="h-full w-full object-cover" />
  </div>
);

const ChatScreen: React.FC<ChatScreenProps> = ({
  chatId,
  newMessage,
  filesToSend,
  onFilesHandled,
  onMessageHandled,
  onChatIdChange,
  onNewMessage,
  onLogout,
}) => {
  const methods = new chatmethods();
  const chatBodyRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const expertiseMenuRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [tour, setTour] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [newChat, setNewChat] = useState(false);
  const [hasFetchedHistory, setHasFetchedHistory] = useState(false);
  const [sideBar, setsideBar] = useState(false);
  const [chattitle, setchattitle] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const [feedbackStatus, setFeedbackStatus] = useState<
    Map<string, "like" | "dislike">
  >(new Map());
  const [feedbackAnim, setFeedbackAnim] = useState<
    Map<string, "like" | "dislike">
  >(new Map());
  const [copyStatus, setCopyStatus] = useState<Map<string | undefined, "copy">>(
    new Map()
  );
  const [jwt, setJwt] = useState<string | null>(null);
  const [composerValue, setComposerValue] = useState("");
  const [composerHasFocus, setComposerHasFocus] = useState(false);
  const {
    attachments,
    readyAttachments,
    isDragActive,
    liveRegionRef,
    addFiles,
    removeAttachment,
    clearAttachments,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useAttachments();

  const [outboundAttachments, setOutboundAttachments] = useState<File[]>([]);
  const tokenInfo = useTokenCount({
    composerText: composerValue,
    attachments,
    maxTokens: MAX_TOKENS,
  });
  const hasPendingAttachments = attachments.some(
    (attachment) => attachment.status === "pending"
  );
  const expertiseLevels = ["Beginner", "Intermediate", "Advanced"];
  const [expertiseLevel, setExpertiseLevel] = useState("Advanced");
  const [isExpertiseMenuOpen, setIsExpertiseMenuOpen] = useState(false);
  const [showScrollDownButton, setShowScrollDownButton] = useState(false);
  useEffect(() => {
    if (isProcessingRef.current) {
      setIsLoading(true);
      setThinking(true);
    }
  }, [chatId]);

  const [name, setName] = useState("");
  const [prompts, setPrompts] = useState<boolean | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [serviceTraxPromptProcessed, setServiceTraxPromptProcessed] =
    useState(false);
  const [jiraPromptProcessed, setJiraPromptProcessed] = useState(false);
  const [pagerdutyPromptProcessed, setPagerdutyPromptProcessed] =
    useState(false);
  const [serviceTraxTicketContext, setServiceTraxTicketContext] =
    useState<any>(null);

  const [processedMessages, setProcessedMessages] = useState<Set<string>>(
    new Set()
  );

  const lastProcessedMessageRef = useRef<string>("");
  const isProcessingRef = useRef<boolean>(false);
  const historyFetchedForChatRef = useRef<string>("");

const handleChatScroll = () => {
  if (!chatBodyRef.current) return;
  
  const { scrollTop, scrollHeight, clientHeight } = chatBodyRef.current;
  
  // Check if the user is more than 100px away from the bottom
  const isUserScrolledUp = scrollHeight - scrollTop - clientHeight > 100;
  
  setShowScrollDownButton(isUserScrolledUp);
};

const scrollToBottomSmooth = () => {
  chatBodyRef.current?.scrollTo({
    top: chatBodyRef.current.scrollHeight,
    behavior: "smooth",
  });
};

  useEffect(() => {
    if (!composerRef.current) return;
    const textarea = composerRef.current;
    textarea.style.height = "auto";
    const nextHeight = Math.min(textarea.scrollHeight, 160);
    textarea.style.height = `${nextHeight}px`;
  }, [composerValue]);



  const scrollChatToBottom = useCallback(() => {
    if (!chatBodyRef.current) return;
    chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
  }, []);

  const triggerPageActivationIndicator = useCallback(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
      return;
    }

    chrome.runtime.sendMessage(
      { type: "TRIGGER_PAGE_ACTIVATION_INDICATOR" },
      () => {
        const error = chrome.runtime.lastError;
        if (error) {
          console.debug(
            "Unable to trigger page activation indicator via background:",
            error.message
          );
        }
      }
    );
  }, []);

  const updateFooterGuard = useCallback(() => {
    const footerHeight = footerRef.current?.offsetHeight ?? 0;
    const guardValue = Math.floor(footerHeight * 0.25);
    if (chatBodyRef.current) {
      chatBodyRef.current.style.setProperty(
        "--chat-footer-guard",
        `${guardValue}px`
      );
    }
    scrollChatToBottom();
  }, [scrollChatToBottom]);

  useLayoutEffect(() => {
    updateFooterGuard();
    const handleResize = () => updateFooterGuard();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [updateFooterGuard]);

  useEffect(() => {
    if (!footerRef.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => updateFooterGuard());
    observer.observe(footerRef.current);
    return () => observer.disconnect();
  }, [updateFooterGuard]);

  useEffect(() => {
    chrome.storage.local.get(
      [
        "chatId",
        "history",
        "user",
        "Prompts",
        "serviceTraxAutoSendPrompt",
        "serviceTraxTicketContext",
        "jiraAutoSendPrompt",
        "jiraTicketContext",
        "pagerdutyAutoSendPrompt",
        "pagerdutyIncidentContext",
      ],
      (res) => {
        if (res.chatId !== undefined) {
          onChatIdChange(res.chatId);
        } else {
          setNewChat(true);
          setHasFetchedHistory(true);
        }
        if (res.Prompts == false) {
          setPrompts(false);
        } else {
          setPrompts(true);
        }
        if (res.user !== undefined) {
          const fullName = res.user.name;
          if (fullName) {
            const firstName = fullName.trim().split(" ")[0];
            setName(firstName);
          }
        }

        if (res.serviceTraxAutoSendPrompt && !serviceTraxPromptProcessed) {
          if (res.serviceTraxTicketContext) {
            setServiceTraxTicketContext(res.serviceTraxTicketContext);
          }

          setHistory([]);
          setIsLoading(true);
          setHasFetchedHistory(true);
          setNewChat(false);

          setTimeout(() => {
            onNewMessage(res.serviceTraxAutoSendPrompt);
            setServiceTraxPromptProcessed(true);
            chrome.storage.local.remove([
              "serviceTraxAutoSendPrompt",
              "serviceTraxTicketContext",
            ]);
          }, 500);
        }

        if (res.jiraAutoSendPrompt && !jiraPromptProcessed) {
          if (res.jiraTicketContext) {
            setServiceTraxTicketContext(res.jiraTicketContext);
          }

          setHistory([]);
          setIsLoading(true);
          setHasFetchedHistory(true);
          setNewChat(false);

          setTimeout(() => {
            onNewMessage(res.jiraAutoSendPrompt);
            setJiraPromptProcessed(true);
            chrome.storage.local.remove([
              "jiraAutoSendPrompt",
              "jiraTicketContext",
            ]);
          }, 500);
        }
        if (res.pagerdutyAutoSendPrompt && !pagerdutyPromptProcessed) {
          if (res.pagerdutyIncidentContext) {
            setServiceTraxTicketContext(res.pagerdutyIncidentContext);
          }

          setHistory([]);
          setIsLoading(true);
          setHasFetchedHistory(true);
          setNewChat(false);

          setTimeout(() => {
            onNewMessage(res.pagerdutyAutoSendPrompt);
            setPagerdutyPromptProcessed(true);
            chrome.storage.local.remove([
              "pagerdutyAutoSendPrompt",
              "pagerdutyIncidentContext",
            ]);
          }, 500);
        }
      }
    );
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area === "local") {
        if(changes.Prompts){
        setPrompts(changes.Prompts.newValue as boolean);
        }
        else if(changes.serviceTraxAutoSendPrompt){
          const prompt = changes.serviceTraxAutoSendPrompt.newValue;

              if (prompt && !serviceTraxPromptProcessed) {
          chrome.storage.local.get(
            ["serviceTraxTicketContext"],
            (contextRes) => {
              if (contextRes.serviceTraxTicketContext) {
                setServiceTraxTicketContext(
                  contextRes.serviceTraxTicketContext
                );
              }

              setHistory([
                { sender: "user", text: prompt, timestamp: Date.now() },
              ]);
              setIsLoading(true);
              setHasFetchedHistory(true);
              setNewChat(false);

              setTimeout(() => {
                onNewMessage(prompt);
                setServiceTraxPromptProcessed(true);
                chrome.storage.local.remove([
                  "serviceTraxAutoSendPrompt",
                  "serviceTraxTicketContext",
                ]);
              }, 500);
            }
          );
              }
        }
        
        else if(changes.chatId) {
           const newChatId = changes.chatId.newValue;
        const oldChatId = changes.chatId.oldValue;
        if (newChatId && newChatId !== oldChatId) {
          setHistory([]);
          setHasFetchedHistory(false);
          onChatIdChange(newChatId);
          chrome.storage.local.get(["autonomousModeEnabled"], (res) => {
            if (res.autonomousModeEnabled) {
              setchattitle(null);
            }
          });
          setProcessedMessages(new Set());
          lastProcessedMessageRef.current = "";
          isProcessingRef.current = false;
          historyFetchedForChatRef.current = "";

          chrome.storage.local.get(
            [
              "serviceTraxAutoSendPrompt",
              "jiraAutoSendPrompt",
              "pagerdutyAutoSendPrompt",
            ],
            (res) => {
              if (res.serviceTraxAutoSendPrompt) {
                setServiceTraxPromptProcessed(false);
                setHasFetchedHistory(false);
                setHistory([]);
                setNewChat(false);
              }
              if (res.jiraAutoSendPrompt) {
                setJiraPromptProcessed(false);
                setHasFetchedHistory(false);
                setHistory([]);
                setNewChat(false);
              }
              if (res.pagerdutyAutoSendPrompt) {
                setPagerdutyPromptProcessed(false);
                setHasFetchedHistory(false);
                setHistory([]);
                setNewChat(false);
              }
            }
          );
           }
        }
      }
    };
    chrome.storage.onChanged.addListener(onStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, [serviceTraxPromptProcessed,jiraPromptProcessed, pagerdutyPromptProcessed,]);

 

  const heroActions = [
    {
      id: 1,
      label: "Analyze this page.",
      Icon: GenerateInsight,
    },
    { id: 2, label: "What can you do?", Icon: ConnectTools },
    {
      id: 3,
      label: "Find root causes.",
      Icon: SyncLatestData,
    },
    {
      id: 4,
      label: "Summarize these logs.",
      Icon: CreateAutomation,
    },
  ];

  const heroActionsDisabled = prompts === false;

  const handleHeroAction = async (text: string) => {
    if (heroActionsDisabled) return;
    newid();
    onNewMessage(text);
    setHasFetchedHistory(true);
  };

  useEffect(() => {
    if (hasFetchedHistory == false) return;
    if (history.length === 0 && newMessage.length === 0) {
      setNewChat(true);
    } else if (history.length !== 0) {
      setNewChat(false);
    }

    scrollChatToBottom();
  }, [history,hasFetchedHistory,isLoading,newMessage.length,scrollChatToBottom,]);
 
  const newid = async (): Promise<string | null> => {
    try {
      const response = await methods.sendMessage({ type: "chat_create" });
      if (response.success && response.data?.chat_id) {
        const newChatId = response.data.chat_id;
        chrome.storage.local.set({ chatId: newChatId });
        onChatIdChange(newChatId);
        setNewChat(true);
        return newChatId;
      } else {
        if (
          response.error?.toLowerCase() ==
          "authentication required. please log in."
        ) {
          setErrorMessage("Your session is expired. Pls Login to continue");
          return null;
        }
        throw new Error(response.error || "Could not create chat ID.");
      }
    } catch (error) {
      if (
        (error as Error).message.toLowerCase() ==
        "authentication required. please log in."
      ) {
        setErrorMessage("Your session has been expired. Pls Login to continue");
        return null;
      }
      setHistory([
        {
          sender: "assistant",
          text: `Error creating new chat: ${(error as Error).message}`,
          error: true,
        },
      ]);
      return null;
    }
  };

  const triggers = ["store and analyse these incident or ticket details for future reference",];
  const serviceTax = ["help me resolve this issue"];

  useEffect(() => {
    if (thinking || isProcessingRef.current) {
      return;
    }
    if (chatId === "") return;
    if (historyFetchedForChatRef.current === chatId && hasFetchedHistory) {
      return;
    }
    let cancelled = false;

    const fetchHistory = async () => {
      setIsLoading(true);
      try {
        const response = await methods.sendMessage({
          type: "chat_messages",
          chatId: chatId,
        });

        if (cancelled) return;

        if (response.success) {
          const histData = response.data;
          const fetched: ChatMessage[] = (histData.messages || []).map(
            (m: any) => ({
              sender: m.role === "user" ? "user" : "assistant",
              text: methods.decodeUtfEmojis(m.content),
              attachment_filenames: m.attachment_filenames,
              timestamp: m.timestamp
                ? new Date(m.timestamp).getTime()
                : undefined,
              message_id: m.message_id,
              error: false,
            })
          );

          const cleanedHistory = () => {
            const newArray = [];

            for (let i = 0; i < fetched.length; i++) {
              const item = fetched[i];
              const text = item.text?.toLowerCase() || "";
              if (
                item.sender === "user" &&
                serviceTax.some((ind) => text.includes(ind)) == true
              ) {
                continue;
              } else if (
                item.sender === "user" &&
                triggers.some((trigger) => text.includes(trigger))
              ) {
                i++;
                const next = fetched[i + 1];
                if (next && next.sender === "assistant") {
                  i++;
                }
              } else {
                newArray.push(item);
              }
            }
            return newArray;
          };

          const scrubbed = cleanedHistory();

          setHistory((prev) => {
            const hasPending = prev.some((m) => m.pending);
            if (hasPending) {
              return prev;
            }
            return scrubbed;
          });
          setHasFetchedHistory(true);
          historyFetchedForChatRef.current = chatId;
        } else {
          if (
            response.error?.toLowerCase() ==
            "authentication required. please log in."
          ) {
            setErrorMessage("Your session is expired. Pls Login to continue");
            return;
          }
          throw new Error(response.error || "Failed to fetch history.");
        }
      } catch (err) {
        if (
          (err as Error).message.toLowerCase() ==
          "authentication required. please log in."
        ) {
          setErrorMessage(
            "Your session has been expired. Pls Login to continue"
          );
          return;
        }
        if (!cancelled) {
          setHistory([
            { sender: "assistant", text: (err as Error).message, error: true },
          ]);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchHistory();

    return () => {
      cancelled = true;
    };
  }, [chatId]);

  useEffect(() => {
    const activeAttachments =
      outboundAttachments.length > 0
        ? outboundAttachments
        : (filesToSend ?? []);

    if (
      (!newMessage && activeAttachments.length === 0) ||
      !hasFetchedHistory ||
      chatId === ""
    ) {
      return;
    }

    if (isProcessingRef.current) {
      return;
    }

    const attachmentsKey = activeAttachments
      .map((file) => `${file.name}-${file.size}`)
      .join("|");
    const messageKey = `${chatId}-${newMessage || ""}-${attachmentsKey}`;

    if (lastProcessedMessageRef.current === messageKey) {
      return;
    }
    const messageToSend = newMessage;
    const filesToSendCopy =
      activeAttachments.length > 0 ? [...activeAttachments] : [];

    // Mark as processing and record this message
    isProcessingRef.current = true;
    lastProcessedMessageRef.current = messageKey;

    let cancelled = false;
    const sendChatMessage = async () => {
      setIsLoading(true);
      setThinking(true);
      setNewChat(false);
      const attachedFilenames =
        filesToSendCopy.length > 0
          ? filesToSendCopy.map((file) => file.name)
          : undefined;
      const p = messageToSend.toLowerCase();
      const summaryMsg =
        "Duneworks AI please provide me the summary of this page";
      if (
        serviceTax.some((ind) => p.includes(ind)) == false &&
        messageToSend !== summaryMsg // Add this check
      ) {
        const userMsg: ChatMessage = {
          sender: "user",
          text: messageToSend,
          attachment_filenames: attachedFilenames,
          pending: true,
          timestamp: Date.now(),
        };
        setHistory((prev) => [...prev, userMsg]);
      }

      try {
        const serializableFiles =
          filesToSendCopy.length > 0
            ? await methods.serializeFilesForMessage(filesToSendCopy)
            : [];
        // Check if we have ServiceTrax ticket context to send
        const messagePayload: any = {
          type: "chat",
          chatId: chatId,
          message: messageToSend,
          files: serializableFiles,
        };
        // If we have ticket context, add it to the payload
        if (serviceTraxTicketContext) {
          messagePayload.context = serviceTraxTicketContext;
          // Clear the context after using it once
          setServiceTraxTicketContext(null);
        }

        const response = await methods.sendMessage(messagePayload);

        if (response.success) {
          if (
            messageToSend ==
            "Duneworks AI please provide me the summary of this page"
          ) {
            chrome.storage.local.set({ autonomousModeEnabled: false });
          }
          const reply = methods.extractAnswer(response.answer || "No response");
          // const reply = extractAnswer(mockResponse.answer || "No response");
          const msgId = response.message_id;
          if (!cancelled) {
            setHistory((prev) => {
              const cleared = prev.map((m) =>
                m.pending ? { ...m, pending: false } : m
              );
              return [
                ...cleared,
                {
                  sender: "assistant",
                  text: reply,
                  timestamp: Date.now(),
                  pending: false,
                  message_id: msgId,
                },
              ];
            });
          }
        } else {
          if (
            response.error?.toLowerCase() ==
            "authentication required. please log in."
          ) {
            setErrorMessage("Your session is expired. Pls Login to continue");
            setThinking(false);
            setIsLoading(false);
            isProcessingRef.current = false;
            return;
          }
          throw new Error(
            response.error || "Failed to get a response from the assistant."
          );
        }
      } catch (err) {
        if (
          (err as Error).message.toLowerCase() ==
          "authentication required. please log in."
        ) {
          setErrorMessage(
            "Your session has been expired. Pls Login to continue"
          );
          setThinking(false);
          setIsLoading(false);
          isProcessingRef.current = false;
          return;
        }
        if (cancelled) return;
        setHistory((prev) => {
          const cleared = prev.map((m) =>
            m.pending ? { ...m, pending: false } : m
          );
          return [
            ...cleared,
            {
              sender: "assistant",
              text: (err as Error).message || "Error",
              error: true,
              timestamp: Date.now(),
              pending: false,
            },
          ];
        });
      } finally {
        isProcessingRef.current = false;
        if (cancelled == false) {
          setThinking(false);
          setIsLoading(false);
          // Clear message and files AFTER response
          onMessageHandled();
          onFilesHandled();
          setOutboundAttachments([]);
          // Reset to allow sending the same message again
          lastProcessedMessageRef.current = "";
        }
      }
    };

    sendChatMessage();

    return () => {
      cancelled = true;
      onMessageHandled();
      isProcessingRef.current = false;
      lastProcessedMessageRef.current = ""; // Allow same message to be sent again
    };
  }, [newMessage, hasFetchedHistory, filesToSend, outboundAttachments]);

  const [sideBarChats, setSideBarChats] = useState<Chat[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);
  const historyScrollRef = useRef<HTMLDivElement | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [hasMoreChats, setHasMoreChats] = useState(true);
  const [isFetchingNextChats, setIsFetchingNextChats] = useState(false);
  const [totalChatCount, setTotalChatCount] = useState(0);
  const [favoriteChatIds, setFavoriteChatIds] = useState<Set<string>>(
    new Set()
  );
  const [activeHistoryTab, setActiveHistoryTab] = useState(0);
  const [allHistorySearch, setAllHistorySearch] = useState("");
  const [favoritesHistorySearch, setFavoritesHistorySearch] = useState("");
  const [historyMenuState, setHistoryMenuState] = useState<{
    chatId: string | null;
    placement: "above" | "below";
  }>({ chatId: null, placement: "below" });
  const [showRenameDialog, setShowRenameDialog] = useState(false);
  const [selectedChatForRename, setSelectedChatForRename] =
    useState<Chat | null>(null);
  const [renameInputValue, setRenameInputValue] = useState("");

  const adjustHistoryScrollAfterFetch = useCallback(() => {
    const scrollEl = historyScrollRef.current;
    if (!scrollEl) return;

    const safeGap = 180;
    const targetScrollTop = Math.max(0, scrollEl.scrollTop - safeGap);
    scrollEl.scrollTop = targetScrollTop;
  }, [historyScrollRef]);

  const scheduleHistoryScrollAdjustment = useCallback(() => {
    if (typeof window === "undefined") {
      adjustHistoryScrollAfterFetch();
      return;
    }

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        adjustHistoryScrollAfterFetch();
      });
    });
  }, [adjustHistoryScrollAfterFetch]);

  const handleChats = async (pageToFetch: number = 1) => {
    const isFirstPage = pageToFetch === 1;

    if (!isFirstPage && pageToFetch <= historyPage) {
      return;
    }

    const scrollEl = historyScrollRef.current;
    const wasNearBottom = scrollEl
      ? scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight < 120
      : false;
    const shouldAdjustScroll = !isFirstPage && wasNearBottom;

    if (isFirstPage) {
      setLoadingChats(true);
    } else {
      if (!hasMoreChats || isFetchingNextChats) {
        return;
      }
      setIsFetchingNextChats(true);
    }
    try {
      const response = await methods.sendMessage({
        type: "chat_history",
        request: { page: pageToFetch, pageSize: CHAT_HISTORY_PAGE_SIZE },
      });

      if (response.success && response.data) {
        const payload: any = response.data;
        const normalized = Array.isArray(payload)
          ? {
              chats: payload,
              page: pageToFetch,
              page_size: CHAT_HISTORY_PAGE_SIZE,
              total_chats: payload.length,
              total_pages: payload.length
                ? Math.ceil(payload.length / CHAT_HISTORY_PAGE_SIZE)
                : 0,
            }
          : payload;

        const fetchedChats: Chat[] = (normalized?.chats || []).map(
          (item: any) => ({
            CHATID: item.chat_id,
            message: item.chat_name,
            source: item.source,
            created_at: item.created_at,
          })
        );

        setSideBarChats((prev) => {
          if (isFirstPage) {
            return fetchedChats;
          }

          const existingIds = new Set(prev.map((chat) => chat.CHATID));
          const merged = [...prev];
          fetchedChats.forEach((chat) => {
            if (!existingIds.has(chat.CHATID)) {
              merged.push(chat);
            }
          });
          return merged;
        });

        const parsedTotalChats = Number(normalized?.total_chats);
        const totalChatsFromApi = Number.isFinite(parsedTotalChats)
          ? parsedTotalChats
          : isFirstPage
            ? fetchedChats.length
            : totalChatCount;
        setTotalChatCount(totalChatsFromApi);

        const parsedPageSize = Number(normalized?.page_size);
        const pageSizeFromApi = Number.isFinite(parsedPageSize)
          ? parsedPageSize
          : CHAT_HISTORY_PAGE_SIZE;
        const parsedTotalPages = Number(normalized?.total_pages);
        const totalPagesFromApi = Number.isFinite(parsedTotalPages)
          ? parsedTotalPages
          : totalChatsFromApi > 0
            ? Math.ceil(totalChatsFromApi / pageSizeFromApi)
            : 0;
        const parsedPage = Number(normalized?.page);
        const pageFromApi = Number.isFinite(parsedPage) ? parsedPage : null;
        const effectivePage = Math.max(pageToFetch, pageFromApi ?? pageToFetch);
        setHistoryPage(effectivePage);
        const hasNextPage =
          totalPagesFromApi > 0
            ? effectivePage < totalPagesFromApi
            : fetchedChats.length === pageSizeFromApi;
        setHasMoreChats(hasNextPage);

        if (shouldAdjustScroll) {
          scheduleHistoryScrollAdjustment();
        }
      } else {
        if (
          response.error?.toLowerCase() ==
          "authentication required. please log in."
        ) {
          setErrorMessage("Your session is expired. Pls Login to continue");
          return;
        }
        throw new Error(response.error || "Network response was not ok.");
      }
    } catch (err) {
      if (
        (err as Error).message.toLowerCase() ==
        "authentication required. please log in."
      ) {
        setErrorMessage("Your session has been expired. Pls Login to continue");
        return;
      }
    } finally {
      if (isFirstPage) {
        setLoadingChats(false);
      } else {
        setIsFetchingNextChats(false);
      }
    }
  };

  
  const deleteChat = async (targetChatId: string) => {
    try {
      const response = await methods.sendMessage({
        type: "chat_delete",
        chatId: targetChatId,
      });
      if (response.success) {
        setSideBarChats((prev) =>
          prev.filter((chat) => chat.CHATID !== targetChatId)
        );
        setTotalChatCount((prev) => (prev > 0 ? prev - 1 : 0));
      }
    } catch (err) {
      if (
        (err as Error).message.toLowerCase() ==
        "authentication required. please log in."
      ) {
        setErrorMessage("Your session has been expired. Pls Login to continue");
        return;
      }
    }
  };

  const renameChat = async (targetChatId: string, newName: string) => {
    try {
      const response = await methods.sendMessage({
        type: "chat_rename",
        chatId: targetChatId,
        request: { newTitle: newName },
      });
      if (response.success) {
        setSideBarChats((prev) =>
          prev.map((chat) =>
            chat.CHATID === targetChatId ? { ...chat, message: newName } : chat
          )
        );
      }
    } catch (err) {
      console.error("Failed to rename chat:", err);
      if (
        (err as Error).message.toLowerCase() ==
        "authentication required. please log in."
      ) {
        setErrorMessage("Your session has been expired. Pls Login to continue");
        return;
      }
    }
  };

  const handleNewChat = async () => {
    setComposerValue("");
    clearAttachments();
    setsideBar(false);
    setOutboundAttachments([]);
    onFilesHandled();
    setNewChat(true);
    setHistory([]);
    setIsLoading(true);
    setHasFetchedHistory(true);
    setchattitle(null);
    lastProcessedMessageRef.current = "";
    isProcessingRef.current = false;
    historyFetchedForChatRef.current = "";
    onChatIdChange("");
    chrome.storage.local.remove(["chatId"]);
  };

  const openHistoryDrawer = () => {
    setSideBarChats([]);
    setHistoryPage(1);
    setHasMoreChats(true);
    setIsFetchingNextChats(false);
    setTotalChatCount(0);
    setsideBar(true);
    handleChats(1);
    if (historyScrollRef.current) {
      historyScrollRef.current.scrollTop = 0;
    }
  };

  const handleCopy = async (value: string, msgId: string | undefined) => {
    if (!value || !msgId) return;

    const isAlreadyCopied = copyStatus.get(msgId) === "copy";

    setCopyStatus((prevStatus) => {
      const newMap = new Map(prevStatus);
      newMap.clear();

      if (!isAlreadyCopied) {
        newMap.set(msgId, "copy");
      }
      return newMap;
    });

    try {
      if (!isAlreadyCopied) {
        await navigator.clipboard.writeText(value);
      } else {
        await navigator.clipboard.writeText("");
      }
    } catch (err) {
      console.error("Failed to write to clipboard:", err);
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
      } catch (e) {
        console.error("Fallback copy failed:", e);
      }
      document.body.removeChild(textarea);
    }
  };

  const handleComposerSend = async () => {
    const trimmed = composerValue.trim();
    const hasAttachments = readyAttachments.length > 0;

    if (!trimmed && !hasAttachments) {
      return;
    }

    if (!hasFetchedHistory) {
      setHasFetchedHistory(true);
    }
    if (chatId == undefined || chatId.length == 0) {
      chrome.runtime.sendMessage(
        {
          type: "chat_create",
        },
        (response) => {
          if (response.success) {
            const newChatId = response.data.chat_id;
            chrome.storage.local.set({ chatId: newChatId }, () => {
              onChatIdChange(newChatId);
            });
          } else {
            if (
              response.error?.toLowerCase() ==
              "authentication required. please log in."
            ) {
              console.error("Authentication Failed");
              setErrorMessage("Your session is expired. Pls Login to continue");
              return;
            }
          }
        }
      );
    }
    setNewChat(false);
    setOutboundAttachments(readyAttachments.map((item) => item.file));
    onNewMessage(trimmed);
    clearAttachments();
    setComposerValue("");
  };

  const handleComposerKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSendMessage) {
        handleComposerSend();
      }
    }
  };

  const handleComposerPaste = (
    event: React.ClipboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.clipboardData?.files && event.clipboardData.files.length > 0) {
      event.preventDefault();
      addFiles(event.clipboardData.files);
    }
  };

  const handleFeed = async (
    feedback: string | undefined,
    msgId: string | undefined
  ) => {
    if (!msgId) return;
    const currentStatus = feedbackStatus.get(msgId);
    let newStatus = feedback;
    if (currentStatus === feedback) {
      newStatus = undefined;
    }
    setFeedbackStatus((prevStatus) => {
      const newMap = new Map(prevStatus);
      if (newStatus) {
        newMap.set(msgId, newStatus as "like" | "dislike");
      } else {
        newMap.delete(msgId);
      }
      return newMap;
    });

    // Trigger icon animation each click
    setFeedbackAnim((prev) => {
      const next = new Map(prev);
      if (feedback) {
        next.set(msgId, feedback === "Like" ? "like" : "dislike");
      } else {
        next.delete(msgId);
      }
      return next;
    });

    setTimeout(() => {
      setFeedbackAnim((prev) => {
        const next = new Map(prev);
        next.delete(msgId);
        return next;
      });
    }, 360);

    const payload = {
      type: "message_review",
      chatId: chatId,
      message_id: msgId,
      like: feedback === "Like",
      dislike: feedback === "Dislike",
    };

    await methods.sendMessage(payload);
  };

  const handleRetry = async (msgId: string | undefined) => {
    if (!msgId) return;
    const msgIndex = history.findIndex((m) => m.message_id === msgId);
    if (msgIndex < 1) return;
    const userMsg = history[msgIndex - 1];
    const messageText = userMsg.text?.trim() || "";
    if (!messageText) return;
    onNewMessage(messageText);
  };

  const handleHistoryChatClick = (targetChatId: string, title?: string) => {
    chrome.storage.local.set({ chatId: targetChatId });
    setHasFetchedHistory(false);
    onChatIdChange(targetChatId);
    setNewChat(false);
    setchattitle(title ?? null);
    lastProcessedMessageRef.current = "";
    isProcessingRef.current = false;
    historyFetchedForChatRef.current = "";
    setsideBar(false);
  };

  const toggleFavoriteChat = (targetChatId: string) => {
    setFavoriteChatIds((prev) => {
      const next = new Set(prev);
      if (next.has(targetChatId)) {
        next.delete(targetChatId);
      } else {
        next.add(targetChatId);
      }
      return next;
    });
  };

  const handleHistoryTabChange = (event: TabViewTabChangeEvent) => {
    setActiveHistoryTab(event.index);
  };

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleClick = () =>
      setHistoryMenuState({ chatId: null, placement: "below" });
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  const handleHistoryActions = useCallback(
    (
      action: "export" | "rename" | "remove",
      chat: Chat,
      newTitle: string = ""
    ) => {
      // Placeholder handlers – integrate real actions when available.
      switch (action) {
        case "export":
          console.info("Export chat", chat.CHATID);
          break;
        case "rename":
          console.info("Rename chat", chat.CHATID);
          if (newTitle.trim().length === 0) return;
          renameChat(chat.CHATID, newTitle);
          break;
        case "remove":
          console.info("Remove chat", chat.CHATID);
          deleteChat(chat.CHATID);
          break;
        default:
          break;
      }
      setHistoryMenuState({ chatId: null, placement: "below" });
    },
    []
  );

  const handleHistoryMenuToggle = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>, targetChatId: string) => {
      event.stopPropagation();
      const buttonEl = event.currentTarget;
      const buttonRect = buttonEl?.getBoundingClientRect?.();
      const viewportHeight =
        typeof window !== "undefined"
          ? window.innerHeight || document.documentElement?.clientHeight || 0
          : 0;
      const menuHeight = 180;
      const shouldOpenUpwards = buttonRect
        ? viewportHeight - buttonRect.bottom < menuHeight
        : false;

      setHistoryMenuState((prev) => {
        if (prev.chatId === targetChatId) {
          return { chatId: null, placement: "below" };
        }
        return {
          chatId: targetChatId,
          placement: shouldOpenUpwards ? "above" : "below",
        };
      });
    },
    []
  );

  const handleHistoryScroll = (
    event: React.UIEvent<HTMLDivElement, UIEvent>
  ) => {
    if (activeHistoryTab !== 0) return;
    if (allHistorySearch.trim().length > 0) return;
    if (!hasMoreChats || loadingChats || isFetchingNextChats) return;

    const target = event.currentTarget;
    const remaining =
      target.scrollHeight - target.scrollTop - target.clientHeight;

    if (remaining < 60) {
      handleChats(historyPage + 1);
    }
  };

  const renderHistoryList = (chats: Chat[], emptyMessage: string) => {
    if (chats.length === 0) {
      return (
        <div className="rounded-3xl border border-dashed border-[#eadfce] font-sofiapro px-4 py-5 text-center text-sm text-[#9b7c58]">
          {emptyMessage}
        </div>
      );
    }

    return (
      <ul className="space-y-3">
        {chats.map((chatItem) => {
          const { CHATID, message } = chatItem;
          const label = message?.trim() || "Untitled chat";
          const isFavorite = favoriteChatIds.has(CHATID);
          const isActiveChat = chatId === CHATID;
          return (
            <li
              key={CHATID}
              className="relative cursor-pointer rounded-2xl transition hover:bg-[#E5DDD3]"
            >
              <div
                className={`flex items-center gap-3 px-2 py-2 transition font-sofiapro bg-transparent cursor-pointer ${
                  isActiveChat
                    ? "border-[#d7c9b8] bg-[#f4eee4]"
                    : "border-transparent hover:border-[#e5ddd3]"
                }`}
              >
                <button
                  type="button"
                  aria-label={isFavorite ? "Unfavorite chat" : "Favorite chat"}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleFavoriteChat(CHATID);
                  }}
                  className={`rounded-full font-sofiapro p-1.5 transition ${
                    isFavorite
                      ? "text-[#081d37] hover:bg-[#dbe2ee]"
                      : "text-[#b8a690] hover:bg-[#f0e7db]"
                  }`}
                >
                  <Star
                    size={18}
                    fill={isFavorite ? "#081d37" : "transparent"}
                    strokeWidth={1.5}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => handleHistoryChatClick(CHATID, label)}
                  className="flex flex-1 flex-col items-start text-left"
                >
                  <span className="text-sm font-medium font-sofiapro text-[#1f1b16]">
                    {label}
                  </span>
                </button>
                
                <button
                  type="button"
                  onClick={(event) => handleHistoryMenuToggle(event, CHATID)}
                  className="rounded-2xl bg-transparent px-2.5 py-2 text-[#6b4d39] transition hover:bg-[#e3d7c8]"
                  aria-label="Chat actions"
                >
                  <MoreHorizontal size={16} />
                </button>
                {historyMenuState.chatId === CHATID && (
                  <div
                    className={`absolute right-2 z-10 w-44 font-sofiapro rounded-2xl border border-[#eadfce] bg-white py-2 text-left text-sm text-[#3a2714] shadow-[0_10px_30px_rgba(31,27,22,0.15)] ${
                      historyMenuState.placement === "above"
                        ? "bottom-12"
                        : "top-12"
                    }`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="flex w-full items-center font-sofiapro gap-2 px-4 py-2 text-left transition hover:bg-[#F3ECE4]"
                      onClick={() => {
                        setSelectedChatForRename(chatItem);
                        setRenameInputValue(chatItem.message || "");
                        setShowRenameDialog(true);
                        setHistoryMenuState({
                          chatId: null,
                          placement: "below",
                        });
                      }}
                    >
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#F6F1EA]">
                        <img src={RenameChatSvg} alt="" className="h-4 w-4" />
                      </span>
                      Rename chat
                    </button>
                    <button
                      type="button"
                      className="flex w-full items-center font-sofiapro gap-2 px-4 py-2 text-left text-[#c0392b] transition hover:bg-[#FDECEA]"
                      onClick={() => handleHistoryActions("remove", chatItem)}
                    >
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FDECEA]">
                        <img src={DeleteChatSvg} alt="" className="h-4 w-4" />
                      </span>
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    );
  };

  const hasSendableAttachments = readyAttachments.length > 0;
  const canSendMessage =
    (composerValue.trim().length > 0 || hasSendableAttachments) &&
    !thinking &&
    !isProcessingRef.current &&
    !hasPendingAttachments;
  
  const normalizedAllSearch = allHistorySearch.trim().toLowerCase();
  const normalizedFavoritesSearch = favoritesHistorySearch.trim().toLowerCase();

  const filteredAllChats = normalizedAllSearch
    ? sideBarChats.filter(({ message }) =>
        (message || "Untitled chat").toLowerCase().includes(normalizedAllSearch)
      )
    : sideBarChats;

  const favoriteChatsList = sideBarChats.filter((chat) =>
    favoriteChatIds.has(chat.CHATID)
  );

  const filteredFavoriteChats = normalizedFavoritesSearch
    ? favoriteChatsList.filter(({ message }) =>
        (message || "Untitled chat")
          .toLowerCase()
          .includes(normalizedFavoritesSearch)
      )
    : favoriteChatsList;

  return (
    <motion.div
      initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 120, damping: 20 }}
      className="flex h-screen w-full bg-[#FDFAF7]"
      style={{ fontFamily: "Poppins, sans-serif", letterSpacing: "-0.2px" }}
    >
      <div className="relative flex h-full w-full min-h-0 flex-col overflow-hidden rounded-none border border-[#eadfce] bg-[#FDFAF7] shadow-[0_30px_90px_rgba(69,48,25,0.12)]">
        <aside
          className={`absolute left-0 right-0 bottom-0 z-30 flex min-h-[70vh] max-h-[72vh] flex-col overflow-y-auto rounded-t-[32px] border border-[#E5DDD3] border-b-0 bg-[#FDFAF7] shadow-[0_-35px_90px_rgba(31,27,22,0.22)] backdrop-blur-2xl transition-all duration-300 custom-scrollbar ${
            sideBar
              ? "translate-y-0 opacity-100"
              : "translate-y-[110%] opacity-0 pointer-events-none"
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#eadfce] px-8 pt-3 pb-2">
            <div>
              <div className="flex items-center gap-2 text-[17px] font-semibold  font-sofiaprotext-[#3a2714]">
                Chat History
                {/* <span className="text-sm font-normal text-[#b09a82]">
                  ({sideBarChats.length})
                </span> */}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setsideBar(false)}
              className="rounded-full bg-[#FDFAF7] p-2 text-[#9b7c58] transition hover:bg-white"
              aria-label="Close history"
            >
              <X size={18} />
            </button>
          </div>
          <div className="history-tabview flex flex-1 min-h-0 flex-col overflow-hidden">
            <TabView
              activeIndex={activeHistoryTab}
              onTabChange={handleHistoryTabChange}
              className="flex h-full min-h-0 flex-col"
              panelContainerClassName="flex-1 min-h-0 overflow-hidden"
            >
              <TabPanel
                header={`All (${totalChatCount || sideBarChats.length})`}
                contentClassName="flex h-full min-h-0 flex-col font-sofiapro"
              >
                <div className="flex h-full min-h-0 flex-col gap-2 px-4">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[#b89a7a]"
                      size={16}
                    />
                    <input
                      type="text"
                      value={allHistorySearch}
                      onChange={(event) =>
                        setAllHistorySearch(event.target.value)
                      }
                      placeholder="Search incident..."
                      className="h-9 w-full rounded-[12px] font-sofiapro border border-[#e5ddd3] bg-[#fffefe] pl-12 pr-4 text-sm text-[#2c1f12] placeholder-[#b89a7a] shadow-[0_8px_24px_rgba(28,21,14,0.08)] focus:border-[#d6983b] focus:outline-none focus:ring-2 focus:ring-[#f5d8b0]"
                    />
                  </div>
                  <div
                    ref={historyScrollRef}
                    onScroll={handleHistoryScroll}
                    className="flex-1 min-h-0 overflow-y-auto pr-1 custom-scrollbar"
                  >
                    {loadingChats ? (
                      <div className="flex items-center gap-2 font-sofiapro px-4 py-3 text-sm text-[#9b7c58]">
                        <Loader className="h-4 w-4 animate-spin" />
                        Fetching your threads…
                      </div>
                    ) : (
                      <>
                        {renderHistoryList(
                          filteredAllChats,
                          "No conversations yet. Start a new chat to see it here."
                        )}
                        {isFetchingNextChats && (
                          <div className="flex items-center gap-2 px-4 py-3 text-xs text-[#9b7c58]">
                            <Loader className="h-4 w-4 animate-spin" />
                            Loading more chats…
                          </div>
                        )}
                        {!hasMoreChats && sideBarChats.length > 0 && (
                          <div className="px-4 pb-4 pt-2 text-center text-xs text-[#b8a690]">
                            You're all caught up.
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </TabPanel>
              <TabPanel
                header={`Favorites (${favoriteChatIds.size})`}
                contentClassName="flex h-full min-h-0 flex-col"
              >
                <div className="flex h-full min-h-0 flex-col gap-2 px-4">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[#b89a7a]"
                      size={16}
                    />
                    <input
                      type="text"
                      value={favoritesHistorySearch}
                      onChange={(event) =>
                        setFavoritesHistorySearch(event.target.value)
                      }
                      placeholder="Search incident..."
                      className="h-12 w-full rounded-[22px] border border-[#e5ddd3] bg-[#fffefe] pl-12 pr-4 text-sm text-[#2c1f12] placeholder-[#b89a7a] shadow-[0_8px_24px_rgba(28,21,14,0.08)] focus:border-[#d6983b] focus:outline-none focus:ring-2 focus:ring-[#f5d8b0]"
                    />
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto pr-1 custom-scrollbar">
                    {loadingChats ? (
                      <div className="flex items-center gap-2 rounded-3xl border border-[#eadfce] bg-white/70 px-4 py-3 text-sm text-[#9b7c58]">
                        <Loader className="h-4 w-4 animate-spin" />
                        Fetching your threads…
                      </div>
                    ) : (
                      renderHistoryList(
                        filteredFavoriteChats,
                        favoriteChatsList.length === 0
                          ? "No favorites yet. Tap the star on a chat to pin it."
                          : "No favorites match your search."
                      )
                    )}
                  </div>
                </div>
              </TabPanel>
            </TabView>
          </div>
        </aside>

        <header className="pointer-events-auto absolute inset-x-0 top-0 z-20 px-5 py-2 bg-[#fffaf2]/60 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-start gap-2">
            <button
              type="button"
              onClick={handleNewChat}
              className="chat-touch-button font-sofia inline-flex items-center gap-2 rounded-lg bg-[#051c36] px-3 py-1.5 text-[10px] font-normal text-[#FCFBFA] shadow-[0_12px_30px_rgba(5,28,54,0.35)] transition hover:bg-[#0c2a4e] hover:shadow-[0_14px_34px_rgba(5,28,54,0.45)] hover:scale-[1.01] cursor-pointer"
            >
              <img
                src={AddChatSvg}
                alt=""
                aria-hidden="true"
                className="h-3 w-3"
              />
              New Chat
            </button>
            <button
              type="button"
              onClick={openHistoryDrawer}
              className="chat-touch-button font-sofia inline-flex items-center gap-2 rounded-md border border-[#e5dccf] bg-white/70 px-3 py-1.5 text-[10px] font-normal text-[#1D1B19] shadow-[inset_0_-1px_0_rgba(0,0,0,0.04)] hover:border-[#d3c4b2] hover:shadow-[0_10px_24px_rgba(31,27,22,0.15)] hover:scale-[1.01] cursor-pointer"
            >
              <img
                src={HistorySvg}
                alt=""
                aria-hidden="true"
                className="h-3 w-3"
              />
              History
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-hidden bg-[#fffaf2]">
          {newChat ? (
            <div className="flex h-full flex-col items-center justify-center overflow-y-auto px-8 py-10 text-center text-[#1f1b16] custom-scrollbar">
              <div className="flex w-full max-w-3xl flex-col items-center gap-8">
                <div className="flex flex-col items-center gap-4">
                  <div className="inline-flex items-center gap-3 rounded-full border border-[#eadfce] bg-white shadow-[0_12px_30px_rgba(59,41,18,0.08)]">
                    <img
                      src={LogoSvg}
                      alt="Logo"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <h2 className="text-3xl font-sm font-sofiapro text-[#0A1423]">
                    Hello, {name || "Jagadeesh"}!
                  </h2>
                  <p className="text-base font-sofiapro text-[#6C635B]">
                    Get started with Dune Works:
                  </p>
                </div>
                <div className="grid w-full max-w-md grid-cols-2 gap-3 mx-auto">
                  {heroActions.map(({ id, label, Icon }) => (
                    <button
                      data-test-hero-button
                      data-hero-key={label}
                      type="button"
                      key={id}
                      onClick={() => {
                        if (id == 1) {
                          triggerPageActivationIndicator();
                          chrome.storage.local.set({
                            autonomousModeEnabled: true,
                          });
                        } else {
                          handleHeroAction(label);
                        }
                      }}
                      disabled={heroActionsDisabled}
                      className={`w-full flex items-center gap-2 mb-2  rounded-md border border-[#D3C8BB] bg-[#F3ECE4] px-3 py-1 text-xs font-sm text-left text-[#4A4744] font-sofiapro shadow-[0_18px_40px_rgba(59,41,18,0.08)] transition ${
                        heroActionsDisabled
                          ? "cursor-not-allowed opacity-60"
                          : "cursor-pointer hover:border-[#D3C8BB] hover:bg-[#efe6dc] hover:shadow-[0_20px_45px_rgba(59,41,18,0.12)] hover:scale-[1.01]"
                      }`}
                    >
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-2xl bg-[#F3ECE4]">
                        <img
                          src={Icon}
                          alt=""
                          aria-hidden="true"
                          className="h-4 w-4"
                        />
                      </span>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div
              ref={chatBodyRef}
              onScroll={handleChatScroll}
              className="chat-scroll-region flex h-full min-h-0 flex-col gap-5 overflow-y-auto px-4 pt-16 custom-scrollbar md:px-8"
            >
              {history
                .filter((msg) => {
                  if (
                    msg.sender === "user" &&
                    msg.text?.startsWith("§§HIDDEN§§")
                  ) {
                    return false;
                  }
                  return true;
                })
                .map((msg, idx, arr) => {
                  const timestamp = methods.formatTime(msg.timestamp);
                  if (msg.sender === "user") {
                    return (
                      <div
                        key={`${msg.message_id || idx}-user`}
                        className="flex justify-end"
                      >
                        <div
                          className="usermsg-sofiapro max-w-[70%] rounded-tl-[28px] rounded-tr-[28px] rounded-bl-[28px] px-4 py-3 shadow-[0_20px_45px_rgba(25,19,12,0.35)]"
                          style={{
                            backgroundColor: "#1A2D47",
                          }}
                        >
                          {msg.attachment_filenames &&
                            msg.attachment_filenames.length > 0 && (
                              <div className="mb-2 flex flex-wrap gap-1">
                                {msg.attachment_filenames.map((file) => (
                                  <span
                                    key={file}
                                    className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] text-white/80"
                                  >
                                    {file}
                                  </span>
                                ))}
                              </div>
                            )}
                          <p className=" whitespace-pre-line break-words">
                            {msg.text}
                          </p>
                         
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={`${msg.message_id || idx}-assistant`}
                      className="flex w-full flex-col gap-2 text-[#2d2013]"
                    >
                      <div className="flex items-center pl-1">
                        <AssistantBadge />
                      </div>
                      <div className="userresponse-sofiapro min-w-0 px-0 py-1">
                        {/(^|\n)#{2,}\s/.test(msg.text || "") ||
                        /<accordion\s+title=/i.test(msg.text || "") ? (
                          <MarkdownAccordion
                            source={msg.text || "No response"}
                            style={{
                              padding: 0,
                              backgroundColor: "transparent",
                            }}
                          />
                        ) : (
                          <MarkdownPreview
                            source={msg.text || "No response"}
                            className=" font-sofiapro"
                            style={{
                              backgroundColor: "transparent",
                              padding: 0,
                              fontFamily: "sofiapro, sans-serif",
                            }}
                          />
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#8b775f]">
                        <Clock size={14} />
                        <span>
                          {msg.pending ? "Drafting…" : timestamp || "Just now"}
                        </span>
                        {msg.error && (
                          <span className="text-[#d6615c]">Failed to send</span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-2 text-[#7a6450]">
                        <button
                          type="button"
                          onClick={() => handleFeed("Like", msg.message_id)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition hover:bg-[#efe6dc] hover:shadow-sm hover:scale-[1.01] cursor-pointer ${
                            feedbackStatus.get(msg.message_id || "") === "like"
                              ? "border-[#d6983b] text-[#d6983b]"
                              : "border-transparent bg-[#f5efe6]"
                          }`}
                        >
                          <ThumbsUp
                            size={14}
                            className={`${
                              feedbackStatus.get(msg.message_id || "") ===
                                "like" ||
                              feedbackAnim.get(msg.message_id || "") === "like"
                                ? "fill-black"
                                : ""
                            } ${
                              feedbackAnim.get(msg.message_id || "") === "like"
                                ? "feedback-like-anim"
                                : ""
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFeed("Dislike", msg.message_id)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition hover:bg-[#efe6dc] hover:shadow-sm hover:scale-[1.01] cursor-pointer ${
                            feedbackStatus.get(msg.message_id || "") ===
                            "dislike"
                              ? "border-[#d6983b] text-[#d6983b]"
                              : "border-transparent bg-[#f5efe6]"
                          }`}
                        >
                          <ThumbsDown
                            size={14}
                            className={`${
                              feedbackStatus.get(msg.message_id || "") ===
                                "dislike" ||
                              feedbackAnim.get(msg.message_id || "") ===
                                "dislike"
                                ? "fill-black"
                                : ""
                            } ${
                              feedbackAnim.get(msg.message_id || "") ===
                              "dislike"
                                ? "feedback-dislike-anim"
                                : ""
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(msg.text || "", msg.message_id)
                          }
                          className={` inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition hover:bg-[#efe6dc] hover:shadow-sm hover:scale-[1.01] cursor-pointer ${
                            copyStatus.has(msg.message_id)
                              ? "border-[#d6983b] text-[#d6983b]"
                              : "border-transparent bg-[#f5efe6]"
                          }`}
                          aria-label="Copy response"
                        >
                          <Copy size={14} />
                          {copyStatus.has(msg.message_id) ? "Copied" : "Copy"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRetry(msg.message_id)}
                          className="ml-auto inline-flex items-center gap-1 rounded-full border border-transparent bg-[#f5efe6] px-2.5 py-1 text-xs transition hover:bg-[#efe6dc] hover:shadow-sm hover:scale-[1.01] cursor-pointer"
                          aria-label="Retry response"
                        >
                          <RotateCcw size={14} />
                          {"Retry"}
                        </button>
                      </div>
                      
                    </div>
                  );
                })}
              {(thinking || retrying) && (
                <div className="flex flex-col gap-2 pl-1">
                  <AssistantBadge />
                  <div className="flex items-center gap-2 bg-transparent py-2 text-sm text-[#8b775f] w-fit">
            
                    <span>
                      {retrying ? "Retrying" : "Thinking through the context"}
                      <span className="typing-dots">
                        <div></div>
                        <div></div>
                        <div></div>
                      </span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
          {showScrollDownButton && (
    <button
      onClick={scrollToBottomSmooth}
      className="absolute bottom-35 left-1/2 -translate-x-1/2 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-[#e5ddd3] bg-white text-[#3a2714] shadow-lg transition-all hover:bg-[#f5efe6] hover:scale-110 active:scale-95"
      aria-label="Scroll to bottom"
    >
      <ArrowDown size={18} />
    </button>
  )}
        </div>

        <footer
          ref={footerRef}
          className="pointer-events-auto w-full px-2 pb-2"
        >
          <ChatFooter
            value={composerValue}
            textareaRef={composerRef}
            onValueChange={setComposerValue}
            onKeyDown={handleComposerKeyDown}
            onFocusChange={setComposerHasFocus}
            onPaste={handleComposerPaste}
            onSend={handleComposerSend}
            canSend={canSendMessage}
            attachments={attachments}
            onRemoveAttachment={removeAttachment}
            onFileInputChange={handleFileInputChange}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            isDragActive={isDragActive}
            tokenInfo={tokenInfo}
            composerHasFocus={composerHasFocus}
          />

          <div
            ref={liveRegionRef}
            className="sr-only"
            aria-live="polite"
            aria-atomic="true"
          />
        </footer>

        {errorMessage && (
          <ErrorModal message={errorMessage} onClose={onLogout} />
        )}

        {showRenameDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="w-80 max-w-md rounded-2xl border border-[#eadfce] bg-white p-6 shadow-lg">
              <h2 className="mb-4 text-lg font-sofiapro font-semibold text-[#3a2714]">
                Rename chat
              </h2>
              <input
                type="text"
                value={renameInputValue}
                onChange={(e) => setRenameInputValue(e.target.value)}
                placeholder="Title when empty"
                className="mb-4 w-full rounded-lg border border-[#e5ddd3] bg-[#fffefe] px-3 py-2 text-sm text-[#2c1f12] placeholder-[#b89a7a] focus:border-[#d6983b] focus:outline-none focus:ring-2 focus:ring-[#f5d8b0]"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowRenameDialog(false)}
                  className="rounded-lg bg-[#f5efe6] px-4 py-2 font-sofiapro text-sm text-[#3a2714] transition hover:bg-[#efe6dc]"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (selectedChatForRename) {
                      handleHistoryActions(
                        "rename",
                        selectedChatForRename,
                        renameInputValue
                      );
                    }
                    setShowRenameDialog(false);
                  }}
                  className="rounded-lg bg-[#d6983b] px-4 py-2 font-sofiapro text-sm text-white transition hover:bg-[#c4872f]"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default ChatScreen;
