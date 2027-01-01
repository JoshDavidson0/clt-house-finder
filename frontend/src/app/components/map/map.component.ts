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

const PENCIL_ICON_SVG = `
  <svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden="true">
    <path d="m5.433 13.917 1.262-3.155A4 4 0 0 1 7.58 9.42l6.92-6.918a2.121 2.121 0 0 1 3 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 0 1-.65-.65Z"/>
    <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0 0 10 3H4.75A2.75 2.75 0 0 0 2 5.75v9.5A2.75 2.75 0 0 0 4.75 18h9.5A2.75 2.75 0 0 0 17 15.25V10a.75.75 0 0 0-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5Z"/>
  </svg>
`;

const CHECK_ICON_SVG = `
  <svg viewBox="0 0 20 20" width="14" height="14" fill="currentColor" aria-hidden="true">
    <path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd"/>
  </svg>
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
  @Output() renameListing = new EventEmitter<{ listingId: string; newLabel: string }>();
  @Output() updateNotes = new EventEmitter<{ listingId: string; notes: string }>();
  @Output() deleteListing = new EventEmitter<string>();

  private map?: L.Map;
  private markerLayer?: L.LayerGroup;
  private reopenPopupListingId: string | null = null;

  private readonly buildingPinIcon = L.divIcon({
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
    const reopenId = this.reopenPopupListingId;
    this.reopenPopupListingId = null;

    for (const listing of this.listings) {
      const marker = L.marker([listing.lat, listing.lng], {
        icon: this.createMarkerIcon(listing),
      });
      const listName = listNameById.get(listing.listId) ?? 'Saved';

      marker.bindPopup(() => this.buildPopupContent(listing, listName));
      marker.addTo(this.markerLayer);

      if (this.focusListingId && listing.id === this.focusListingId) {
        this.map.flyTo([listing.lat, listing.lng], Math.max(this.map.getZoom(), 13), {
          duration: 0.6,
        });
        marker.openPopup();
      } else if (reopenId && listing.id === reopenId) {
        marker.openPopup();
      }
    }
  }

  private createMarkerIcon(listing: SavedListing): L.DivIcon {
    if (!this.hasCustomName(listing)) {
      return this.buildingPinIcon;
    }

    return L.divIcon({
      className: 'clt-pin-pill-wrapper',
      html: `<div class="clt-pin-pill">${this.escapeHtml(listing.label)}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [0, -18],
    });
  }

  private hasCustomName(listing: SavedListing): boolean {
    if (!listing.defaultLabel) {
      return false;
    }
    return listing.label.trim().toLowerCase() !== listing.defaultLabel.trim().toLowerCase();
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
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

    const titleSlot = document.createElement('div');
    this.renderTitleDisplay(titleSlot, listing);

    const notesSlot = document.createElement('div');
    this.renderNotesDisplay(notesSlot, listing);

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

    container.append(badges, titleSlot, notesSlot, openLink, actions);
    return container;
  }

  private renderTitleDisplay(slot: HTMLElement, listing: SavedListing): void {
    slot.replaceChildren();

    const row = document.createElement('div');
    row.className = 'clt-popup-title-row';

    const title = document.createElement('h3');
    title.className = 'clt-popup-title';
    title.textContent = listing.label;

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'clt-popup-edit-btn';
    editBtn.setAttribute('aria-label', `Rename ${listing.label}`);
    editBtn.title = 'Rename listing';
    editBtn.innerHTML = PENCIL_ICON_SVG;
    editBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.renderTitleEditor(slot, listing);
    });

    row.append(title, editBtn);
    slot.appendChild(row);
  }

  private renderTitleEditor(slot: HTMLElement, listing: SavedListing): void {
    slot.replaceChildren();

    const row = document.createElement('div');
    row.className = 'clt-popup-edit-row';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'clt-popup-edit-input';
    input.value = listing.label;
    input.placeholder = listing.defaultLabel ? `Default: ${listing.defaultLabel}` : 'Listing name';
    input.setAttribute('aria-label', 'Listing name');

    const save = () => {
      this.reopenPopupListingId = listing.id;
      this.renameListing.emit({ listingId: listing.id, newLabel: input.value });
    };

    input.addEventListener('click', (event) => event.stopPropagation());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        save();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.renderTitleDisplay(slot, listing);
      }
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'clt-popup-save-btn';
    saveBtn.setAttribute('aria-label', 'Save listing name');
    saveBtn.title = 'Save';
    saveBtn.innerHTML = CHECK_ICON_SVG;
    saveBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      save();
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'clt-popup-cancel-btn';
    cancelBtn.setAttribute('aria-label', 'Cancel rename');
    cancelBtn.title = 'Cancel';
    cancelBtn.textContent = '×';
    cancelBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.renderTitleDisplay(slot, listing);
    });

    row.append(input, saveBtn, cancelBtn);
    slot.appendChild(row);
    setTimeout(() => {
      input.focus();
      input.select();
    });
  }

  private renderNotesDisplay(slot: HTMLElement, listing: SavedListing): void {
    slot.replaceChildren();

    if (!listing.notes) {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'clt-popup-add-notes-btn';
      addBtn.textContent = 'Add notes +';
      addBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.renderNotesEditor(slot, listing);
      });
      slot.appendChild(addBtn);
      return;
    }

    const box = document.createElement('div');
    box.className = 'clt-popup-notes-box';

    const text = document.createElement('p');
    text.className = 'clt-popup-notes-text';
    text.textContent = listing.notes;

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'clt-popup-edit-btn';
    editBtn.setAttribute('aria-label', 'Edit notes');
    editBtn.title = 'Edit notes';
    editBtn.innerHTML = PENCIL_ICON_SVG;
    editBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.renderNotesEditor(slot, listing);
    });

    box.append(text, editBtn);
    slot.appendChild(box);
  }

  private renderNotesEditor(slot: HTMLElement, listing: SavedListing): void {
    slot.replaceChildren();

    const wrap = document.createElement('div');
    wrap.className = 'clt-popup-notes-editor';

    const textarea = document.createElement('textarea');
    textarea.className = 'clt-popup-notes-textarea';
    textarea.rows = 2;
    textarea.maxLength = 140;
    textarea.value = listing.notes ?? '';
    textarea.placeholder = 'Quick note (e.g., 2-car garage, balcony)...';
    textarea.setAttribute('aria-label', 'Listing notes');

    const footer = document.createElement('div');
    footer.className = 'clt-popup-notes-footer';

    const counter = document.createElement('span');
    counter.className = 'clt-popup-notes-count';
    counter.textContent = `${textarea.value.length}/140`;

    textarea.addEventListener('click', (event) => event.stopPropagation());
    textarea.addEventListener('input', () => {
      counter.textContent = `${textarea.value.length}/140`;
    });

    const save = () => {
      this.reopenPopupListingId = listing.id;
      this.updateNotes.emit({ listingId: listing.id, notes: textarea.value });
    };

    textarea.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        save();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.renderNotesDisplay(slot, listing);
      }
    });

    const btnGroup = document.createElement('div');
    btnGroup.className = 'clt-popup-notes-btns';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'clt-popup-notes-cancel';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.renderNotesDisplay(slot, listing);
    });

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'clt-popup-notes-save';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      save();
    });

    btnGroup.append(cancelBtn, saveBtn);
    footer.append(counter, btnGroup);
    wrap.append(textarea, footer);
    slot.appendChild(wrap);

    setTimeout(() => textarea.focus());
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
