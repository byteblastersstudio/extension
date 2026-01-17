import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useNavigation } from "./NavigationContext";
import { Menu, ChevronRight, ChevronLeft } from "lucide-react";

const Breadcrumbs: React.FC = () => {
  const { routeHistory, isHistoryLoaded } = useNavigation();
  const [isMobile, setIsMobile] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const navigate = useNavigate();
  const labelMap: { [key: string]: string } = {
    "/landingPage": "Landing Page",
    "/buildsetup": "Build Setup",
    "/login-to-services": "System Management",
    "/active-incidents": "Active Incidents",
    "/active-incidents/rootcauseanalysis": "Root Cause Analysis",
    "/resolved-details": "Resolved Details",
    "/AWSCredentials": "AWS Credentials",
    "/authentication": "Authentication",
    "/feedback-form": "Feedback Form",
    "/notification": "Notifications",
    "/saved-incidents": "Saved",
    "/active-incidents/resolved-incidents": "Resolved Incidents",
    "/active-incidents/resolved-incidents/resolved-details": "Resolved Details",
    "/active-incidents/rootcauseanalysis/community-services":
      "Community Services",
    "/memos": "Memo",
    "/chat": "Trailblazer",
  };

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 670);
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  if (!isHistoryLoaded) {
    return null;
  }

  return (
    <nav>
      {/* <button
        onClick={() => navigate(-1)}
        className="flex items-center text-white hover:text-blue-400 disabled:opacity-50"
      >
        <ChevronLeft className="w-6 h-6 mr-1" />
        <span className="hidden sm:inline">Back</span>
      </button>
      <button
        onClick={() => navigate(1)}
        className="flex items-center text-white hover:text-blue-400 disabled:opacity-50"
      >
        <span className="hidden sm:inline">Forward</span>
        <ChevronRight className="w-6 h-6 ml-1" />
      </button> */}
    </nav>
  );
};

export default Breadcrumbs;
