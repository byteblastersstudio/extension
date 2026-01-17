import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const HomeChatScreen: React.FC = () => {
 const navigate = useNavigate();

 return (

<div className="flex-1 flex items-center justify-center p-4 bg-[#0E0918]"> 
    
    <div className="relative w-full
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
    
          }}>
      <div className="relative h-[75px]  bg-[#23243A] flex-shrink-0 rounded-2xl"
        style={{
             background: 'rgb(14, 9, 24)',
          }}>
          <div className="absolute top-2 left-2 flex items-center space-x-2">
            <button className="flex items-center justify-center pb-2 pl-1 pt-1 pr-1 hover:bg-gray-700 rounded transition-colors">
              <svg width="15" height="14" viewBox="0 0 21 19" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0.916748 8.54167C0.916748 4.92779 0.916748 3.12037 2.03991 1.99817C3.16308 0.875958 4.96954 0.875 8.58341 0.875H12.4167C16.0306 0.875 17.838 0.875 18.9602 1.99817C20.0825 3.12133 20.0834 4.92779 20.0834 8.54167V10.4583C20.0834 14.0722 20.0834 15.8796 18.9602 17.0018C17.8371 18.124 16.0306 18.125 12.4167 18.125H8.58341C4.96954 18.125 3.16212 18.125 2.03991 17.0018C0.917706 15.8787 0.916748 14.0722 0.916748 10.4583V8.54167Z" stroke="#E6E6E6" strokeWidth="1.5"/>
                <path d="M13.375 18.125V0.875" stroke="#E6E6E6" strokeWidth="1.5" strokeLinecap="round"/>
                <path d="M4.75008 11.417L3.79175 12.3753L4.75008 13.3337M9.06258 13.3337L10.0209 14.292L9.06258 15.2503M7.62508 11.417L6.18758 15.2503" stroke="#E6E6E6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <button className="flex items-center justify-center pb-2 pr-1 pt-1  hover:bg-gray-700 rounded transition-colors">
              <svg width="15" height="16" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M18.875 0.526367C18.2056 0.526367 17.5476 0.788867 17.0427 1.29287L8.375 9.93262L8.1825 10.1251L8.13 10.399L7.52625 13.4615L7.255 14.746L8.53862 14.4747L11.6011 13.871L11.875 13.8185L12.0675 13.626L20.7072 4.95824C21.0691 4.59513 21.3154 4.13304 21.4151 3.6302C21.5148 3.12737 21.4634 2.60627 21.2675 2.13256C21.0716 1.65885 20.7399 1.25372 20.3141 0.968202C19.8884 0.682687 19.3876 0.529562 18.875 0.528117V0.526367ZM18.875 2.22387C19.0806 2.22387 19.281 2.32887 19.477 2.52399C19.8672 2.91424 19.8672 3.33599 19.477 3.72712L11 12.2024L9.495 12.5034L9.79687 10.9984L18.2739 2.52137C18.469 2.32624 18.6694 2.22124 18.875 2.22124V2.22387ZM0.5 4.00012V21.5001H18V9.96062L16.25 11.7106V19.7501H2.25V5.75012H10.2895L12.0395 4.00012H0.5Z" fill="#E6E6E6"/>
              </svg>
            </button>
          </div>
          <div className="absolute top-2 right-2 flex items-center gap-[1px]">
            <button className="p-1 hover:bg-gray-700 rounded-full transition-colors">
              <svg width="9" height="13" viewBox="0 0 9 13" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M2.11 2H2.1M7.3 2H7.29M2.01 6.7H2M7.3 6.7H7.29M2.11 11.4H2.1M7.3 11.4H7.29" stroke="#E6E6E6" strokeWidth="2.6" strokeLinecap="round"/>
              </svg>
            </button>
            <button onClick={() => navigate(-1)} className="p-1 hover:bg-gray-700 rounded-full transition-colors">
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0.5 0.5L9.5 9.5M9.5 0.5L0.5 9.5" stroke="#E6E6E6" strokeLinecap="round"/>
              </svg>
            </button>
          </div> 

        </div>

      </div>
    </div>


 );
};

export default HomeChatScreen