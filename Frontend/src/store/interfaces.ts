export interface ApiResponse {
  response?: string;
  error?: string;
  answer?: string;
  data?: any;
  success: boolean;
  message_id: string;
}

export interface Chat {
  CHATID: string;
  message: string;
  source: string;
  created_at?: string;
}

export interface ChatScreenProps {
  userId: string;
  chatId: string;
  newMessage: string;
  filesToSend?: File[];
  onMessageHandled: () => void;
  onFilesHandled: () => void;
  onChatIdChange: (newId: string) => void;
  onNewMessage: (msg: string) => void;
  onLogout: () => void;
}

export interface ChatMessage {
  sender: "user" | "assistant" | "system";
  text: string;
  attachment_filenames?: string[];
  error?: boolean;
  pending?: boolean;
  timestamp?: number;
  message_id?: string;
}

