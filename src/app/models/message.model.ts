// src/app/models/message.model.ts
export interface Message {
  text: string;
  isSent: boolean;
  time: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
}

export interface SendMessageDto {
  recipientId: string;
  content: string;
}