import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { GeocodeResult, ListingList, ParsedListingUrl } from '../../models/listing.model';
import { GeocoderService } from '../../services/geocoder.service';

export interface ConfirmListingPayload {
  mode: 'existing' | 'new';
  existingListId: string;
  newListName: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
}

@Component({
  selector: 'app-add-listing-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './add-listing-modal.component.html',
  styleUrl: './add-listing-modal.component.scss',
})
export class AddListingModalComponent implements OnChanges {
  private readonly geocoder = inject(GeocoderService);

  @Input({ required: true }) parsedUrl!: ParsedListingUrl;
  @Input({ required: true }) lists: ListingList[] = [];
  @Output() cancelled = new EventEmitter<void>();
  @Output() confirmed = new EventEmitter<ConfirmListingPayload>();

  mode: 'existing' | 'new' = 'new';
  existingListId = '';
  newListName = '';
  customLabel = '';
  addressQuery = '';
  errorMessage = '';

  readonly isSearching = signal(false);
  readonly geocodeResult = signal<GeocodeResult | null>(null);
  readonly lookupFailed = signal(false);

  ngOnChanges(): void {
    this.mode = this.lists.length > 0 ? 'existing' : 'new';
    this.existingListId = this.lists[0]?.id ?? '';
    this.newListName = '';
    this.customLabel = '';
    this.addressQuery = this.parsedUrl.extractedQuery;
    this.errorMessage = '';

    if (this.addressQuery) {
      this.lookupAddress();
    } else {
      this.geocodeResult.set(null);
      this.lookupFailed.set(true);
    }
  }

  lookupAddress(): void {
    const query = this.addressQuery.trim();
    if (!query) {
      this.errorMessage = 'Enter a street address in Charlotte, Mint Hill, or Matthews.';
      return;
    }

    this.errorMessage = '';
    this.isSearching.set(true);
    this.lookupFailed.set(false);

    this.geocoder.geocode(query).subscribe((result) => {
      this.isSearching.set(false);
      this.geocodeResult.set(result);
      this.lookupFailed.set(!result);
    });
  }

  submit(): void {
    this.errorMessage = '';

    const coords = this.geocodeResult();
    if (!coords) {
      this.errorMessage =
        'Please find a valid address in Charlotte, Mint Hill, or Matthews first.';
      return;
    }

    if (this.mode === 'existing' && !this.existingListId) {
      this.errorMessage = 'Please select an existing list.';
      return;
    }

    if (this.mode === 'new' && !this.newListName.trim()) {
      this.errorMessage = 'Please enter a name for the new list.';
      return;
    }

    this.confirmed.emit({
      mode: this.mode,
      existingListId: this.existingListId,
      newListName: this.newListName.trim(),
      label: this.customLabel.trim() || this.parsedUrl.displayLabel || this.addressQuery.trim(),
      address: coords.formattedAddress,
      lat: coords.lat,
      lng: coords.lng,
    });
  }

  sourceBadgeLabel(): string {
    switch (this.parsedUrl.source) {
      case 'zillow':
        return 'Zillow';
      case 'apartments':
        return 'Apartments.com';
      case 'realtor':
        return 'Realtor.com';
    }
  }
}
