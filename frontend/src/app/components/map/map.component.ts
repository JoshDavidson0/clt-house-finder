import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { CLT_MAP_CONFIG } from '../../constants/map-bounds';
import { ListingList, SavedListing } from '../../models/listing.model';

const PURPLE_BUILDING_PIN_HTML = `
  <div class="clt-pin" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M4 21V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v16h-6v-4h-4v4H4zm4-14v2h2V7H8zm6 0v2h2V7h-2zm-6 4v2h2v-2H8zm6 0v2h2v-2h-2z"/>
    </svg>
  </div>
`;

@Component({
  selector: 'app-map',
  standalone: true,
  templateUrl: './map.component.html',
  styleUrl: './map.component.scss',
})
export class MapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer', { static: true })
  private mapContainer!: ElementRef<HTMLDivElement>;

  @Input() listings: SavedListing[] = [];
  @Input() lists: ListingList[] = [];
  @Input() focusListingId: string | null = null;

  @Output() moveListing = new EventEmitter<{ listingId: string; targetListId: string }>();
  @Output() deleteListing = new EventEmitter<string>();

  private map?: L.Map;
  private markerLayer?: L.LayerGroup;

  private readonly pinIcon = L.divIcon({
    className: 'clt-pin-wrapper',
    html: PURPLE_BUILDING_PIN_HTML,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
  });

  ngAfterViewInit(): void {
    const { bounds, center, defaultZoom, minZoom, maxZoom, tileUrl, tileAttribution } =
      CLT_MAP_CONFIG;

    const areaBounds = L.latLngBounds(
      [bounds.south, bounds.west],
      [bounds.north, bounds.east]
    );

    this.map = L.map(this.mapContainer.nativeElement, {
      center,
      zoom: defaultZoom,
      minZoom,
      maxZoom,
      maxBounds: areaBounds,
      maxBoundsViscosity: 0.85,
    });

    L.tileLayer(tileUrl, {
      attribution: tileAttribution,
      subdomains: 'abcd',
      maxZoom,
    }).addTo(this.map);

    this.markerLayer = L.layerGroup().addTo(this.map);
    this.renderMarkers();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.map && (changes['listings'] || changes['lists'] || changes['focusListingId'])) {
      this.renderMarkers();
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private renderMarkers(): void {
    if (!this.map || !this.markerLayer) {
      return;
    }

    this.markerLayer.clearLayers();
    const listNameById = new Map(this.lists.map((list) => [list.id, list.name]));

    for (const listing of this.listings) {
      const marker = L.marker([listing.lat, listing.lng], { icon: this.pinIcon });
      const listName = listNameById.get(listing.listId) ?? 'Saved';

      marker.bindPopup(() => this.buildPopupContent(listing, listName));
      marker.addTo(this.markerLayer);

      if (this.focusListingId && listing.id === this.focusListingId) {
        this.map.flyTo([listing.lat, listing.lng], Math.max(this.map.getZoom(), 13), {
          duration: 0.6,
        });
        marker.openPopup();
      }
    }
  }

  private buildPopupContent(listing: SavedListing, listName: string): HTMLElement {
    const container = document.createElement('div');
    container.className = 'clt-popup';

    const badges = document.createElement('div');
    badges.className = 'clt-popup-badges';

    const listBadge = document.createElement('span');
    listBadge.className = 'clt-popup-list';
    listBadge.textContent = listName;
    badges.appendChild(listBadge);

    const sourceBadge = document.createElement('span');
    sourceBadge.className = 'clt-popup-source';
    sourceBadge.textContent = this.formatSource(listing.source);
    badges.appendChild(sourceBadge);

    const title = document.createElement('h3');
    title.className = 'clt-popup-title';
    title.textContent = listing.label;

    const openLink = document.createElement('a');
    openLink.className = 'clt-popup-open';
    openLink.href = listing.url;
    openLink.target = '_blank';
    openLink.rel = 'noopener noreferrer';
    openLink.textContent = 'Open Listing ↗';

    const actions = document.createElement('div');
    actions.className = 'clt-popup-actions';

    if (this.lists.length > 1) {
      const moveSelect = document.createElement('select');
      moveSelect.className = 'clt-popup-select';
      moveSelect.setAttribute('aria-label', 'Move listing to another list');

      for (const list of this.lists) {
        const option = document.createElement('option');
        option.value = list.id;
        option.textContent = `Move: ${list.name}`;
        option.selected = list.id === listing.listId;
        moveSelect.appendChild(option);
      }

      moveSelect.addEventListener('change', () => {
        if (moveSelect.value !== listing.listId) {
          this.moveListing.emit({ listingId: listing.id, targetListId: moveSelect.value });
        }
      });

      actions.appendChild(moveSelect);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'clt-popup-delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => {
      this.deleteListing.emit(listing.id);
    });
    actions.appendChild(deleteBtn);

    container.append(badges, title, openLink, actions);
    return container;
  }

  private formatSource(source: SavedListing['source']): string {
    switch (source) {
      case 'zillow':
        return 'Zillow';
      case 'apartments':
        return 'Apartments.com';
      case 'realtor':
        return 'Realtor.com';
    }
  }
}
