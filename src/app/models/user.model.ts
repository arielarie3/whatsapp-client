// src/app/models/user.model.ts

export interface User {
  id: string; 
  displayName: string;
  phoneNumber: string;
  profileImageUrl?: string;
  about?: string;
  token?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface LoginCredentials {
  phoneNumber: string;
  password: string;
}

export interface RegisterData {
  displayName: string;
  phoneNumber: string;
  password: string;
}