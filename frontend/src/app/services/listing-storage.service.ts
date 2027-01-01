import { Injectable, computed, signal } from '@angular/core';
import { ListingList, SavedListing } from '../models/listing.model';

const STORAGE_KEY = 'clt-house-finder-v1';

interface StoredState {
  lists: ListingList[];
  listings: SavedListing[];
}

/**
 * Manages saved lists and listings using Angular signals.
 * Currently persists to browser localStorage (Guest mode) so the app starts
 * completely empty and works offline; later we will swap in our AWS API Gateway
 * + DynamoDB implementation behind these same methods.
 */
@Injectable({ providedIn: 'root' })
export class ListingStorageService {
  private readonly listsSignal = signal<ListingList[]>([]);
  private readonly listingsSignal = signal<SavedListing[]>([]);

  readonly lists = this.listsSignal.asReadonly();
  readonly listings = this.listingsSignal.asReadonly();
  readonly hasListings = computed(() => this.listingsSignal().length > 0);

  constructor() {
    this.loadFromLocalStorage();
  }

  createList(name: string): ListingList {
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('List name cannot be empty.');
    }

    const existing = this.listsSignal().find(
      (list) => list.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      return existing;
    }

    const newList: ListingList = {
      id: this.generateId(),
      name: trimmed,
      createdAt: new Date().toISOString(),
    };

    this.listsSignal.update((lists) => [...lists, newList]);
    this.persist();
    return newList;
  }

  addListing(input: Omit<SavedListing, 'id' | 'createdAt'>): SavedListing {
    const listing: SavedListing = {
      ...input,
      id: this.generateId(),
      createdAt: new Date().toISOString(),
    };

    this.listingsSignal.update((items) => [...items, listing]);
    this.persist();
    return listing;
  }

  moveListing(listingId: string, targetListId: string): void {
    this.listingsSignal.update((items) =>
      items.map((item) => (item.id === listingId ? { ...item, listId: targetListId } : item))
    );
    this.persist();
  }

  renameListing(listingId: string, newLabel: string): void {
    const trimmed = newLabel.trim();
    this.listingsSignal.update((items) =>
      items.map((item) => {
        if (item.id !== listingId) {
          return item;
        }
        const baseline = item.defaultLabel ?? item.label;
        return {
          ...item,
          defaultLabel: baseline,
          label: trimmed || baseline,
        };
      })
    );
    this.persist();
  }

  deleteListing(listingId: string): void {
    this.listingsSignal.update((items) => items.filter((item) => item.id !== listingId));
    this.persist();
  }

  deleteList(listId: string): void {
    this.listsSignal.update((lists) => lists.filter((list) => list.id !== listId));
    this.listingsSignal.update((items) => items.filter((item) => item.listId !== listId));
    this.persist();
  }

  renameList(listId: string, newName: string): void {
    const trimmed = newName.trim();
    if (!trimmed) {
      throw new Error('List name cannot be empty.');
    }

    const duplicate = this.listsSignal().find(
      (list) => list.id !== listId && list.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A list named "${duplicate.name}" already exists.`);
    }

    this.listsSignal.update((lists) =>
      lists.map((list) => (list.id === listId ? { ...list, name: trimmed } : list))
    );
    this.persist();
  }

  private loadFromLocalStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as Partial<StoredState>;
      if (Array.isArray(parsed.lists)) {
        this.listsSignal.set(parsed.lists);
      }
      if (Array.isArray(parsed.listings)) {
        this.listingsSignal.set(parsed.listings);
      }
    } catch {
      // Ignore corrupt localStorage data and start cleanly empty
    }
  }

  private persist(): void {
    const state: StoredState = {
      lists: this.listsSignal(),
      listings: this.listingsSignal(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  private generateId(): string {
    return typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
}
