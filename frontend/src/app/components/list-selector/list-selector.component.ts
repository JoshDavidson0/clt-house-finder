import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ListingList, SavedListing } from '../../models/listing.model';

@Component({
  selector: 'app-list-selector',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './list-selector.component.html',
  styleUrl: './list-selector.component.scss',
})
export class ListSelectorComponent {
  private readonly hostEl = inject(ElementRef<HTMLElement>);

  @Input({ required: true }) lists: ListingList[] = [];
  @Input({ required: true }) listings: SavedListing[] = [];
  @Input({ required: true }) selectedListId = 'all';

  @Output() selectedListChange = new EventEmitter<string>();
  @Output() createList = new EventEmitter<string>();
  @Output() renameList = new EventEmitter<{ listId: string; newName: string }>();
  @Output() deleteList = new EventEmitter<ListingList>();

  readonly isOpen = signal(false);
  readonly isCreating = signal(false);
  readonly editingListId = signal<string | null>(null);
  newListName = '';
  createError = '';
  editingName = '';
  renameError = '';

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.hostEl.nativeElement.contains(event.target as Node)) {
      this.closeDropdown();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isCreating()) {
      this.cancelCreating();
    } else if (this.editingListId()) {
      this.cancelEditing();
    } else if (this.isOpen()) {
      this.closeDropdown();
    }
  }

  toggleDropdown(): void {
    if (this.isOpen()) {
      this.closeDropdown();
    } else {
      this.isOpen.set(true);
    }
  }

  selectedLabel(): string {
    if (this.selectedListId === 'all') {
      return `All Lists (${this.listings.length})`;
    }
    const found = this.lists.find((list) => list.id === this.selectedListId);
    if (!found) {
      return `All Lists (${this.listings.length})`;
    }
    return `${found.name} (${this.countForList(found.id)})`;
  }

  countForList(listId: string): number {
    return this.listings.filter((item) => item.listId === listId).length;
  }

  selectList(listId: string): void {
    this.selectedListChange.emit(listId);
    this.closeDropdown();
  }

  startCreating(event: MouseEvent): void {
    event.stopPropagation();
    this.cancelEditing();
    this.isCreating.set(true);
    this.newListName = '';
    this.createError = '';
  }

  cancelCreating(event?: MouseEvent): void {
    event?.stopPropagation();
    this.isCreating.set(false);
    this.newListName = '';
    this.createError = '';
  }

  saveCreating(event?: Event): void {
    event?.stopPropagation();
    const trimmed = this.newListName.trim();
    if (!trimmed) {
      this.createError = 'Name cannot be empty.';
      return;
    }

    const duplicate = this.lists.find(
      (list) => list.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      this.createError = `"${duplicate.name}" already exists.`;
      return;
    }

    this.createList.emit(trimmed);
    this.cancelCreating();
  }

  startEditing(list: ListingList, event: MouseEvent): void {
    event.stopPropagation();
    this.cancelCreating();
    this.editingListId.set(list.id);
    this.editingName = list.name;
    this.renameError = '';
  }

  requestDelete(list: ListingList, event: MouseEvent): void {
    event.stopPropagation();
    this.closeDropdown();
    this.deleteList.emit(list);
  }

  cancelEditing(event?: MouseEvent): void {
    event?.stopPropagation();
    this.editingListId.set(null);
    this.editingName = '';
    this.renameError = '';
  }

  saveEditing(listId: string, event?: Event): void {
    event?.stopPropagation();
    const trimmed = this.editingName.trim();
    if (!trimmed) {
      this.renameError = 'Name cannot be empty.';
      return;
    }

    const duplicate = this.lists.find(
      (list) => list.id !== listId && list.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      this.renameError = `"${duplicate.name}" already exists.`;
      return;
    }

    this.renameList.emit({ listId, newName: trimmed });
    this.cancelEditing();
  }

  private closeDropdown(): void {
    this.isOpen.set(false);
    this.cancelCreating();
    this.cancelEditing();
  }
}
