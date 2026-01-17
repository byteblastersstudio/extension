import React from 'react';
import Linkedin from '../../assets/Linkedin.png';
import Twitter  from '../../assets/Twitter.png';

const SharePage = () => {
  const socialPlatforms = [
    { name: 'LinkedIn', icon: Linkedin, connected: false },
    { name: 'Twitter',  icon: Twitter,  connected: false },
  ];

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Share DuneWorks AI RCA</h1>

    
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {socialPlatforms.map((platform) => (
          <div
            key={platform.name}
            className="flex flex-col items-center p-4 border border-gray-700 rounded-lg hover:bg-gray-700 transition-colors"
          >
            <img
              src={platform.icon}
              alt={platform.name}
              className="w-12 h-12 mb-2 object-contain"
            />
            <span className="text-sm mb-2">{platform.name}</span>
            <button
              className={`px-4 py-2 rounded ${
                platform.connected
                  ? 'bg-gray-600'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {platform.connected ? 'Connected' : 'Connect'}
            </button>
          </div>
        ))}

        <div className="flex flex-col items-center p-4 border border-gray-700 rounded-lg hover:bg-gray-700 transition-colors cursor-pointer">
          <div className="w-12 h-12 mb-2 flex items-center justify-center border-2 border-dashed border-gray-500 rounded-full">
            <span className="text-2xl">+</span>
          </div>
          <span className="text-sm">Add Platform</span>
        </div>
      </div>
    </div>
  );
};

export default SharePage;
