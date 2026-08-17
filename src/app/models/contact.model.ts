// src/app/models/contact.model.ts
import { Message } from './message.model'; 

export interface Contact {
  id: string;
  name: string;
  lastMessage: string;
  time: string;
  unreadCount?: number;
  isMuted?: boolean;
  avatar: string;
  isOnline: boolean;
  messages: Message[]; // שימוש בישות המיובאת
}