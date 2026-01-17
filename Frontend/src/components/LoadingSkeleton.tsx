import React, { useEffect } from "react";
// import layer from "../svgs/layer.svg";
import layer1 from "../svgs/layer1.svg";
import layer2 from "../svgs/layer2.svg";
import layer3 from "../svgs/layer3.svg";

import { Loader } from "lucide-react";

const LoadingSkeleton = () => {
  

  return (
    <div className="relative overflow-hidden flex flex-col items-center justify-center min-h-screen bg-[#FAF6F1]">
      <div className="flex flex-col items-center">
        <Loader className="h-15 text-black animate-spin" />
        <p className="text-[14px] text-[#455D7D]">
          Dune works is connecting your systems...
        </p>
      </div>

      <div className="absolute inset-x-0 bottom-0 w-full h-[25vh]">
        {/* <img src={layer} className="absolute bottom-0 w-full h-[25vh] z-30" /> */}
        <img src={layer1} className="absolute bottom-0 w-full h-[25vh] z-10" />
        <img src={layer2} className="absolute bottom-0 w-full h-[15vh] z-20" />
        <img src={layer3} className="absolute bottom-0 w-full h-[20vh] z-30" />
      </div>
    </div>
  );
};

export default LoadingSkeleton;
