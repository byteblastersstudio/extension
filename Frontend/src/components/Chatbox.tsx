import React, { useState, useEffect, useRef, use } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader, Copy ,ThumbsDown , ThumbsUp} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import Logo from '../assets/logo.png';
import remarkGfm from 'remark-gfm';
import { motion } from 'framer-motion';
import ErrorModal from '../ErrorModal';
interface ApiResponse {
  response?: string;
  error?: string;
  answer?:string;
  data?: any;
  success: boolean;
  message_id:string
}

interface Chat {
  CHATID: string;
  message: string;
  source: string;
}

interface ChatScreenProps {
  userId: string;
  chatId: string;
  newMessage: string;
  filesToSend?:File[];
  onMessageHandled: () => void;
  onFilesHandled: () => void;
  onChatIdChange: (newId: string) => void;
  onNewMessage: (msg: string) => void;
  onLogout:()=>void;
}

interface ChatMessage {
  sender: 'user' | 'assistant' | 'system';
  text: string;
  attachment_filenames?: string[]; 
  error?: boolean;
  pending?: boolean;
  timestamp?: number;
  message_id?:string;
}

const sendMessage = (message: object): Promise<ApiResponse> => {
  return new Promise((resolve, reject) => {
    if (!chrome || !chrome.runtime || !chrome.runtime.id) {
      return reject(new Error("Chrome runtime is not available. This must be run in an extension context."));
    }

    chrome.runtime.sendMessage(message, (response: ApiResponse) => {
      if (chrome.runtime.lastError) {
        return reject(chrome.runtime.lastError);
      }
      // The background script should send a `success` flag.
      if (response && response.success === false) {
        return reject(new Error(response.error || 'An unknown error occurred in the background script.'));
      }
      resolve(response);
    });
  });
};

function decodeUtfEmojis(text: string): string {
  try {
    let decoded = text.replace(/\\u[0-9a-fA-F]{4}/g, (match) => {
      const codePoint = parseInt(match.slice(2), 16);
      return String.fromCharCode(codePoint);
    });
    
    if (decoded.includes('ð') || decoded.includes('\u0000')) {
      try {
        decoded = decodeURIComponent(escape(decoded));
      } catch (e) {
       
        decoded = new TextDecoder('utf-8', { ignoreBOM: true, fatal: false }).decode(
          new Uint8Array([...decoded].map(char => char.charCodeAt(0)))
        );
      }
    }
    
    return decoded;
  } catch (error) {
    return text;
  }
}

function extractAnswer(raw: string): string {
  const parts = raw.split(/Answer:\s*/);
  const answer = parts.length > 1
    ? parts.slice(1).join('Answer:').trim()
    : raw.trim();

  const noLeadingFence = answer.replace(/^```(?:\w*\n)?\s*/, '');
  const noTrailingFence = noLeadingFence.replace(/\s*```$/, '');

  return decodeUtfEmojis(noTrailingFence.trim());
}

const formatTime = (ts?: number) => {
  if (!ts) return '';
  const date = new Date(ts);
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};



const ChatScreen: React.FC<ChatScreenProps> = ({
  chatId,
  newMessage,
  filesToSend,
  onFilesHandled,
  onMessageHandled,
  onChatIdChange,
  onNewMessage,
  onLogout
}) => {
  const navigate = useNavigate();
  const chatBodyRef = useRef<HTMLDivElement | null>(null);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [tour, setTour] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [newChat, setNewChat] = useState(false);
  const [userId , setUserId]= useState<string|null>();
  const [hasFetchedHistory, setHasFetchedHistory] = useState(false);
  const [sideBar, setsideBar] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isInClipBoard, setIsInClipBoard] = useState(false);
  const [chattitle, setchattitle] = useState<string | null>(null);
  const [thinking, setThinking] = useState(false);
  const [jwt , setJwt] = useState<string|null>();
  // Add this line with your other useState declarations
const [feedbackStatus, setFeedbackStatus] = useState<Map<string, 'like' | 'dislike'>>(new Map());
const [copyStatus, setCopyStatus] = useState<Map<string|undefined , "copy">>(new Map());
  
useEffect(() => {
    if (isProcessingRef.current) {
      setIsLoading(true);
      setThinking(true);
    }
  }, [chatId]);
  const [newChatHeading, setNewChatHeading] = useState(false);
  const [heading, setHeading] = useState("");
  const [name, setName] = useState('');
  const [prompts, setPrompts] = useState<boolean | null>(null);
  const [autonomousMode, setAutonomousMode] = useState<boolean>(false);
  const [navigationHistory, setNavigationHistory] = useState([]);
 const [errorMessage , setErrorMessage] = useState<string|null>(null);
  const [serviceTraxPromptProcessed, setServiceTraxPromptProcessed] = useState(false);
  const [jiraPromptProcessed, setJiraPromptProcessed] = useState(false);
  const [pagerdutyPromptProcessed, setPagerdutyPromptProcessed] = useState(false);
  const [serviceTraxTicketContext, setServiceTraxTicketContext] = useState<any>(null);

  const [processedMessages, setProcessedMessages] = useState<Set<string>>(new Set());

  const lastProcessedMessageRef = useRef<string>('');
  const isProcessingRef = useRef<boolean>(false);
  const historyFetchedForChatRef = useRef<string>('');

  useEffect(() => {
    chrome.storage.local.get(["Tour", "chatId","userId",
      "authToken", "history", "user", "Prompts", "serviceTraxAutoSendPrompt", "serviceTraxTicketContext", "jiraAutoSendPrompt", "jiraTicketContext", "pagerdutyAutoSendPrompt", "pagerdutyIncidentContext", "autonomousModeEnabled"], (res) => {
      if (res.Tour !== undefined) setTour(res.Tour);
      if(res.userId!==undefined) setUserId(res.userId);
      if (res.authToken !== undefined) {
    const authData = JSON.parse(res.authToken);
    setJwt(authData.token);
  }
      if (res.chatId !== undefined) onChatIdChange(res.chatId);
      if (res.history !== undefined) setNavigationHistory(res.history);
      if (res.Prompts == false) {
        setPrompts(false);
      } else {
        setPrompts(true);
      }
      if (res.user !== undefined) {
        const fullName = res.user.name;
        if (fullName) {
          const firstName = fullName.trim().split(' ')[0];
          setName(firstName);
        }
      }
      // Load autonomous mode state
      if (res.autonomousModeEnabled !== undefined) {
        setAutonomousMode(res.autonomousModeEnabled);
      } else {
        chrome.storage.local.set({ autonomousModeEnabled: false });
        setAutonomousMode(false);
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
          chrome.storage.local.remove(['serviceTraxAutoSendPrompt', 'serviceTraxTicketContext']);
        }, 500);
      }

      // Handle Jira auto-send prompt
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
          chrome.storage.local.remove(['jiraAutoSendPrompt', 'jiraTicketContext']);
        }, 500);
      }

      // Handle PagerDuty auto-send prompt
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
          chrome.storage.local.remove(['pagerdutyAutoSendPrompt', 'pagerdutyIncidentContext']);
        }, 500);
      }
    })
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area === "local" && changes.Prompts) {
        setPrompts(changes.Prompts.newValue as boolean);
      }

    
      if (area === "local" && changes.serviceTraxAutoSendPrompt) {
        const prompt = changes.serviceTraxAutoSendPrompt.newValue;

        if (prompt && !serviceTraxPromptProcessed) {
          // console.log('ServiceTrax prompt changed (storage event):', prompt);

          // Get ticket context from storage if available
          chrome.storage.local.get(['serviceTraxTicketContext'], (contextRes) => {
            if (contextRes.serviceTraxTicketContext) {
              setServiceTraxTicketContext(contextRes.serviceTraxTicketContext);
            }

            setHistory([
              { sender: 'user', text: prompt, timestamp: Date.now() }
            ]);
            setIsLoading(true);
            setHasFetchedHistory(true);
            setNewChat(false);

            setTimeout(() => {
              onNewMessage(prompt);
              setServiceTraxPromptProcessed(true);
              chrome.storage.local.remove(['serviceTraxAutoSendPrompt', 'serviceTraxTicketContext']);
            }, 500);
          });
        }
      }

     
      if (area === "local" && changes.chatId) {
        const newChatId = changes.chatId.newValue;
        const oldChatId = changes.chatId.oldValue;

        if (newChatId && newChatId !== oldChatId) {
        
          onChatIdChange(newChatId);

          setProcessedMessages(new Set());
          lastProcessedMessageRef.current = '';
          isProcessingRef.current = false;
          historyFetchedForChatRef.current = '';

          chrome.storage.local.get(['serviceTraxAutoSendPrompt', 'jiraAutoSendPrompt', 'pagerdutyAutoSendPrompt'], (res) => {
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
          });
        }
      }
    };

    chrome.storage.onChanged.addListener(onStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, [serviceTraxPromptProcessed, jiraPromptProcessed, pagerdutyPromptProcessed]);

  useEffect(() => {
    if (chatId.length == 0 && newMessage.length == 0) {
      if (tour == false) {
        newid();
      }
    }
  }, [tour]);


  const suggestions = [
    '“Top incident‑prone services this week?”',
    '“Env health summary now?”',
  ];

 const serializeFilesForMessage = (files: File[]): Promise<{ name: string; type: string; buffer: number[] }[]> =>
   { 
  const filePromises = files.map(file => {
    return new Promise<{ name: string; type: string; buffer: number[] }>((resolve, reject) => 
      { 
      const reader = new FileReader();
      reader.readAsArrayBuffer(file); 
      reader.onload = () => {
        const buffer = reader.result as ArrayBuffer;
        const byteArray = new Uint8Array(buffer);
        resolve({
          name: file.name,
          type: file.type,
          buffer: Array.from(byteArray), 
        });
      };
      reader.onerror = error => reject(error);
    });
  });
  return Promise.all(filePromises);
};

  useEffect(() => {
     if(hasFetchedHistory==false) return;
    if (history.length != 0) {
      setNewChatHeading(false);
    } else {
      if (newMessage.length == 0) setNewChat(true);
    }
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [history, hasFetchedHistory, isLoading]);

  const newid = async () => {
    try {
      const response = await sendMessage({ type: "chat_create" });
     
      if (response.success && response.data?.chat_id) {
        const newChatId = response.data.chat_id;
        chrome.storage.local.set({ chatId: newChatId });
        onChatIdChange(newChatId);
      } else {
        if(response.error?.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session is expired. Pls Login to continue")
           return;
        }
        throw new Error(response.error || "Could not create chat ID.");
      }
    } catch (error) {
      if((error as Error).message.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue")
           return;
        }
      setHistory([{ sender: 'assistant', text: `Error creating new chat: ${(error as Error).message}`, error: true }]);
    }
  };
const triggers = ['store and analyse these incident or ticket details for future reference'];
const serviceTax = ['help me resolve this issue'];
  // INTEGRATED: Fetch chat history using chrome.runtime.sendMessage
  useEffect(() => {

    // Don't fetch history if we're currently processing a message
    if (thinking || isProcessingRef.current) {
      return;
    }
    if (chatId === '') return;

    // Don't fetch if we've already fetched history for this chat
    if (historyFetchedForChatRef.current === chatId && hasFetchedHistory) {
      return;
    }

    let cancelled = false;

    const fetchHistory = async () => {
      setIsLoading(true);
      try {
        const response = await sendMessage({
          type: "chat_messages",
          chatId: chatId
        });
          
        if (cancelled) return;
        
        if (response.success) {
          const histData = response.data;
          // console.log("History" , histData);           
          const fetched: ChatMessage[] = (histData.messages || []).map((m: any) => ({
            sender: m.role === 'user' ? 'user' : 'assistant',
            text: decodeUtfEmojis(m.content),
            attachment_filenames: m.attachment_filenames, 
            timestamp: m.timestamp ? new Date(m.timestamp).getTime() : undefined,
            message_id:m.message_id,
            error: false,
          }));

          const cleanedHistory = () => {
             const newArray = [];
             
             for (let i = 0; i < fetched.length; i++) {
               const item = fetched[i];
               const text = item.text?.toLowerCase() || '';
               if(item.sender==='user' && serviceTax.some(ind=> text.includes(ind))==true){
                     continue;
               }
                else if (
                 item.sender === 'user' &&
                 triggers.some(trigger => text.includes(trigger))
               ) {
                 i++;
                 const next = fetched[i + 1];
                 if (next && next.sender === 'assistant') {
                   i++;
                 }
               } else {
                 newArray.push(item);
               }
              //  console.log("ITEM" , item);
             }
             return newArray;
           };

          const scrubbed = cleanedHistory();

          setHistory(prev => {
            const hasPending = prev.some(m => m.pending);
            if (hasPending) {
              return prev;
            }
            return scrubbed;
          });
          setHasFetchedHistory(true);
          historyFetchedForChatRef.current = chatId;
        } else {
          
         if(response.error?.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session is expired. Pls Login to continue")
           return;
        }
          throw new Error(response.error || "Failed to fetch history.");
        }
      } catch (err) {
        if((err as Error).message.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue")
           return;
        }
        if (!cancelled) {
          setHistory([{ sender: 'assistant', text: (err as Error).message, error: true }]);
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
  

  const checkHistory = async(id:string)=>{
       try{
          const res = await sendMessage({
              type: "chat_messages",
              chatId: id
            });
            const s ="store and analyse these incident or ticket details for future reference";
            if(res.success)
            {
               const histData = res.data;
               if(histData.messages.length>2)
               {
                    return true;
               }
               else
               { 
                if(histData.messages.length==2)
                  {
                    if(histData.messages[0].content.toLowerCase().includes(s)) 
                    {
                      return false;
                    }
                    else 
                    {
                      return true;
                    }
                 }
                 else
                 {
                   return false;
                 }
            }
       }
      }
       catch(err){
        if((err as Error).message.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue")
           return;
        }
       }
  }
  
  useEffect(() => {
 
if (!newMessage && (!filesToSend || filesToSend.length === 0) || !hasFetchedHistory || chatId === '') return;

    if (isProcessingRef.current) {
      return;
    }

    const messageKey = `${chatId}-${newMessage}`;

    if (lastProcessedMessageRef.current === messageKey) {
      return;
    }

    // Capture message and files BEFORE starting async work
    const messageToSend = newMessage;
    const filesToSendCopy = filesToSend ? [...filesToSend] : [];

    // Mark as processing and record this message
    isProcessingRef.current = true;
    lastProcessedMessageRef.current = messageKey;
    setProcessedMessages(prev => new Set(prev).add(messageKey));
 
    let cancelled = false;

    const sendChatMessage = async () => {

      setIsLoading(true);
      setThinking(true);
      setNewChat(false);
       const attachedFilenames = filesToSendCopy.length > 0 ? filesToSendCopy.map(file => file.name) : undefined;
       const p = messageToSend.toLowerCase();
      if(serviceTax.some(ind => p.includes(ind))==false){
      const userMsg: ChatMessage = {
         sender: 'user',
         text: messageToSend,
         attachment_filenames: attachedFilenames,
         pending: true,
         timestamp: Date.now(),
      };
      setHistory(prev => [...prev, userMsg]);
      }

  try {
    const serializableFiles = filesToSendCopy.length > 0
        ? await serializeFilesForMessage(filesToSendCopy)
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
          // console.log('📎Including ServiceTrax ticket context:', serviceTraxTicketContext);
          // Clear the context after using it once
          setServiceTraxTicketContext(null);
        }

        const response = await sendMessage(messagePayload);
       
        // Process response even if cancelled (so it's in history when user comes back)
        if (response.success) {
          // console.log("✅ Response received successfully:", response.answer);
          const reply = extractAnswer(response.answer || 'No response');
          const msgId = response.message_id;
          if (!cancelled) {
            // console.log("✅ Adding reply to history:", reply.substring(0, 50));
            setHistory(prev => {
              const cleared = prev.map(m =>
                m.pending ? { ...m, pending: false } : m
              );
              return [
                ...cleared,
                { sender: 'assistant', 
                  text: reply, 
                  timestamp: Date.now(), 
                  pending: false ,
                  message_id:msgId
                },
              ];
            });
          } else {
            // console.log("⚠️ Cancelled - not updating history");
          }
        } else {
          if(response.error?.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session is expired. Pls Login to continue");
           setThinking(false);
           setIsLoading(false);
           isProcessingRef.current = false;
           return;
        }
          throw new Error(response.error || "Failed to get a response from the assistant.");
        }
      } catch (err) {
        if((err as Error).message.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue");
           setThinking(false);
           setIsLoading(false);
           isProcessingRef.current = false;
           return;
        }
        if (cancelled) return;
        setHistory(prev => {
          const cleared = prev.map(m =>
            m.pending ? { ...m, pending: false } : m
          );
          return [
            ...cleared,
            { sender: 'assistant', text: (err as Error).message || 'Error', error: true, timestamp: Date.now(), pending: false },
          ];
        });
      } finally {
        // ALWAYS reset processing ref, even if cancelled
        isProcessingRef.current = false;
        // console.log("✅ Finally block - clearing loading states, cancelled:", cancelled);

        // Only update state if component is still mounted
        if (cancelled==false) {
          setThinking(false);
          setIsLoading(false);
          // Clear message and files AFTER response
          onMessageHandled();
          onFilesHandled();
          // console.log("✅ Loading states cleared and message cleared");
        } else {    
          // console.log("⚠️ Component cancelled - not clearing state");
        }
      }
    };

    sendChatMessage();

    return () => {
      cancelled = true;
       onMessageHandled();
      isProcessingRef.current = false;
    };
  }, [newMessage, hasFetchedHistory, filesToSend]);

//   useEffect(()=>{
//   console.log("Stage Files chatbot.tsx " , filesToSend);
// },[filesToSend])

  const [sideBarChats, setSideBarChats] = useState<Chat[]>([]);
  const [loadingChats, setLoadingChats] = useState(false);

  // INTEGRATED: Fetch user's chat list using chrome.runtime.sendMessage
  const handleChats = async () => {
    setLoadingChats(true);
    try {
      const response = await sendMessage({ type: "chat_history" });
      
      if (response.success && Array.isArray(response.data)) {
        
        const data: any[] = response.data;
        const userChats: Chat[] = data.map(item => ({
          CHATID: item.chat_id,
          message: item.chat_name,
          source: item.source
        }));
        // console.log("All Chats " , userChats);
         const historyChecks = userChats.map(chat => checkHistory(chat.CHATID));
         const checkResults = await Promise.all(historyChecks);
        //  console.log("Results" , checkResults);
        const nonEmptyChats = userChats.filter((_, index) => checkResults[index]);
        setSideBarChats(nonEmptyChats);
      } else {
        if(response.error?.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session is expired. Pls Login to continue")
           return;
        }
        throw new Error(response.error || "Network response was not ok.");
      }
    } catch (err) {
      if((err as Error).message.toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue")
           return;
        }
      // console.error('Failed to load chats', err);
      // You might want to set some error state here to show in the UI
    } finally {
      setLoadingChats(false);
    }
  };

  const handleNewChat = async () => {
    setNewChatHeading(true);
    setNewChat(true);
    setHistory([]);
    setIsLoading(true);
    setHasFetchedHistory(true);
    setchattitle(null);
    setProcessedMessages(new Set()); // Clear processed messages for new chat
    lastProcessedMessageRef.current = '';
    isProcessingRef.current = false;
    historyFetchedForChatRef.current = '';
    newid(); // This already uses sendMessage
  }
  
    const handleMouseEnter = async(value:string) =>{
     if(!value) 
     {
       setIsInClipBoard(false);
       return;
     }
     try{
         const text = await navigator.clipboard.readText();
         if(text==value) setIsInClipBoard(true);
         else setIsInClipBoard(false);
         return;
     }
     catch(err)
     {
       setIsInClipBoard(false);
       return;
     }
   }
 
  const handleCopy = async (value:string, msgId:string|undefined) => {
    if (!value || !msgId) return;

    const isAlreadyCopied = copyStatus.get(msgId) === 'copy';

    setCopyStatus(prevStatus => {
        const newMap = new Map();

        if (!isAlreadyCopied) {
            newMap.set(msgId, 'copy');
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
        console.error('Failed to write to clipboard:', err);
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
        } catch (e) {
            console.error('Fallback copy failed:', e);
        }
        document.body.removeChild(textarea);
    }
};

   
  const handleBack=()=>{
       const n = navigationHistory.length;
       for(let x = n-1;x>=0;x--)
       {
           if(navigationHistory[x]!='/chat')
           {
             navigate(navigationHistory[x]);
             return;
           }
       }
       navigate('/');   
  }



const handleFeed = async (feedback: string | undefined, msgId: string | undefined) => {
    if (!msgId) return;
    const currentStatus = feedbackStatus.get(msgId);
    let newStatus = feedback;

    if (currentStatus === feedback) {
        newStatus = undefined; 
    }
    setFeedbackStatus(prevStatus => {
        const newMap = new Map(prevStatus);
        if (newStatus) {
            newMap.set(msgId, newStatus as 'like' | 'dislike');
        } else {
            newMap.delete(msgId);
        }
        return newMap;
    });
    const payload={
        type: "message_review",
        chatId: chatId,
        message_id: msgId,
        like: feedback === "Like",
        dislike: feedback === "Dislike"
    };
   
    const res = await sendMessage(payload);
  
};



  return (
    <motion.div   initial={{ y: 50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      
      transition={{ type: 'spring', stiffness: 120, damping: 20 }}
      className="flex-1 flex items-center justify-center min-h-0 min-w-0 p-2"
      style={{ fontFamily: 'Poppins, sans-serif', letterSpacing: '-0.3px' }}
      >
      <div className=" relative w-full
            h-[78vh]
            min-w-[282px]
            flex flex-col
            rounded-2xl
            shadow-lg
            bg-gradient-to-br
            from-[#3E4F87]/75
            to-[#23243A]"  
        style={{
            background: 'rgb(14, 9, 24)',
    
          }}
      
      >
    <aside
  className={`
    absolute inset-0 left-0
    w-60  z-10 rounded-t-[5px] rounded-b-[5px]
    transform transition-transform duration-300
    ${sideBar ? `translate-x-0 
          border-[1.5px] border-[#714892] 
          bg-[linear-gradient(145deg,rgba(23,15,39,0.98)_27.22%,rgba(24,15,42,0.98)_91.66%)] 
          shadow-[inset_0_0_0_5px_#1A2236] ` : `-translate-x-full`}
          flex flex-col h-full
  `}
   
>
  <div className="relative h-[75px] flex flex-col overflow-hidden ">
        <div  className="flex-none h-8 flex justify-between px-2 items-center" >
         <div className="absolute top-1 left-1 flex items-center space-x-2">
           <button className="flex items-center justify-center pb-2 pl-1 pt-1 pr-1 " 
             onClick={() => {
    if (sideBar) {
      // closing
      setsideBar(false)
    } else {
      // opening
      setsideBar(true);
      handleChats();
    }
  }}
  >
              <svg width="15" height="14" viewBox="0 0 21 19" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M0.916748 8.54167C0.916748 4.92779 0.916748 3.12037 2.03991 1.99817C3.16308 0.875958 4.96954 0.875 8.58341 0.875H12.4167C16.0306 0.875 17.838 0.875 18.9602 1.99817C20.0825 3.12133 20.0834 4.92779 20.0834 8.54167V10.4583C20.0834 14.0722 20.0834 15.8796 18.9602 17.0018C17.8371 18.124 16.0306 18.125 12.4167 18.125H8.58341C4.96954 18.125 3.16212 18.125 2.03991 17.0018C0.917706 15.8787 0.916748 14.0722 0.916748 10.4583V8.54167Z" stroke="#E6E6E6" strokeWidth="1.5"/>
              <path d="M13.375 18.125V0.875" stroke="#E6E6E6" strokeWidth="1.5" strokeLinecap="round"/>
              <path d="M4.75008 11.417L3.79175 12.3753L4.75008 13.3337M9.06258 13.3337L10.0209 14.292L9.06258 15.2503M7.62508 11.417L6.18758 15.2503" stroke="#E6E6E6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>       
        </div>
        <div className="absolute top-1 right-1 flex items-center space-x-2"> 
                <button className="flex items-center justify-center pb-2 pr-1 pt-1 " 
              onClick={() =>{
                  setsideBar(false)
                  handleNewChat()}}>
            <svg width="15" height="16" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M18.875 0.526367C18.2056 0.526367 17.5476 0.788867 17.0427 1.29287L8.375 9.93262L8.1825 10.1251L8.13 10.399L7.52625 13.4615L7.255 14.746L8.53862 14.4747L11.6011 13.871L11.875 13.8185L12.0675 13.626L20.7072 4.95824C21.0691 4.59513 21.3154 4.13304 21.4151 3.6302C21.5148 3.12737 21.4634 2.60627 21.2675 2.13256C21.0716 1.65885 20.7399 1.25372 20.3141 0.968202C19.8884 0.682687 19.3876 0.529562 18.875 0.528117V0.526367ZM18.875 2.22387C19.0806 2.22387 19.281 2.32887 19.477 2.52399C19.8672 2.91424 19.8672 3.33599 19.477 3.72712L11 12.2024L9.495 12.5034L9.79687 10.9984L18.2739 2.52137C18.469 2.32624 18.6694 2.22124 18.875 2.22124V2.22387ZM0.5 4.00012V21.5001H18V9.96062L16.25 11.7106V19.7501H2.25V5.75012H10.2895L12.0395 4.00012H0.5Z" fill="#E6E6E6"/>
            </svg>
          </button>

        </div>
        </div>
          <div className='flex gap-4 mt-2 ml-4'> 
        <p className='text-[15.5px] font-bold text-[#FFFFFFB2]'> Recents</p></div>
          </div>
    <div className={`flex-1   p-2 ${sideBar ? "overflow-y-auto custom-scrollbar" :""}`}>
        {loadingChats ? (
    <div className="flex items-center gap-2 text-gray-400 p-4">
      <Loader className="w-5 h-5 animate-spin" />
      <span>Loading your chats...</span>
    </div>
  ) : (
    <div className="h-full flex flex-col pl-1 mt-2">
      <ul className="space-y-2.5">
      {sideBarChats.map(({CHATID, message,source }) => (
    <li
      key={CHATID}
      className={`px-2 py-1.5 rounded-[5px]  cursor-pointer text-white  ${chatId==CHATID && sideBar ? "bg-[#50489263]" : 
                        chatId!=CHATID && sideBar ? "hover:bg-gray-700 bg-transparent"
                        :"bg-transparent"
                      
                      }  `} 
      onClick={() =>
        {
          chrome.storage.local.set({chatId:CHATID});
          setHasFetchedHistory(false);
          onChatIdChange(CHATID)
          setNewChat(false);
          setchattitle(message);
          setProcessedMessages(new Set()); // Clear processed messages when switching chats
          lastProcessedMessageRef.current = '';
          isProcessingRef.current = false;
          historyFetchedForChatRef.current = '';
          setsideBar(false)
          }

        }
    >
      <div className='flex gap-4'>
<svg xmlns="http://www.w3.org/2000/svg" className="mt-1" width="16" height="16" viewBox="0 0 16 16" fill="none">
<g clip-path="url(#clip0_1818_1812)">
<path d="M7.70801 0.5H8.5C12.366 0.5 15.5 3.63401 15.5 7.5V7.71875C15.5 11.4639 12.4639 14.5 8.71875 14.5C7.66614 14.5 6.62802 14.2549 5.68652 13.7842L5.02246 13.4521L4.81445 13.5361L0.850586 15.1211L2.46973 10.6709L2.53516 10.4912L2.46387 10.3145L1.94434 9.01367C1.65101 8.28037 1.5 7.4978 1.5 6.70801C1.50007 3.27945 4.27945 0.500067 7.70801 0.5Z" stroke="white"/>
</g>
<defs>
<clipPath id="clip0_1818_1812">
<rect width="16" height="16" fill="white"/>
</clipPath>
</defs>
</svg>
<span className='text-[14px]'>{message}</span>


      </div>
      
    </li>
  ))}
      </ul>
      </div>
  )}        
    </div>
  </aside>

      {/* Header */}
      <div className="relative h-[75px] flex flex-col bg-[#23243A] rounded-b-none rounded-t-2xl border-b border-[color:color-mix(in_oklab,_#a1a1a1_45%_,_transparent)]  overflow-hidden "
       style={{
           background: 'rgb(14, 9, 24)',
          }}>
        <div  className="flex-none h-7 flex justify-between px-2 items-center" >
         <div className="absolute top-1 left-1 flex items-center space-x-2">
           <button className="flex items-center justify-center pb-2 pl-1 pt-1 pr-1 hover:bg-gray-700 rounded transition-colors" 
             onClick={() => {
    if (sideBar) {
      // closing
      setsideBar(false)
    } else {
      // opening
      setsideBar(true);
      handleChats();
    }
  }}
             
           >
              <svg width="15" height="14" viewBox="0 0 21 19" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M0.916748 8.54167C0.916748 4.92779 0.916748 3.12037 2.03991 1.99817C3.16308 0.875958 4.96954 0.875 8.58341 0.875H12.4167C16.0306 0.875 17.838 0.875 18.9602 1.99817C20.0825 3.12133 20.0834 4.92779 20.0834 8.54167V10.4583C20.0834 14.0722 20.0834 15.8796 18.9602 17.0018C17.8371 18.124 16.0306 18.125 12.4167 18.125H8.58341C4.96954 18.125 3.16212 18.125 2.03991 17.0018C0.917706 15.8787 0.916748 14.0722 0.916748 10.4583V8.54167Z" stroke="#E6E6E6" strokeWidth="1.5"/>
              <path d="M13.375 18.125V0.875" stroke="#E6E6E6" strokeWidth="1.5" strokeLinecap="round"/>
              <path d="M4.75008 11.417L3.79175 12.3753L4.75008 13.3337M9.06258 13.3337L10.0209 14.292L9.06258 15.2503M7.62508 11.417L6.18758 15.2503" stroke="#E6E6E6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <button className="flex items-center justify-center pb-2 pr-1 pt-1  hover:bg-gray-700 rounded transition-colors" 
              onClick={handleNewChat}>
            <svg width="15" height="16" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M18.875 0.526367C18.2056 0.526367 17.5476 0.788867 17.0427 1.29287L8.375 9.93262L8.1825 10.1251L8.13 10.399L7.52625 13.4615L7.255 14.746L8.53862 14.4747L11.6011 13.871L11.875 13.8185L12.0675 13.626L20.7072 4.95824C21.0691 4.59513 21.3154 4.13304 21.4151 3.6302C21.5148 3.12737 21.4634 2.60627 21.2675 2.13256C21.0716 1.65885 20.7399 1.25372 20.3141 0.968202C19.8884 0.682687 19.3876 0.529562 18.875 0.528117V0.526367ZM18.875 2.22387C19.0806 2.22387 19.281 2.32887 19.477 2.52399C19.8672 2.91424 19.8672 3.33599 19.477 3.72712L11 12.2024L9.495 12.5034L9.79687 10.9984L18.2739 2.52137C18.469 2.32624 18.6694 2.22124 18.875 2.22124V2.22387ZM0.5 4.00012V21.5001H18V9.96062L16.25 11.7106V19.7501H2.25V5.75012H10.2895L12.0395 4.00012H0.5Z" fill="#E6E6E6"/>
            </svg>
          </button>
        </div>

        {/* Autonomous Mode Toggle - Center */}
        <div className="absolute top-1 left-1/2 transform -translate-x-1/2 flex items-center gap-2">
          <span className="text-[11px] text-gray-300">Auto Context</span>
          <button
            onClick={() => {
              const newValue = !autonomousMode;
              setAutonomousMode(newValue);
              chrome.storage.local.set({ autonomousModeEnabled: newValue });
            }}
            className={`w-8 h-4 flex items-center rounded-full p-0.5 transition-colors ${
              autonomousMode ? 'bg-green-500' : 'bg-gray-600'
            }`}
            title={autonomousMode ? 'Autonomous Mode: ON' : 'Autonomous Mode: OFF'}
          >
            <div
              className={`bg-white w-3 h-3 rounded-full shadow-md transform transition-transform ${
                autonomousMode ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="absolute top-1 right-1 flex items-center gap-[1px]">

          <button onClick={() =>
              handleBack()
            } className="p-1 hover:bg-gray-700 rounded-full transition-colors">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M0.5 0.5L9.5 9.5M9.5 0.5L0.5 9.5" stroke="#E6E6E6" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
         </div>
        <div className="flex px-1 mt-auto mb-1 break-words overflow-hidden">
    {chattitle!=null?<p className="text-sm font-medium text-gray-200 overflow-hidden">"{chattitle}"</p>:null}
  </div>
</div>
      

    { newChat ==true ? 
      ( 
        <>
          <div className="mt-2 flex-1 flex flex-col items-center text-center">
          <h1 className="text-[18px] font-bold bg-gradient-to-r from-gray-500 to-white bg-clip-text text-transparent">
            Hi, {name} <span className="ml-1 inline-block animate-wave text-yellow-400 bg-clip-auto text-opacity-100 ">👋</span>
          </h1>
          <p className="text-gray-300 text-[16px] w-full" 
            style={{ fontFamily: 'Poppins, sans-serif' }}
          >What should we dive into today?</p>
          <img src={Logo} alt="BlazeAI Logo" className="w-24 h-16 mb-5 mt-3" />
          <div className="space-y-1">
            <p className="text-white font-medium text-[18px]" style={{ fontFamily: 'Poppins, sans-serif' }}
            >Not sure what to do?</p>
            <p className="text-gray-400 text-sm" style={{ fontFamily: 'Poppins, sans-serif' }}
            >
              Choose a prompt below or write your own to start with Duneworks AI
            </p>
          </div> 
        </div>

        {/* — Suggestions Footer */}
  {prompts==true ? (
    <div className="bg-[rgb(14,9,24)] py-4 flex space-x-3">
    {suggestions.map((text, idx) => (
    <div
      key={idx}
      className="relative flex flex-col w-full pb-9 bg-[linear-gradient(51deg,rgba(70,52,93,0.09)_0%,#352150_100%)]
       hover:bg-[#3A4155] cursor-pointer rounded-lg text-[12px] text-gray-100 shadow border border-white/20"
      onClick={()=>{
       onNewMessage(text);
       setHasFetchedHistory(true);
      }
      }
      >
      <p className="text-start leading-snug text-[13px] mt-1 ml-2">
        {text}
      </p>

      {/* Arrow + emoji flush to the bottom */}
      <div className="absolute bottom-1 left-1 right-3 flex items-center justify-between">
        <svg xmlns="http://www.w3.org/2000/svg" 
        viewBox="0 0 20 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" 
        className="w-6 h-6" aria-hidden="true"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
        <span className="w-5 mb-2 h-5 opacity-70 inline-block text-lg">🤔</span>
      </div>
    </div>
  ))}
</div>) : null}

        </>
      ) : (
  
        <div ref={chatBodyRef} className="flex-1 px-2 py-3 space-y-4 bg-transparent overflow-y-auto custom-scrollbar">
          {  newChatHeading ? (
    <div className="flex justify-center items-center h-full">
      <p className="text-lg text-gray-300">{heading}</p>
    </div>
  )   : (
        history
          .filter(msg => {
            // Hide user messages that start with §§HIDDEN§§
            if (msg.sender === 'user' && msg.text?.startsWith('§§HIDDEN§§')) {
              return false;
            }
            return true;
          })
          .map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
                {(msg.text?.trim() !== '' || (msg.attachment_filenames && msg.attachment_filenames.length > 0)) && (
              
                msg.sender === 'user'  ?  (
                <div className="flex flex-col items-end gap-2 max-w-[85%]">

                 {msg.attachment_filenames && msg.attachment_filenames.length > 0 && (
  <div className="flex flex-row flex-wrap justify-end gap-1.5 max-w-[85%]">
    {msg.attachment_filenames.map((filename, fileIdx) => (
      <div 
        key={fileIdx} 
        className="bg-gray-700 text-gray-200 px-2 py-1 rounded-md text-xs font-medium max-w-[120px] h-auto break-all"
        title={filename}
      >
        {filename}
      </div>
    ))}
  </div>
)}

          <div className="flex items-end gap-2">
              <div className="text-white text-[11px] tracking-wide
               p-2 rounded-[10px] flex flex-col break-words whitespace-pre-wrap" 
                     style={{ 
                      background: 'linear-gradient(357deg, rgba(70, 52, 93, 0.6) 11.03%, rgba(71, 35, 120, 0.36) 114.37%)', 
                      wordBreak: 'break-word'
                        }}>
                      <span>{msg.text}</span>
                    </div>
                  </div>
                  
                </div>
              ) : (
                <div className="flex flex-col items-start gap-1 max-w-[85%]">
                  <div className="bot-message-action-group group relative flex flex-col items-start">
                    
                     <div
                     className="text-gray-200
                          p-2
                          rounded-xl
                          flex flex-col
                          break-words
                          "
                     style={{
                         wordBreak: 'break-word',  overflowWrap: 'anywhere',
                     }}
                   >
<ReactMarkdown
  remarkPlugins={[remarkGfm]}
  components={{
    p: ({ node, className, children, ...props }) => (
      <p
        {...props}
        className={` text-gray-200 ml-2 text-[11.5px] ${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </p>
    ),

    /* List items */
   li: ({ node, className, children, ...props }) => (
      <li
        {...props}
        className={`ml-2 list-disc list-outside my-1  ${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </li>
    ),

    /* Headings */
   h1: ({ node, className, children, ...props }) => (
      <h1
        {...props}
        className="text-[23px] mt-3 mb-3 font-bold leading-snug"
        style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h1>
    ),
    h2: ({ node, className, children, ...props }) => (
      <h2
        {...props}
        className = "text-[19px] mt-3 mb-3 font-bold leading-snug"
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h2>
    ),
    h3: ({ node, className, children, ...props }) => (
      <h3
        {...props}
         className={`
         text-[17px] font-bold mt-3 mb-3 leading-snug
         ${className ?? ''}
       `}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h3>
    ),
    h4: ({ node, className, children, ...props }) => (
      <h4
        {...props}
        className="text-[16px] mt-3 mb-3"
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h4>
    ),
    h5: ({ node, className, children, ...props }) => (
      <h5
        {...props}
        className="text-[16px] mt-3 mb-3"
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h5>
    ),
    h6: ({ node, className, children, ...props }) => (
      <h6
        {...props}
         className="text-[15px] mt-3 mb-3 "
        style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </h6>
    ),

    /* Italics */
    em: ({ node, className, children, ...props }) => (
      <em
        {...props}
        className={`${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </em>
    ),
    hr: ({ node, className, ...props }) => (
      <hr
        {...props}
        className={`border-t-2 border-gray-600 my-4 ${className ?? ''}`}
      />
    ),
    /* Bold */
    strong: ({ node, className, children, ...props }) => (
      <strong
        {...props}
        className={` text-[13px] font-bold ${className ?? ''}`}
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </strong>
    ),

    /* Links */
    a: ({ node, className, children, ...props }) => (
      <a
        {...props}
        className=""
        target="_blank"
        rel="noopener noreferrer"
        style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </a>
    ),

    /* Inline and Block Code */
    code: ({ inline , node, className, children, ...props }:any) => {
       
      const isInline = node?.position?.start.line === node?.position?.end.line;
    
  if (isInline) {
    return (
      <code
        {...props}
        className={`bg-gray-700 text-gray-100 rounded break-words font-mono my-1 mx-1 px-1 py-0.5 ${className ?? ''}`}
      >
        {children}
      </code>
    );
  }

  return (
    <pre
      className="overflow-x-auto whitespace-pre-wrap bg-gray-800 text-gray-200 rounded-md p-4 mt-2 mb-2"
      style={{
        fontFamily:
          "Source Code Pro, Menlo, Monaco, Consolas, 'Courier New', monospace",
      }}
    >
      <code className={`font-mono ${className ?? ''}`}>{children}</code>
    </pre>
  );
},

    /* Tables */
    table: ({ node, className, children, ...props }) => (
      <div className="overflow-x-auto ">
        <table {...props} className="w-full border-collapse" style={{ fontFamily: 'Poppins, sans-serif' }}>
          {children}
        </table>
      </div>
    ),
    th: ({ node, className, children, ...props }) => (
      <th
        {...props}
        className="text-left "
       style={{ fontFamily: 'Poppins, sans-serif' }}
      >
        {children}
      </th>
    ),
    td: ({ node, className, children, ...props }) => (
      <td
        {...props}
        className=" "
style={{ fontFamily: 'Poppins, sans-serif' }}      >
        {children}
      </td>
    ),

    /* Unordered List */
   ul: ({ node, className, children, ...props }) => (
      <ul
        {...props}
        className={`list-disc list-outside  ${className ?? ''}`}
style={{ fontFamily: 'Poppins, sans-serif' }}      >
        {children}
      </ul>
    ),

    /* Ordered List */
    ol: ({ node, className, children, ...props }) => (
      <ol
        className="list-decimal list-inside "
style={{ fontFamily: 'Poppins, sans-serif' }}        {...props}
      >
        {children}
      </ol>
    ),

    /* Blockquote */
    blockquote: ({ node, className, children, ...props }) => (
      <blockquote
        {...props}
        className="  text-gray-400"
style={{ fontFamily: 'Poppins, sans-serif' }}      >
        {children}
      </blockquote>
    ),

  }}
>
  {msg.text}
</ReactMarkdown>
{msg.error && <span className="text-xs text-red-200 mt-1">Failed to send</span>}
</div>
 <div className="bot-actions-row w-full flex justify-start gap-1 mt-1 opacity-100 ">
  <button className="p-1 rounded-full hover:bg-gray-700 hover:cursor-pointer" 
        onClick={()=>{
                        handleFeed("Like" ,msg.message_id);
                      }}>
       <ThumbsUp 
            size={16} 
            className={msg.message_id?feedbackStatus.get(msg.message_id)?.toLowerCase() === 'like' ? "text-white fill-white" :
               "text-gray-400":"text-gray-400"} 
        />
         </button>
      <button className="p-1 rounded-full hover:bg-gray-700 hover:cursor-pointer"  onClick={()=>{
                        handleFeed("Dislike" ,msg.message_id);
                      }}>
        <ThumbsDown 
            size={16} 
            className={msg.message_id?feedbackStatus.get(msg.message_id)?.toLowerCase() === 'dislike' ? "text-white fill-white" 
              :"text-gray-400":"text-gray-400"}
        />
        </button>
                      {/* <button className="p-1 rounded-full hover:bg-gray-700 hover:cursor-pointer"><RefreshCw size={16} className="text-gray-400" /></button> */}
                      <button
  onClick={() => handleCopy(msg.text , msg.message_id)}
  className="p-1 rounded-full hover:bg-gray-700 hover:cursor-pointer"
  aria-label="Copy message"
>
  <Copy
    size={16}
     className={copyStatus.has(msg.message_id) ? "fill-white text-white" : "fill-none text-gray-400"}
  />
</button>

                    </div>
                  </div>
                </div>
              )
            )}
            </div>
            ))
          )}
          {isLoading && (
            <div className="flex items-center gap-2 text-gray-400">
              <Loader className="w-5 h-5 animate-spin" />
              <span>{newChat && !thinking ? "Setting your new Chat..." : newChat==false && thinking==true ?  "Thinking..." :""}</span>
            </div>
          )}
        </div>
      )}

  {errorMessage && <ErrorModal message={errorMessage} onClose={onLogout} />}
      </div>
      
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
    </motion.div>
  );
};

export default ChatScreen;