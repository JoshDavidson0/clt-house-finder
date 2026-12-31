import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AddListingModalComponent,
  ConfirmListingPayload,
} from './components/add-listing-modal/add-listing-modal.component';
import { ListSelectorComponent } from './components/list-selector/list-selector.component';
import { MapComponent } from './components/map/map.component';
import { ParsedListingUrl } from './models/listing.model';
import { ListingStorageService } from './services/listing-storage.service';
import { UrlParserService } from './services/url-parser.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, MapComponent, AddListingModalComponent, ListSelectorComponent],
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

  onDeleteListing(listingId: string): void {
    this.storage.deleteListing(listingId);
    this.lastAddedListingId.set(null);
  }

  onRenameList(event: { listId: string; newName: string }): void {
    this.storage.renameList(event.listId, event.newName);
  }
}
