import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AddListingModalComponent,
  ConfirmListingPayload,
} from './components/add-listing-modal/add-listing-modal.component';
import { ConfirmDialogComponent } from './components/confirm-dialog/confirm-dialog.component';
import { ListSelectorComponent } from './components/list-selector/list-selector.component';
import { MapComponent } from './components/map/map.component';
import { ListingList, ParsedListingUrl } from './models/listing.model';
import { ListingStorageService } from './services/listing-storage.service';
import { UrlParserService } from './services/url-parser.service';

type PendingDelete =
  | { kind: 'listing'; id: string; label: string }
  | { kind: 'list'; id: string; name: string; listingCount: number };

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MapComponent,
    AddListingModalComponent,
    ListSelectorComponent,
    ConfirmDialogComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly urlParser = inject(UrlParserService);
  readonly storage = inject(ListingStorageService);

  urlInput = '';
  urlError = '';

  readonly selectedListId = signal<string>('all');
  readonly pendingParsedUrl = signal<ParsedListingUrl | null>(null);
  readonly pendingDelete = signal<PendingDelete | null>(null);
  readonly lastAddedListingId = signal<string | null>(null);

  readonly visibleListings = computed(() => {
    const selected = this.selectedListId();
    const all = this.storage.listings();
    return selected === 'all' ? all : all.filter((item) => item.listId === selected);
  });

  countForList(listId: string): number {
    return this.storage.listings().filter((item) => item.listId === listId).length;
  }

  onPasteSubmit(): void {
    this.urlError = '';
    try {
      const parsed = this.urlParser.parseListingUrl(this.urlInput);
      this.pendingParsedUrl.set(parsed);
    } catch (err) {
      this.urlError = err instanceof Error ? err.message : 'Unable to read that URL.';
    }
  }

  onConfirmListing(payload: ConfirmListingPayload): void {
    const parsed = this.pendingParsedUrl();
    if (!parsed) {
      return;
    }

    const targetListId =
      payload.mode === 'new'
        ? this.storage.createList(payload.newListName).id
        : payload.existingListId;

    const saved = this.storage.addListing({
      listId: targetListId,
      url: parsed.url,
      source: parsed.source,
      label: payload.label,
      defaultLabel: parsed.displayLabel,
      address: payload.address,
      lat: payload.lat,
      lng: payload.lng,
    });

    this.selectedListId.set(targetListId);
    this.lastAddedListingId.set(saved.id);
    this.pendingParsedUrl.set(null);
    this.urlInput = '';
  }

  onCancelModal(): void {
    this.pendingParsedUrl.set(null);
  }

  onMoveListing(event: { listingId: string; targetListId: string }): void {
    this.storage.moveListing(event.listingId, event.targetListId);
    this.lastAddedListingId.set(null);
  }

  onRenameListing(event: { listingId: string; newLabel: string }): void {
    this.storage.renameListing(event.listingId, event.newLabel);
    this.lastAddedListingId.set(null);
  }

  onUpdateListingNotes(event: { listingId: string; notes: string }): void {
    this.storage.updateListingNotes(event.listingId, event.notes);
    this.lastAddedListingId.set(null);
  }

  onDeleteListing(listingId: string): void {
    const target = this.storage.listings().find((item) => item.id === listingId);
    if (!target) {
      return;
    }
    this.pendingDelete.set({
      kind: 'listing',
      id: target.id,
      label: target.label,
    });
  }

  onCreateList(name: string): void {
    const created = this.storage.createList(name);
    this.selectedListId.set(created.id);
  }

  onRenameList(event: { listId: string; newName: string }): void {
    this.storage.renameList(event.listId, event.newName);
  }

  onDeleteList(list: ListingList): void {
    this.pendingDelete.set({
      kind: 'list',
      id: list.id,
      name: list.name,
      listingCount: this.countForList(list.id),
    });
  }

  confirmDeleteTitle(pending: PendingDelete): string {
    return pending.kind === 'list' ? 'Delete List?' : 'Delete Listing?';
  }

  confirmDeleteMessage(pending: PendingDelete): string {
    if (pending.kind === 'listing') {
      return `Are you sure you want to delete "${pending.label}"?`;
    }
    if (pending.listingCount === 0) {
      return `Are you sure you want to delete the "${pending.name}" list?`;
    }
    const noun = pending.listingCount === 1 ? 'listing' : 'listings';
    return `Are you sure you want to delete "${pending.name}"? This will also delete ${pending.listingCount} saved ${noun} in this list.`;
  }

  onConfirmDelete(): void {
    const pending = this.pendingDelete();
    if (!pending) {
      return;
    }

    if (pending.kind === 'listing') {
      this.storage.deleteListing(pending.id);
    } else {
      this.storage.deleteList(pending.id);
      if (this.selectedListId() === pending.id) {
        this.selectedListId.set('all');
      }
    }

    this.lastAddedListingId.set(null);
    this.pendingDelete.set(null);
  }

  onCancelDelete(): void {
    this.pendingDelete.set(null);
  }
}
