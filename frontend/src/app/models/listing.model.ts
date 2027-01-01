export type ListingSource = 'zillow' | 'apartments' | 'realtor';

export interface ParsedListingUrl {
  url: string;
  source: ListingSource;
  /** Cleaned address or complex name sent to the geocoder */
  extractedQuery: string;
  /** Friendly short label shown in the modal and popup */
  displayLabel: string;
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  formattedAddress: string;
}

export interface ListingList {
  id: string;
  name: string;
  createdAt: string;
}

export interface SavedListing {
  id: string;
  listId: string;
  url: string;
  source: ListingSource;
  label: string;
  /** Original auto-detected name from the URL, used to detect custom renames */
  defaultLabel?: string;
  /** Short optional user note displayed inside the pin popup */
  notes?: string;
  address: string;
  lat: number;
  lng: number;
  createdAt: string;
}
