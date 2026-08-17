// src/app/services/chat.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import * as signalR from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { Contact, Message, SendMessageDto } from '../models';

@Injectable({
  providedIn: 'root'
})
export class ChatService {
  private apiUrl = 'https://whatsapp-api-p0v6.onrender.com/api';
  private hubUrl = 'https://whatsapp-api-p0v6.onrender.com/hubs/chat';
  private hubConnection?: signalR.HubConnection;

  private contactsSubject = new BehaviorSubject<Contact[]>([]);
  private activeContactSubject = new BehaviorSubject<Contact | null>(null);
  private searchQuerySubject = new BehaviorSubject<string>('');
  private activeFilterSubject = new BehaviorSubject<string>('הכל');

  public activeContact$ = this.activeContactSubject.asObservable();
  public searchQuery$ = this.searchQuerySubject.asObservable();
  public activeFilter$ = this.activeFilterSubject.asObservable();
  public filteredContacts$: Observable<Contact[]>;

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {
    this.filteredContacts$ = combineLatest([
      this.contactsSubject,
      this.searchQuerySubject,
      this.activeFilterSubject
    ]).pipe(
      map(([contacts, query, filter]) => {
        return contacts.filter(contact => {
          const matchesSearch = contact.name.toLowerCase().includes(query.toLowerCase()) ||
                                (contact.lastMessage && contact.lastMessage.toLowerCase().includes(query.toLowerCase()));

          let matchesFilter = true;
          if (filter === 'לא נקראו') {
            matchesFilter = !!contact.unreadCount && contact.unreadCount > 0;
          } else if (filter === 'קבוצות') {
            matchesFilter = contact.name.includes('צוות') || contact.name.includes('קבוצה');
          }

          return matchesSearch && matchesFilter;
        });
      })
    );
  }

  public get activeContact(): Contact | null {
    return this.activeContactSubject.value;
  }

  public setSearchQuery(query: string): void {
    this.searchQuerySubject.next(query);
  }

  public setFilter(filter: string): void {
    this.activeFilterSubject.next(filter);
  }

  // --- טעינת אנשי קשר ---
  public loadContacts(): Observable<Contact[]> {
    const currentUser = this.authService.currentUserValue;
    
    return this.http.get<any[]>(`${this.apiUrl}/users`).pipe(
      map(users => {
        const mappedContacts: Contact[] = users
          .filter(u => u.id?.toLowerCase() !== currentUser?.id?.toLowerCase())
          .map(u => ({
            id: u.id,
            name: u.displayName || u.phoneNumber,
            lastMessage: '',
            time: '',
            avatar: u.profileImageUrl || 'https://avatar.iran.liara.run/public/12',
            isOnline: u.isOnline ?? false,
            messages: []
          }));

        this.contactsSubject.next(mappedContacts);

        if (mappedContacts.length > 0 && !this.activeContact) {
          this.selectContact(mappedContacts[0]);
        }
        return mappedContacts;
      })
    );
  }

  public selectContact(contact: Contact): void {
    contact.unreadCount = 0;
    this.activeContactSubject.next(contact);

    const currentUser = this.authService.currentUserValue;

    this.http.get<any[]>(`${this.apiUrl}/messages/chat/${contact.id}`).subscribe({
      next: (messagesDto) => {
        const mappedMessages: Message[] = messagesDto.map(m => {
          const sentDate = new Date(m.sentAt || Date.now());
          return {
            text: m.content,
            isSent: m.senderId?.toLowerCase() === currentUser?.id?.toLowerCase(),
            time: sentDate.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }),
            fileUrl: m.fileUrl,
            fileName: m.fileName,
            fileType: m.fileType
          };
        });

        contact.messages = mappedMessages;
        if (mappedMessages.length > 0) {
          const last = mappedMessages[mappedMessages.length - 1];
          contact.lastMessage = last.fileUrl ? `📎 קובץ: ${last.fileName}` : last.text;
          contact.time = last.time;
        }

        this.activeContactSubject.next({ ...contact });
        this.contactsSubject.next([...this.contactsSubject.value]);
      },
      error: (err) => console.error('שגיאה בטעינת הודעות:', err)
    });
  }

  // --- שליחת הודעת טקסט ---
  public sendMessage(text: string): void {
    const active = this.activeContact;
    if (!active) return;

    const payload: SendMessageDto = { recipientId: active.id, content: text };

    this.http.post<any>(`${this.apiUrl}/messages`, payload).subscribe({
      next: (res) => {
        const timeString = new Date(res.sentAt || Date.now()).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
        const newMsg: Message = { text: res.content, isSent: true, time: timeString };

        active.messages.push(newMsg);
        active.lastMessage = res.content;
        active.time = timeString;

        this.activeContactSubject.next({ ...active });
        this.contactsSubject.next([...this.contactsSubject.value]);
      },
      error: (err) => console.error('שגיאה בשליחת הודעה לשרת:', err)
    });
  }

  // --- שליחת קובץ ---
  public sendFile(file: File): void {
    const active = this.activeContact;
    if (!active) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('recipientId', active.id);

    this.http.post<any>(`${this.apiUrl}/messages/upload`, formData).subscribe({
      next: (res) => {
        const timeString = new Date(res.sentAt || Date.now()).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
        const newMsg: Message = {
          text: res.content,
          isSent: true,
          time: timeString,
          fileUrl: res.fileUrl,
          fileName: res.fileName,
          fileType: res.fileType
        };

        active.messages.push(newMsg);
        active.lastMessage = `📎 קובץ: ${res.fileName}`;
        active.time = timeString;

        this.activeContactSubject.next({ ...active });
        this.contactsSubject.next([...this.contactsSubject.value]);
      },
      error: (err) => console.error('שגיאה בשליחת קובץ:', err)
    });
  }

  // --- SignalR Real-Time Logic ---
  public startSignalRConnection(): void {
    if (this.hubConnection && (this.hubConnection.state === signalR.HubConnectionState.Connected || this.hubConnection.state === signalR.HubConnectionState.Connecting)) {
      return;
    }

    this.hubConnection = new signalR.HubConnectionBuilder()
      .withUrl(this.hubUrl, {
        accessTokenFactory: () => this.authService.getToken() || ''
      })
      .withAutomaticReconnect()
      .build();

    this.hubConnection
      .start()
      .then(() => console.log('SignalR Connection established'))
      .catch(err => console.error('Error starting SignalR Connection:', err));

    this.hubConnection.off('ReceiveMessage');
    this.hubConnection.off('UserConnected');
    this.hubConnection.off('UserDisconnected');

    this.hubConnection.on('ReceiveMessage', (msg: any) => this.handleIncomingMessage(msg));
    this.hubConnection.on('UserConnected', (userId: string) => this.updateUserOnlineStatus(userId, true));
    this.hubConnection.on('UserDisconnected', (userId: string) => this.updateUserOnlineStatus(userId, false));
  }

  public stopSignalRConnection(): void {
    if (this.hubConnection) {
      this.hubConnection.stop()
        .then(() => console.log('SignalR Connection stopped'))
        .catch(err => console.error('Error stopping SignalR Connection:', err));
    }
  }

  private handleIncomingMessage(msg: any): void {
    const timeString = new Date(msg.sentAt || Date.now()).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    const contacts = this.contactsSubject.value;
    const sender = contacts.find(c => c.id?.toLowerCase() === msg.senderId?.toLowerCase());

    if (sender) {
      const newMsg: Message = { 
        text: msg.content, 
        isSent: false, 
        time: timeString,
        fileUrl: msg.fileUrl,
        fileName: msg.fileName,
        fileType: msg.fileType
      };
      sender.messages.push(newMsg);
      sender.lastMessage = msg.fileUrl ? `📎 קובץ: ${msg.fileName}` : msg.content;
      sender.time = timeString;

      const active = this.activeContact;
      if (active?.id?.toLowerCase() !== sender.id?.toLowerCase()) {
        sender.unreadCount = (sender.unreadCount || 0) + 1;
      } else {
        this.activeContactSubject.next({ ...active });
      }

      this.contactsSubject.next([...contacts]);
    } else {
      this.loadContacts().subscribe();
    }
  }

  private updateUserOnlineStatus(userId: string, isOnline: boolean): void {
    const contacts = this.contactsSubject.value;
    const contact = contacts.find(c => c.id?.toLowerCase() === userId?.toLowerCase());

    if (contact) {
      contact.isOnline = isOnline;
      const active = this.activeContact;
      if (active?.id?.toLowerCase() === userId?.toLowerCase()) {
        active.isOnline = isOnline;
        this.activeContactSubject.next({ ...active });
      }
      this.contactsSubject.next([...contacts]);
    }
  }
}