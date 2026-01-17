import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { setScreen } from '../store/screenSlice';
import { useNavigate } from 'react-router-dom';
import Rocket from '../assets/Rocket.png';
import {motion} from 'framer-motion'
const Warning: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  
  
  return (
    
    <div className="relative flex items-center justify-center h-[78vh] bg-[#0E0918] overflow-x-hidden" >
      
<motion.div
  initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 100, damping: 15 }}
        className="absolute top-[calc(var(--spacing)*23)] ml-3.75 mr-3.75 border border-gray-700 rounded-[10px] p-6 shadow-xl transform -translate-y-16"
        style={{
          background:
            'linear-gradient(272deg, rgba(70, 52, 93, 0.04) -27.53%, rgba(71, 35, 120, 0.40) 97.26%)',
          fontFamily: 'Gilroy-Bold, sans-serif',
          }}
>
        <div className="flex justify-center">
          <img src={Rocket} alt="Rocket launch" className="w-[calc(var(--spacing)*35)] h-[calc(var(--spacing)*35)]" />
        </div>

        <h2 className="mt-2 text-center text-2xl font-bold text-white">
          Let's setup your incident dashboard
        </h2>
        <p className="mt-2 text-center text-sm text-gray-400">
          You’re minutes away from a powerful, real-time view of your ops.
        </p>
         <div className='flex flex-col w-[180px] mx-auto'>
          <button
          onClick={() => {
          
            dispatch(setScreen(6));
            localStorage.setItem('independentRoute', '#/warning');
            navigate('/login-to-services');
          }}
          className="mt-10
      w-full 
      py-1 
      flex items-center justify-center 
     bg-[linear-gradient(268deg,_rgba(28,47,170,1),_rgba(82,38,170,1),_rgba(135,28,170,1))] 
      hover:bg-blue-600 cursor-pointer
      text-xl
      font-medium
      text-white 
       
      border-2 border-white/40
      transition-colors duration-200 
      whitespace-nowrap"

        style={{borderRadius :'15px' ,  fontWeight: '600'}}
        >
        
         Begin Setup <span className="ml-2 text-xl">&rsaquo;</span>
        </button>
        <button className='mt-2 text0-center text-zinc-400 text-[15px] hover:cursor-pointer' onClick={()=>{
          navigate('/chat')
        }} >
          Maybe Later
        </button>
        </div>
        

       
      </motion.div>
    </div>
  );
};

export default Warning;
