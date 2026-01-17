import React, { useEffect } from "react";
import { motion } from "framer-motion";
import "../styles/glow.css";
import Lamp from "../assets/Lamp.png";
import Light from "../svgs/Lighting.svg";
import LampLight from "../svgs/LampLight.svg";

interface logout{
  onLogout: ()=> void;
}
const Coming = ({onLogout}:logout) => {
  useEffect(() => {
    chrome.storage.local.set({ Landing: false });
  }, []);

  return (
    <motion.div
      className="w-screen h-screen  flex flex-col justify-start items-center bg-[#0A061C] "
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <header className="text-center w-full
       max-w-[800px] flex justify-center">
        <div className="px-2 py-1 ">
          <img src={Lamp}  alt="Lamp" className="inline-block h-20" style={{
              height: 'clamp(3rem, 10vh, 5rem)'  
            }}/>
        </div>
      </header>
    <div className="relative w-full max-w-[800px] h-0">
    <img
      src={Light}
      alt="Light glow"
       
      className=" 
        absolute
        top-0     
        left-1/2
        transform -translate-x-1/2
        left-[calc(50%+3%)]
        -mt-11
      "
      style={{
            width: 'clamp(9rem, 13vh, 13rem)',
          }}
    />
  </div>
  <div className="flex flex-1 flex-col justify-center items-center w-full overflow-y-auto px-4">
    <div style={{
          width: 'clamp(12rem, 30vh, 20rem)',  // Responsive container
          height: 'auto',
          marginTop: 'clamp(1rem, 5vh, 3rem)'
        }}> 
        <svg className="w-60 h-50  mx-auto"  style={{ width: '100%', height: '100%' }} viewBox="0 0 321 161" fill="none" xmlns="http://www.w3.org/2000/svg">
<g filter="url(#filter0_d_2371_4744)">
<path d="M39.5022 62.12C31.0755 62.12 24.1155 59.32 18.6222 53.72C13.1289 48.12 10.3822 41.2133 10.3822 33C10.3822 24.7333 13.1289 17.8267 18.6222 12.28C24.1155 6.68 31.0755 3.88 39.5022 3.88C44.5689 3.88 49.2355 5.08 53.5022 7.48C57.8222 9.82667 61.1822 13.0267 63.5822 17.08L54.0622 22.6C52.6755 20.0933 50.7022 18.1467 48.1422 16.76C45.5822 15.32 42.7022 14.6 39.5022 14.6C34.0622 14.6 29.6622 16.3067 26.3022 19.72C22.9955 23.1333 21.3422 27.56 21.3422 33C21.3422 38.3867 22.9955 42.7867 26.3022 46.2C29.6622 49.6133 34.0622 51.32 39.5022 51.32C42.7022 51.32 45.5822 50.6267 48.1422 49.24C50.7555 47.8 52.7289 45.8533 54.0622 43.4L63.5822 48.92C61.1822 52.9733 57.8489 56.2 53.5822 58.6C49.3155 60.9467 44.6222 62.12 39.5022 62.12ZM114.537 53.72C108.884 59.32 102.004 62.12 93.8972 62.12C85.7905 62.12 78.9105 59.32 73.2572 53.72C67.6572 48.0667 64.8572 41.16 64.8572 33C64.8572 24.84 67.6572 17.96 73.2572 12.36C78.9105 6.70666 85.7905 3.88 93.8972 3.88C102.004 3.88 108.884 6.70666 114.537 12.36C120.191 17.96 123.017 24.84 123.017 33C123.017 41.16 120.191 48.0667 114.537 53.72ZM81.0172 46.2C84.4839 49.6133 88.7772 51.32 93.8972 51.32C99.0172 51.32 103.311 49.6133 106.777 46.2C110.244 42.7333 111.977 38.3333 111.977 33C111.977 27.6667 110.244 23.2667 106.777 19.8C103.311 16.3333 99.0172 14.6 93.8972 14.6C88.7772 14.6 84.4839 16.3333 81.0172 19.8C77.5505 23.2667 75.8172 27.6667 75.8172 33C75.8172 38.3333 77.5505 42.7333 81.0172 46.2ZM183.177 5V61H172.217V24.68L156.457 50.68H155.177L139.417 24.76V61H128.377V5H139.737L155.817 31.48L171.817 5H183.177ZM191.211 5H202.251V61H191.211V5ZM242.617 5H253.657V61H245.257L221.257 26.76V61H210.217V5H218.617L242.617 39.16V5ZM316.605 30.92V35.24C316.605 43.24 314.045 49.72 308.925 54.68C303.805 59.64 297.192 62.12 289.085 62.12C280.445 62.12 273.272 59.32 267.565 53.72C261.912 48.0667 259.085 41.1867 259.085 33.08C259.085 24.92 261.885 18.0133 267.485 12.36C273.139 6.70666 280.125 3.88 288.445 3.88C293.672 3.88 298.445 5.08 302.765 7.48C307.085 9.82667 310.445 12.9733 312.845 16.92L303.405 22.36C302.072 20.0667 300.045 18.2 297.325 16.76C294.659 15.32 291.672 14.6 288.365 14.6C283.032 14.6 278.632 16.36 275.165 19.88C271.752 23.3467 270.045 27.7467 270.045 33.08C270.045 38.36 271.779 42.7333 275.245 46.2C278.765 49.6133 283.405 51.32 289.165 51.32C293.432 51.32 296.952 50.3867 299.725 48.52C302.552 46.6 304.472 43.9867 305.485 40.68H288.525V30.92H316.605ZM78.0216 149.12C72.4749 149.12 67.8082 147.893 64.0216 145.44C60.2349 142.933 57.5682 139.547 56.0216 135.28L65.4616 129.76C67.6482 135.467 71.9416 138.32 78.3416 138.32C81.4349 138.32 83.7016 137.76 85.1416 136.64C86.5816 135.52 87.3016 134.107 87.3016 132.4C87.3016 130.427 86.4216 128.907 84.6616 127.84C82.9016 126.72 79.7549 125.52 75.2216 124.24C72.7149 123.493 70.5816 122.747 68.8216 122C67.1149 121.253 65.3816 120.267 63.6216 119.04C61.9149 117.76 60.6082 116.16 59.7016 114.24C58.7949 112.32 58.3416 110.08 58.3416 107.52C58.3416 102.453 60.1282 98.4267 63.7016 95.44C67.3282 92.4 71.6749 90.88 76.7416 90.88C81.2749 90.88 85.2482 92 88.6616 94.24C92.1282 96.4267 94.8216 99.4933 96.7416 103.44L87.4616 108.8C85.2216 104 81.6482 101.6 76.7416 101.6C74.4482 101.6 72.6349 102.133 71.3016 103.2C70.0216 104.213 69.3816 105.547 69.3816 107.2C69.3816 108.96 70.1016 110.4 71.5416 111.52C73.0349 112.587 75.8616 113.76 80.0216 115.04C81.7282 115.573 83.0082 116 83.8616 116.32C84.7682 116.587 85.9682 117.04 87.4616 117.68C89.0082 118.267 90.1816 118.827 90.9816 119.36C91.8349 119.893 92.7949 120.613 93.8616 121.52C94.9282 122.427 95.7282 123.36 96.2616 124.32C96.8482 125.28 97.3282 126.453 97.7016 127.84C98.1282 129.173 98.3416 130.64 98.3416 132.24C98.3416 137.413 96.4482 141.52 92.6616 144.56C88.9282 147.6 84.0482 149.12 78.0216 149.12ZM149.872 140.72C144.218 146.32 137.338 149.12 129.232 149.12C121.125 149.12 114.245 146.32 108.592 140.72C102.992 135.067 100.192 128.16 100.192 120C100.192 111.84 102.992 104.96 108.592 99.36C114.245 93.7067 121.125 90.88 129.232 90.88C137.338 90.88 144.218 93.7067 149.872 99.36C155.525 104.96 158.352 111.84 158.352 120C158.352 128.16 155.525 135.067 149.872 140.72ZM116.352 133.2C119.818 136.613 124.112 138.32 129.232 138.32C134.352 138.32 138.645 136.613 142.112 133.2C145.578 129.733 147.312 125.333 147.312 120C147.312 114.667 145.578 110.267 142.112 106.8C138.645 103.333 134.352 101.6 129.232 101.6C124.112 101.6 119.818 103.333 116.352 106.8C112.885 110.267 111.152 114.667 111.152 120C111.152 125.333 112.885 129.733 116.352 133.2ZM210.831 140.72C205.178 146.32 198.298 149.12 190.191 149.12C182.084 149.12 175.204 146.32 169.551 140.72C163.951 135.067 161.151 128.16 161.151 120C161.151 111.84 163.951 104.96 169.551 99.36C175.204 93.7067 182.084 90.88 190.191 90.88C198.298 90.88 205.178 93.7067 210.831 99.36C216.484 104.96 219.311 111.84 219.311 120C219.311 128.16 216.484 135.067 210.831 140.72ZM177.311 133.2C180.778 136.613 185.071 138.32 190.191 138.32C195.311 138.32 199.604 136.613 203.071 133.2C206.538 129.733 208.271 125.333 208.271 120C208.271 114.667 206.538 110.267 203.071 106.8C199.604 103.333 195.311 101.6 190.191 101.6C185.071 101.6 180.778 103.333 177.311 106.8C173.844 110.267 172.111 114.667 172.111 120C172.111 125.333 173.844 129.733 177.311 133.2ZM257.07 92H268.11V148H259.71L235.71 113.76V148H224.67V92H233.07L257.07 126.16V92Z" fill="url(#paint0_linear_2371_4744)"/>
</g>
<defs>
<filter id="filter0_d_2371_4744" x="0.48208" y="0.980005" width="320.023" height="159.04" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
<feFlood flood-opacity="0" result="BackgroundImageFix"/>
<feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
<feOffset dx="-3" dy="4"/>
<feGaussianBlur stdDeviation="3.45"/>
<feComposite in2="hardAlpha" operator="out"/>
<feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 0.956731 0 0 0 0 0.956731 0 0 0 0.45 0"/>
<feBlend mode="normal" in2="BackgroundImageFix" result="effect1_dropShadow_2371_4744"/>
<feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow_2371_4744" result="shape"/>
</filter>
<linearGradient id="paint0_linear_2371_4744" x1="106.5" y1="28" x2="35.9272" y2="170.27" gradientUnits="userSpaceOnUse">
<stop stop-color="white"/>
<stop offset="0.296955" stop-color="#999999"/>
</linearGradient>
</defs>
</svg></div>
    
<h2 className="mt-4 text-white px-18 py-0 font-semibold text-center" style={{
              fontSize: 'clamp(0.8rem, 2vh, 1.2rem)',  // Responsive heading
              padding: '0 clamp(1rem, 2vw, 2rem)'
            }}>
  You’re In! DuneWorks AI is Almost Ready
</h2>
      <div className="mt-4 w-full text-center space-y-2 text-gray-300"   style={{ fontSize: 'clamp(0.7rem, 1.8vh, 1rem)' }}> 
        <p className="px-15  py-0">
          We’re putting some final changes on your AI-powered incident assistant.
        </p>
        <p className="px-11 mx-auto py-0">
          As an early user, you’ll be among the first to experience it.
        </p>
      </div>
      <div className="mt-4 w-full text-center space-y-2 text-gray-500"   style={{ fontSize: 'clamp(0.7rem, 1.8vh, 1rem)' }}> 
        <p className="px-1  py-0">
          Activation may take up to 1–2 hours as we securely connect your services. This ensures a smooth first experience.
        </p>
      </div>
    <div className="mt-auto">
        <button className="glow-login mt-4 px-3 py-1 text-[0.7rem] 
        font-medium rounded-[5px] border- text-white mb-1 hover:opacity-85 
        transition-opacity inline-flex items-center gap-2" onClick={onLogout}>Logout</button>
         
    </div>
  </div>
 
       <footer className="flex-shrink-0  flex flex-col items-center" style={{
            width: 'clamp(15rem, 20vh, 18rem)',  // Responsive footer image
            marginBottom: 'clamp(-0.5rem, -1vh, -0.25rem)'
          }} >
        <img src={LampLight} alt="decorative ellipse" className="w-70 mb-[-0.9rem]" />
        <span className="text-[0.6rem] mb-2 bg-gradient-to-r from-[#B9AFF3] to-[#999999] bg-clip-text text-transparent">
          v1.0.0.0 | DuneWorks AI
        </span>
      </footer>
      
    </motion.div>
    
  );
};

export default Coming;
