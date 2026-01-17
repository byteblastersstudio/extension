import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Tick from "../svgs/tick.svg"
import Arrow from "../svgs/Arrow.svg"
import Ellipse from "../svgs/Ellipse.svg"
import image from "../assets/image.png"
import tick2 from "../svgs/tick2.svg"
import shield from "../svgs/shield-tick.svg"
import next from "../svgs/next.svg"
import left from "../assets/left.png"
import close from "../assets/Close.png"
import { SubscriptIcon } from "lucide-react";


const Pricing: React.FC = () => {
  const [googleId , setGoogleId] = useState("");
  const [newJwt , setNewJwt] = useState<string>(""); 
  const [plans , setPlans] = useState([]);
  const [link , setLink] = useState([]);
  const [loading , setLoading] = useState(true);
  const [refresh  , setRefresh] = useState(false);
  
  const [subscription , setSubscription] = useState<boolean|null>(null);
   const [newUser , setNewUser] = useState<boolean|null>(null);
  
   const [id , setId] = useState("");
  const [getLink , setGetLink] = useState(false);
  const navigate = useNavigate();
  const [sessionId , setSessionId] = useState<string>("");
  
 useEffect(() => {
  chrome.storage.local.get(
    ["NewUser", "Subscription"],
    (res) => {
      if (res.NewUser !== undefined) {
        setNewUser(res.NewUser);
      }
      if (res.Subscription !== undefined) {
        setSubscription(res.Subscription);
      }
    }
  );
}, []);



const loadPlans = () => {
    setLoading(true);
    chrome.runtime.sendMessage(
      {
        type: "apiRequest",
        method: "GET" as const,
        endpoint: "/api/v1/subscription/plans",
      },
      (response) => {
        if (response.success) {
          setPlans(response.data.data)
        }
        setLoading(false);
      }
    );
  };

  useEffect(() => {
    loadPlans();
  }, []);
  

const handlePay = () => {
    if (id=="") return;
    setGetLink(true);

    chrome.runtime.sendMessage(
      {
        type: "apiRequest",
        method: "POST" as const,
        endpoint: "/api/v1/subscription/checkout",
        body: { planId:id},
      },
      (response) => {
        if (response.success) {
           setSessionId(response.data.data.sessionId);
        
          chrome.tabs.create({ url: response.data.data.url });
        } 
        setGetLink(false);
      }
    );
  };

  useEffect(() => {
    if (!sessionId) return;
    let isCancelled = false;
    let pollTimeoutId: number;
    let overallTimeoutId: number;
    const POLL_INTERVAL = 5000; 
    const MAX_WAIT = 60000;    
    overallTimeoutId = window.setTimeout(() => {
      if (!isCancelled) {
        setSessionId("");     
      }
      isCancelled = true;       
    }, MAX_WAIT);

    const poll = () => {
      if (isCancelled) return;
      chrome.runtime.sendMessage(
        {
          type: "apiRequest",
          method: "POST" as const,
          endpoint: "/api/v1/subscription/success",
          body: {sessionId:sessionId},
        },
        (response) => {
          if (isCancelled) return;

          if (response?.success && response.data.data.plan.isActive===true) {
            chrome.storage.local.set({Tour:false});
            chrome.storage.local.set({Lock:false});
            chrome.storage.local.set({NewUser:false});
            chrome.storage.local.set({Subscripticon:true});
            clearTimeout(overallTimeoutId);
            setSessionId("");      
            isCancelled = true;
            navigate('/buildsetup');
          } else {
            pollTimeoutId = window.setTimeout(poll, POLL_INTERVAL);
          }
        }
      );
    };
    poll();
    return () => {
      isCancelled = true;
      clearTimeout(pollTimeoutId);
      clearTimeout(overallTimeoutId);
    };
  }, [sessionId]);


 const handleBack =()=>{
  chrome.storage.local.get(["Step"] , (res)=>{
    if(res.Step=='5')
    {
      navigate('/chat');
    }
    else
    {
      navigate('/authentication');
    }
  })
 }
  return (
    <div className=" ml-3.75 mr-3.75 mt-1 h-[92vh] card-shadow rounded-[18px] p-2 flex flex-col shadow-[0_4px_32px_#26273c79] border border-[#9EA1A4]" style={{ backdropFilter: "blur(6px)" }}>
      <div className="flex justify-between">
       {newUser==false&&subscription==false?null:<img src={left} className="hover:cursor-pointer"  onClick={()=>{
           handleBack()
  }}/>}
       
      </div>
      <h1 className="text-white text-[15px] font-bold text-center">Pricing</h1>
       
      
      
      <div className="flex flex-col mb-2 overflow-y-auto custom-scrollbar">    
           <p className="flex items-center justify-center text-center pl-20 pr-20">Get Unlimited </p>
               <p className="flex items-center justify-center text-center pl-20 pr-20">access to all features</p>
        <img
  src={image}
  className="flex mx-auto mt-2 h-[20vh] w-auto object-contain"
/>    
         <span className="text-[#ffffff]/50 text-[10px]">What's included</span>
      <div className="inset-x-2 pl-3 pr-3 pt-2 pb-2 mt-2 mb-3 card-shadow shadow-[0_4px_32px_#26273c79]"  style={{ backdropFilter: "blur(6px)" }}>
        <ul>
        <li className="flex gap-4 mb-2"><img src={Tick} w-5 h-5/>Enjoy Unlimited Platform Usage</li>
        <li className="flex gap-4 mb-2"><img src={Tick} w-5 h-5/>Integrate with Unlimited Tools</li>
        <li className="flex gap-4 mb-2"><img src={Tick} w-5 h-5/>Get Priority Support Access</li>
        <li className="flex gap-4 mb-2"><img src={Tick} w-5 h-5/>Unlimited Root Cause Analysis</li>
      </ul>
      </div>
    {loading && (
          <div className="flex flex-1 justify-center items-center">
            <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
        

    {!loading&&!refresh&&plans.map((plan: any) => {
       
        const isSelected= id=== plan.id;

        return (
          <div
            key={plan.id}
            className={`
              flex inset-x-3 px-3 py-3 mb-2 rounded-[14px] shadow-[0_4px_32px_#26273c79]
                bg-[rgba(255,255,255,0.14)]  
              ${isSelected?'border-2 border-[#9229B4]':null}
              hover:cursor-pointer
            `}
            
            style={{
              boxShadow: `
                inset 0px 0px 8.7px -2px rgba(255, 251, 251, 0.25),
                inset 0px 0px 163.9px 59px rgba(14, 9, 24, 0.26)
              `
            }}
            onClick={() => {
              if(id===plan.id) 
                {
                  setId("");
                }
              else
              {
                setId(plan.id);
              }
            }}
          >
            <div className="flex-1 flex flex-col">
              <div className="flex items-baseline mb-2">
                <h2 className="font-bold text-[13px]">{plan.name} Plan</h2>
                  <span className="ml-2 text-[10px]">“{plan.description}"</span>
              </div>
              <div className="flex items-center gap-2">
                {/* you could compute “per-week” */}
                <div className="flex items-baseline">
                  <span className="text-[10px] font-semibold">
  {plan.slug.toLowerCase() == "monthly"
    ? `$${(plan.price / 3.5).toFixed(2)}`
    : `$${(plan.price / 45).toFixed(2)}`}
</span>
                  <span className="ml-1 text-[10px]">/week</span>
                </div>
                <img src={Arrow} alt="→" />
                <span className="font-medium text-sm">
                      <span className="text-[15px] font-semibold">
  ${plan.price}
</span>
                  <span className="ml-1 text-[15px]">/{plan.slug}</span>
                </span>
              </div>
            </div>

          
            <img
              src={ isSelected? tick2 : Ellipse}
              className="ml-2 mt-2 hover:cursor-pointer"
            
            />
          </div>
        );
      })}

      <p className="flex justify-center mt-2">HAVE A LICENSE KEY ?</p>

      <div className="flex flex-col mt-4">
            <div className="flex items-center justify-center "><img src={shield} className="w-3 h-3 mr-1"></img>
             <p className="text-[#ffffff]/50 text-[10px]">Secured with Stripe Payments</p>
            </div>
            <button
  className="
    flex items-center mt-2 justify-center
    bg-gradient-to-r from-[#410c49] to-[#251679]
    text-white font-semibold
    rounded-[10px]
    px-2 py-2
    space-x-2
    hover:opacity-90
    transition
    duration-200
  "
>
   <span
      className="flex flex-1 justify-center items-center text-[15px] text-center hover:cursor-pointer"
      onClick={handlePay}
    >
      {getLink
        ? <div className="w-5 h-5 border-4 border-white border-t-transparent rounded-full animate-spin" />
        : "Pay Now"
      }
    </span>
  {getLink==false?<img src={next} alt="arrow" className="w-4 h-4" />:null}
</button>

      </div>
    
</div>
       <div className="flex mt-auto justify-center text-white/50 text-[10px] gap-1 ">
    <span>Terms of Service</span>
    <span aria-hidden="true">·</span>
    <span>Privacy Policy</span>
  </div>
    </div>
  );
};

export default Pricing;
