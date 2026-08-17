// src/app/components/chat/components/chat-window/chat-window.ts
import { Component, Input, Output, EventEmitter, ViewChild, ElementRef, OnChanges, SimpleChanges, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Contact } from '../../../../models';

@Component({
  selector: 'app-chat-window',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chat-window.html',
  styleUrl: './chat-window.css'
})
export class ChatWindowComponent implements OnChanges, AfterViewChecked {
  @ViewChild('scrollContainer') private scrollContainer!: ElementRef;

  @Input() activeContact: Contact | null = null;
  @Output() messageSent = new EventEmitter<string>();
  @Output() fileSent = new EventEmitter<File>(); // 👈 אירוע חדש לשליחת קובץ

  newMessageText: string = '';
  private shouldScroll: boolean = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['activeContact']) {
      this.shouldScroll = true;
    }
  }

  ngAfterViewChecked(): void {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  send(): void {
    if (!this.newMessageText.trim()) return;
    this.messageSent.emit(this.newMessageText);
    this.newMessageText = '';
    this.shouldScroll = true;
  }

  // 👈 פונקציה המופעלת ברגע שהמשתמש בוחר קובץ מהמחשב
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      this.fileSent.emit(file);
      input.value = ''; // איפוס ה-input
      this.shouldScroll = true;
    }
  }

  // 👈 פונקציית עזר לבדיקה אם הקובץ הוא תמונה
  isImage(fileType?: string): boolean {
    return !!fileType && fileType.startsWith('image/');
  }

  private scrollToBottom(): void {
    try {
      if (this.scrollContainer) {
        this.scrollContainer.nativeElement.scrollTop = this.scrollContainer.nativeElement.scrollHeight;
      }
    } catch (err) {}
  }
}