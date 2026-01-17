import React, { useEffect, useState, useRef } from 'react';
import { useSelector , useDispatch } from 'react-redux';
import { selectIncident , selectTicket} from '../../store/screenSlice';
import IncidentDetailsCard, { IncidentData } from './IncidentDetailCard';
import JiraDetailsCard , {TicketsData} from "./JiraDetailsCard"
import DatadogLogsCard, { LogEntry } from './DatadogLogsCard';
import RcaCard from './RcaCard';
import { useNavigate } from 'react-router-dom';
import { Bookmark} from "lucide-react";
import { Loader } from 'lucide-react';
import left from "../../assets/left.png";
import '../../styles/view.css'
import ErrorModal from '../../ErrorModal';
interface ApiResponse {
  response?: string;
  error?: string;
  answer?:string;
  data?: any;
  success: boolean;
}
interface StorageData {
  chatId?: string;
  userId?: string;
}
interface Props{
    onLogout:()=>void;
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
if (response && response.success === false) {
    return reject(response); 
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

const RootCauseAnalysis: React.FC<Props> = ({onLogout}) => {
  const dispatch = useDispatch();
  const [tour , setTour] = useState<boolean|null>(null);
  const [next , setNext] = useState(false);
  const [back , setBack] = useState(false);
  const incident = useSelector(selectIncident);
  const ticket = useSelector(selectTicket);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
   const [rawJson, setRawJson] = useState<string>("");
  const [service , setService] = useState<string|null>();
const [getIncidents , setGetIncidents] = useState<boolean>(true);
const [getLogs, setGetLogs] = useState<boolean|null>(null);
const  [errorMessage , setErrorMessage] = useState<string|null>(null);
    useEffect(() => {
          chrome.storage.local.get("Tour", (res) => {
            if(res.Tour!==undefined) setTour(res.Tour);
        });
               chrome.storage.local.get("selectedNames", (res) => {
             if(res.selectedNames!==undefined)
             {
                setService(res.selectedNames.incident[0]);
             }
        });
        chrome.storage.local.get("GetIncidents", (res) => {
          setGetIncidents(res.GetIncidents ?? true);
        });
        chrome.storage.local.get("GetLogs", (res) => {
          setGetLogs(res.GetLogs ?? true);
        });
        const onStorageChange = (
          changes: Record<string, chrome.storage.StorageChange>,
          area: string
        ) => {
          if (area === "local" && changes.GetIncidents) {
            setGetIncidents(changes.GetIncidents.newValue as boolean);
          }
          if (area === "local" && changes.GetLogs) {
            setGetLogs(changes.GetLogs.newValue as boolean);
          }
        };
        chrome.storage.onChanged.addListener(onStorageChange);
        return () => {
          chrome.storage.onChanged.removeListener(onStorageChange);
        };

      }, []);
const [rawIncidentJson, setRawIncidentJson] = useState<string>("");// i am setting the incident details here
const [combine , setCombine] = useState<string>("");
  const [showActions, setShowActions] = useState(false);
  const [clicked , setClicked] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 810);
  const [userId , setUserId] = useState("");
  const [chatId , setChatId] = useState("");
  const [rca , setRca] = useState("");
  const [isLoadingRca, setIsLoadingRca] = useState<boolean>(false);
  // Get the navigate function from react-router-dom
 let newMessage = "";
 const [posted , setPosted] = useState(false);
  const navigate = useNavigate();
function extractAnswer(raw: string): string {
  const parts = raw.split(/Answer:\s*/);
  const answer = parts.length > 1 ? parts.slice(1).join('Answer:').trim() : raw.trim();
  const noLeadingFence = answer.replace(/^```(?:\w*\n)?\s*/, '');
  const noTrailingFence = noLeadingFence.replace(/\s*```$/, '');
  return decodeUtfEmojis(noTrailingFence.trim());
}
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 810);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);
  // Fetch Datadog logs based on the incident's created_at

 
  

useEffect(() => {
  const doRca = async () => {
    try {
        if (tour==false) {
        chrome.runtime.sendMessage(
      {
        type: "chat_create"
      },
      (response) => {
//          console.log("CHAT CREATE 3 " , response)
        if (response.success) {
          const newchatId = response.data.chat_id;
          chrome.storage.local.set({ chatId: newchatId }, () => {
          setChatId(newchatId);
          });
         }
         else
         {
//             console.log("Could not create chatid");
         }
    }
    );
      }     
       
      if(!incident&&!ticket)
        {  
            // console.log("Found none");
             return;
        }
      if(getLogs==true)
      {
          
      const logsResponse: any = await new Promise((resolve) =>
       {
         if(incident?.createdAt)
       { 
          const epoch = new Date(incident.createdAt).getTime();
        //   console.log("Requset sent");
         chrome.runtime.sendMessage(
          {
            action: 'fetchDatadogLogs',
            from: epoch - 5 * 60 * 1000,
            to: epoch + 1 * 60 * 1000,
          },
          resolve
        )
       }
       else if(ticket?.created)
       {
          const epoch = new Date(ticket.created).getTime();
        //   console.log("Requset sent");
         chrome.runtime.sendMessage(
          {
            action: 'fetchDatadogLogs',
            from: epoch - 5 * 60 * 1000,
            to: epoch + 1 * 60 * 1000,
          },
          resolve
        )
       }
    }
      );
      const logsObj = logsResponse.data;
      setLogs(logsObj);
// console.log("LogsObs" , logsObj);
      if(incident) 
       {
        const combinedPayload = JSON.stringify({ ...incident, logs: logsObj }); 
      setCombine(combinedPayload);
       }
       else if(ticket)
       {
          const combinedPayload = JSON.stringify({ ...ticket, logs: logsObj }); 
          setCombine(combinedPayload);
       }
    }
       

    } catch (err) {
    if(String((err as Error).message).toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue")
           return;
        }

    }
  };
  doRca();
}, [incident , ticket , getIncidents ,getLogs]);


useEffect(()=>{
 if(combine.length==0||chatId==undefined) return;
 const msg = `Store and analyse these incident or ticket details for future reference ${combine}`;
 const store =async()=>{
    try{
 const response = await sendMessage({
          type: "chat",
          chatId: chatId,
          message: msg
        });
    }
    catch(err){
        if(String((err as Error).message).toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue")
           return;
        }
    }
 }
 store();
},[combine , chatId])

useEffect(()=>{
    if(clicked==false||chatId==undefined||combine.length==0) return;
    setIsLoadingRca(true);
   const fetch =async()=>{
    const  msg = `Please provide me the RCA for ${combine}`;
    // console.log("Asking" , msg);
    try{
 const response = await sendMessage({
          type: "chat",
          chatId: chatId,
          message: msg
        });
         if(response.success)
         {
              const reply = extractAnswer(response.answer|| 'No response');
       setIsLoadingRca(false);  
       setClicked(false);
       setRca(reply);
         }
         else{
            console.log("ERROR" , response.error);
         setIsLoadingRca(false);  
       setClicked(false);
         }
    //   console.log("Answer" , response);
    }
    catch(err){
        setIsLoadingRca(false);  
       setClicked(false);
        if(String((err as Error).message).toLowerCase()=="authentication required. please log in.")
        {
           setErrorMessage("Your session has been expired. Pls Login to continue")
           return;
        }
        console.log("ERROR" , err);
         
    }  
 }
  fetch();

},[clicked , chatId , combine])


const getTypeBadgeColor = (urgency: string): string => {
switch (urgency.toLowerCase()) {
case "critical":
return "text-red ml-2 text-[10px] font-bold";
case "high":
return "text-red-400 ml-2 text-[10px] font-bold";
case "medium":
return "text-yellow ml-2 text-[10px] font-bold";
case "low":
return "text-blue ml-2 text-[10px] font-bold";
default:
return "text-white";
}};
const renderField = (label: string, value: string) => (
<li className="list-disc list-inside">
<span className="font-medium text-xs md:text-sm break-words filter blur-[3px]">{label}:</span>
<span className="ml-1 text-xs md:text-sm break-words filter blur-[3px]">{value}</span>
</li>
);

function getTimePassedString(createdAt: string) {
const now = new Date();
const createdDate = new Date(createdAt);
const diffMs = now.getTime() - createdDate.getTime();
if (diffMs < 0) return "0 minutes";
const diffMins = Math.floor(diffMs / 60000);
const days    = Math.floor(diffMins / 1440);
const hours   = Math.floor((diffMins % 1440) / 60);
const minutes = diffMins % 60;
const parts: string[] = [];
if (days > 0) parts.push(`${days} day${days > 1 ? "s" : ""}`);
if (days==0&&hours > 0) parts.push(`${hours} hr${hours > 1 ? "s" : ""}`);
if (days==0&&minutes > 0) parts.push(`${minutes} min${minutes > 1 ? "s" : ""}`);
return parts.length > 0 ? parts.join(", ") : "0 minutes";
}

const handleBack=()=>{
if(next==false)
{
chrome.storage.local.set({Step:2});
navigate('/active-incidents');
}
else
{
 chrome.storage.local.set({Step:3});
setNext(false);
}
}
const handleNext=()=>{
if(next==false)
{
chrome.storage.local.set({Step:4});
setNext(true);
}
else{
chrome.storage.local.set({Step:3});
navigate('/chat');
}
}
return tour==false?(
    <>
    <div
ref={containerRef}
className="ml-3.75 mr-3.75 w-[full] mt-1 h-[78vh] card-shadow rounded-[18px] p-1 flex flex-col justify-center shadow-[0_4px_32px_#26273c79] border border-[#9EA1A4]"
style={{ backdropFilter: "blur(6px)" }}
>
<div className="flex justify-between ml-1 mt-1 mb-2">
{<img src={left} className="hover:cursor-pointer"  onClick={()=>{
navigate('/active-incidents');
}}/>}
</div>
<div className="flex items-center justify-between flex-wrap">
<h1 className="text-lg md:text-xl font-bold ml-1 mb-2 md:mb-0">{incident?`"${incident.title}"`:``}</h1>    
</div>
<div className="flex items-center flex-wrap gap-2">
<span
className={incident ? getTypeBadgeColor(incident.urgency) : ''}
>
{incident?`!${incident.urgency.toUpperCase()}`:``}
</span>
<span className="text-gray-400 text-[10px]">
{incident
? `Reported ${getTimePassedString(incident.createdAt)} ago`
: ``
}
</span>
</div>
<div className="flex-1 overflow-y-auto space-y-6 mt-4 custom-scrollbar">
{service?.toLowerCase() === "pagerduty" ? (
<>
{incident ? 
  (
<IncidentDetailsCard incident={incident as Partial<IncidentData>} />
  ):
  (<p className="text-gray-400">No incident selected.</p>
   )}

{logs && logs.length > 0 ? (
   <DatadogLogsCard logs={logs} />
    ):
    (<p className="text-gray-400">No Log Details.</p>
)}

{isLoadingRca && clicked ? 
(<div className="flex items-center justify-center py-8">
 <Loader className="w-6 h-6 text-gray-400 animate-spin" />
</div>
):
(
rca && <RcaCard rca={rca} />
)}
</>
):
service?.toLowerCase() === "jira" ? (
<>
{ticket ? (
<JiraDetailsCard
ticket={ticket as Partial<TicketsData>}
/>
):(
<p className="text-gray-400">No ticket selected.</p>
)}
{logs && logs.length > 0 ? (
   <DatadogLogsCard logs={logs} />
    ):
    (<p className="text-gray-400">No Log Details.</p>
)}

{isLoadingRca && clicked ? 
(<div className="flex items-center justify-center py-8">
 <Loader className="w-6 h-6 text-gray-400 animate-spin" />
</div>
):
(
rca && <RcaCard rca={rca} />
)}
</>
):(
<p className="text-gray-400">Select a service to view details.</p>

  )}

</div>  

{!clicked &&  !rca && (
<div className="flex justify-center">
    <button
            className="mt-2 mb-2 px-4 py-1 bg-gradient-to-r from-[#DD00FF] to-[#5031FF] hover:cursor-pointer
             text-white rounded"
            onClick={() => setClicked(true)}
          >
            Get the RCA
          </button>
</div>
        )}
<style>{`
.custom-scrollbar::-webkit-scrollbar { width: 7px; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }
.custom-scrollbar { scrollbar-width: thin; scrollbar-color: #353B52 #23243A; }
}
`}</style>

</div>
 {errorMessage && <ErrorModal message={errorMessage} onClose={onLogout} />}
</>



):
( <div
className="relative ml-3.75 backdrop-blur-[3.0999999046325684px] mr-3.75 w-[full] mt-1 h-[78vh] card-shadow rounded-[18px] p-1 flex flex-col shadow-[0_4px_32px_#26273c79] border border-[rgba(255,255,255,0.12)]"
>
<div className={`
absolute w-70

    ${next==false ? 'top-[15vh]' : 'top-[55vh]'}

    left-2

    right-0

    p-3 pb-1

    bg-[#D4D7D8]

    border-2

    border-white/20

    rounded-2xl

    z-50

  `}

  >    

         

        <p className="text-sm text-black text-center mb-2">

       {next === false

    ? "Get a detailed overview of the incident — from root cause to impact — along possible fixes to take immediate action."

    : "Need help? Just ask the chatbot to speed up your incident resolution."

  }

     

        </p>

     

      <div className="flex justify-between ml-2 mr-2">

        <button

          onClick={()=>{
              handleBack()
          }} className="px-8 py-2 !bg-white rounded-lg
                     text-sm font-medium text-black hover:bg-white/10 hover:cursor-pointer transition ">
          Back
        </button>

        <button

          onClick={()=>{  

                 handleNext()

          }}

          className="px-8 py-2 bg-[#2F265A] text-white rounded-lg

                     text-sm font-medium hover:brightness-90 hover:cursor-pointer transition"

        >

          Next

        </button>

      </div>

      <div className="flex w-full text-black mt-1 items-center justify-center"> {next === false

    ? "3 of 5"

    : "4 of 5"

  } </div>

    </div>

  <div

    className="

      absolute inset-0

       bg-[#080808]/30            /* covers entire parent */            

      z-10                       /* behind the tour card */

      pointer-events-none        /* clicks pass through */

    "

  />

      {/* Header: Title and Actions */}

      <div className="flex z-50 items-center justify-between flex-wrap">

        <h1 className="text-lg md:text-xl font-bold ml-1 mb-2 md:mb-0">" Order Api Down "</h1>    

      </div>

      <div className="flex z-50 items-center flex-wrap gap-2">

        <span

  className="text-[#FFCD29] ml-2 text-[10px] font-bold"

>

! Major

</span>

        <span className="text-gray-400 text-[10px]">

   Reported 20 mins ago

</span>

 

 <Bookmark size={13} />

       {/* <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 17 17" fill="none" >

<path d="M8.72363 11.7249L6.07588 13.8719C5.69433 14.0362 5.3319 14.0046 4.98859 13.777C4.64529 13.5498 4.47363 13.2323 4.47363 12.8243V4.72377C4.47363 4.39746 4.58295 4.12523 4.80159 3.90706C5.02023 3.68889 5.29247 3.57957 5.6183 3.5791H11.8297C12.1555 3.5791 12.4277 3.68842 12.6464 3.90706C12.865 4.1257 12.9741 4.39793 12.9736 4.72377V12.8243C12.9736 13.2323 12.802 13.5498 12.4587 13.777C12.1154 14.0046 11.7529 14.0362 11.3714 13.8719L8.72363 11.7249ZM8.72363 10.6624L11.6526 13.2011C11.7976 13.2649 11.9359 13.2514 12.0677 13.1607C12.1994 13.0696 12.2653 12.9468 12.2653 12.7924V4.72448C12.2653 4.61539 12.22 4.51528 12.1293 4.42414C12.0386 4.333 11.9385 4.28743 11.829 4.28743H5.6183C5.50922 4.28743 5.40911 4.33277 5.31797 4.42343C5.22683 4.5141 5.18149 4.61421 5.18197 4.72377V12.7931C5.18197 12.9475 5.24784 13.0701 5.37959 13.1607C5.51134 13.2514 5.6497 13.2649 5.79467 13.2011L8.72363 10.6624ZM8.72363 4.28743H5.18197H12.2653H8.72363Z" fill="white"/>

</svg>  */}



        </div>

      {/* Main Content Area */}

      <div className="flex-1 overflow-y-auto space-y-6 mt-4 custom-scrollbar">

        <div className="p-2 rounded-lg text-white shadow-md">

      <div className="flex  mb-2  w-full">

              <h1 className="text-xl text-start font-semibold mb-2 filter blur-[3px]">Incident summary</h1>



      </div>

      <div className="overflow-x-auto">

        <ul className="space-y-1">

          {renderField('ID', "1545648489464")}

          {renderField('Incident Number' , "65648451651314")}

          {renderField('Title', "Order API Down")}

          {renderField('Root Cause', "Failiure")}

          {renderField('Description',"API is down")}

          {renderField('Status', "Major")}

          {renderField('Incident Key', "pld54646dkmfv")}

          {renderField('Assigned To', "Ayush")}

          {renderField('Assigned Via', "Abhinav")}

          {renderField('Created At', "29/10/2025")}

       

        </ul>

      </div>

    </div>

         <div className=" p-2 rounded-lg text-white  shadow-md">

        <div className="flex mb-2 w-full">

              <h1 className="text-xl text-start font-semibold mb-2 filter blur-[3px]">Log Details</h1>



      </div>

   

        <div className="space-y-4">

       

              <ul

                className=" list-disc list-inside rounded-lg shadow-sm  w-full break-words text-xs space-y-2 filter blur-[3px]"

              >

                <li>

                  <span className="font-medium filter blur-[3px]">Event ID:</span>519865165165

                </li>

                <li>

                  <span className="font-medium filter blur-[3px]">Datadog Index:</span> 16161630255

                </li>

                <li>

                  <span className="font-medium filter blur-[3px]">Status:</span> Major

                </li>

                <li>

                  <span className="font-medium filter blur-[3px]">Timestamp:</span> 20/10/2025

                </li>

                <li className="filter blur-[3px]">

                  <span className="font-mediumfilter blur-[3px]">Message:</span> HIgh Api failiure

                </li>

                <li>

                  <span className="font-medium filter blur-[3px]">Random Draw:</span>{' '}

                   randomDraw

                </li>

                <li>

                  <span className="font-medium filter blur-[3px]">Lambda ARN:</span>{' '}

                     custom

                </li>

               

                <li>

                  <span className="font-medium">Log Details:</span>

                  <ul className="list-disc list-inside ml-4 space-y-1 break-words filter blur-[3px]">

                    <li>

                      <span className="font-medium">Owner:</span>{' '}

                       Ayush

                    </li>

                    <li>

                      <span className="font-medium filter blur-[3px]">Log Group:</span>{' '}

                       DuneWorks AI

                    </li>

                    <li>

                      <span className="font-medium filter blur-[3px]">Log Stream:</span>{' '}

                      Streaming

                    </li>

                  </ul>

                </li>

              </ul>

           

         

        </div>

       </div>



       

       

      {isLoadingRca&& clicked

  ? (

    <div className="flex items-center justify-center py-8">

      <Loader className="w-6 h-6 text-gray-400 animate-spin" />

    </div>

  )

  : (

    rca && <RcaCard rca={rca} />

  )

}

     

       

       

     

      </div>

      {!clicked &&  !rca && (//show the button only when it is not clicked which means clicked == false and the rca is not fetched which means rca == null

          <div className="flex justify-center">

          <button

            className="mt-2 mb-2 px-4 py-1  bg-[linear-gradient(268deg,_rgba(28,47,170,1),_rgba(82,38,170,1),_rgba(135,28,170,1))]

             text-white rounded"

            onClick={() => setClicked(true)}

          >

           <span className='filter blur-[3px]'>Get the RCA</span>

          </button>

          </div>

        )}

       

            <style>{`

        .custom-scrollbar::-webkit-scrollbar { width: 7px; }

        .custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }

        .custom-scrollbar { scrollbar-width: thin; scrollbar-color: #353B52 #23243A; }

        }

      `}</style>

    </div> 
)

  ;

};



export default RootCauseAnalysis; 