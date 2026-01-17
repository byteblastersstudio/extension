import React from "react";

interface ErrorModalProps {
  message: string;
  onClose: () => void;
}

export default function ErrorModal({ message, onClose }: ErrorModalProps) {
  return (
    <div className="fixed inset-0 bg-gray-900/30 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white/10 rounded-lg p-6 max-w-xs w-full mx-4 backdrop-blur-lg border border-white/20">
        <p className="text-center text-white font-medium">{message}</p>
        <hr className="border-t border-white/20 my-4" />
        <button
          onClick={onClose}
          className="mt-4 block mx-auto text-blue-300 font-semibold hover:text-blue-200 transition cursor-pointer"
        >
          Ok
        </button>
      </div>
    </div>
  );
}
