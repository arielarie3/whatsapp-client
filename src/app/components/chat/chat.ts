// src/app/components/chat/chat.ts
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ChatService } from '../../services/chat.service';
import { User, Contact } from '../../models'; 
import { NavRailComponent } from './components/nav-rail/nav-rail';
import { SidebarComponent } from './components/sidebar/sidebar';
import { ChatWindowComponent } from './components/chat-window/chat-window';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [
    CommonModule, 
    NavRailComponent, 
    SidebarComponent, 
    ChatWindowComponent
  ],
  templateUrl: './chat.html',
  styleUrl: './chat.css'
})
export class ChatComponent implements OnInit, OnDestroy {
  constructor(
    public chatService: ChatService,
    private authService: AuthService,
    private router: Router
  ) {}

  get currentUser(): User | null {
    return this.authService.currentUserValue;
  }

  get activeContact(): Contact | null {
    return this.chatService.activeContact;
  }

  ngOnInit(): void {
    this.chatService.loadContacts().subscribe({
      next: () => {
        this.chatService.startSignalRConnection();
      },
      error: () => {
        this.chatService.startSignalRConnection();
      }
    });
  }

  ngOnDestroy(): void {
    this.chatService.stopSignalRConnection();
  }
    
  selectContact(contact: Contact): void {
    this.chatService.selectContact(contact);
  }

  sendMessage(text: string): void {
    this.chatService.sendMessage(text);
  }

  sendFile(file: File): void {
    this.chatService.sendFile(file);
  }

  onSearchChange(query: string): void {
    this.chatService.setSearchQuery(query);
  }

  setFilter(filter: string): void {
    this.chatService.setFilter(filter);
  }

  logout(): void {
    this.chatService.stopSignalRConnection();
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}