// src/app/components/chat/components/nav-rail/nav-rail.ts
import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { User } from '../../../../models';

@Component({
  selector: 'app-nav-rail',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './nav-rail.html',
  styleUrl: './nav-rail.css'
})
export class NavRailComponent {
  @Input() currentUser: User | null = null;
  @Output() logout = new EventEmitter<void>();

  onLogout(): void {
    this.logout.emit();
  }
}