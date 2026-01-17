import { Timer } from "lucide-react";
import { useState , useEffect } from "react";

const TrialTimer = () => {
 const [timeLeft, setTimeLeft] = useState<string | null>(null);
 
 useEffect(() => {
 const calculateTimeRemaining = async () => {
 chrome.storage.local.get(['TrialStartDate', 'TrialPeriodDate'], (result) => {

const trialStartDate = new Date(result.TrialStartDate);
 const trialPeriodDays = result.TrialPeriodDate;
 const trialEndDate = new Date(trialStartDate.getTime() + trialPeriodDays * 24 * 60 * 60 * 1000);
  const now = new Date();
 const difference = trialEndDate.getTime() - now.getTime();

if (difference > 0) {
 const days = Math.floor(difference / (1000 * 60 * 60 * 24));
const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
 const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
const seconds = Math.floor((difference % (1000 * 60)) / 1000);

            if (days > 0) {
              setTimeLeft(`${days} day(s) remaining`);
           } else {
            setTimeLeft(`${hours}h ${minutes}m ${seconds}s remaining`);
}
} 
    else {
     setTimeLeft('Your Period has been expired');
}
 });
 };

 calculateTimeRemaining(); 
const timerId = setInterval(calculateTimeRemaining, 1000); 

 return () => clearInterval(timerId); 
 }, []);

 return <p className="flex-1">{timeLeft}</p>;
};

export default TrialTimer