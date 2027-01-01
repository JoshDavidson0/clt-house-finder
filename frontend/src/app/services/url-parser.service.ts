import { Injectable } from '@angular/core';
import { ListingSource, ParsedListingUrl } from '../models/listing.model';

interface ExtractedDetails {
  query: string;
  label: string;
}

const UPPERCASE_TOKENS = new Set(['nc', 'sc', 'nw', 'ne', 'sw', 'se', 'maa', 'amli', 'clt']);
const LOCAL_CITY_PATTERN =
  /\s+(charlotte|mint hill|matthews|pineville|huntersville|indian trail|stalling?s)\s+nc(\s+\d{5})?$/i;
const UNIT_SUFFIX_PATTERN =
  /\b(?:apt|apartment|unit|ste|suite|bldg|building|fl|floor|lot|#)\s*[a-z0-9-]+/gi;

/**
 * Extracts a searchable address or property name directly from Zillow,
 * Apartments.com, and Realtor.com URLs without scraping their HTML.
 */
@Injectable({ providedIn: 'root' })
export class UrlParserService {
  parseListingUrl(rawInput: string): ParsedListingUrl {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      throw new Error('Please paste a listing URL.');
    }

    let parsed: URL;
    try {
      const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      parsed = new URL(normalized);
    } catch {
      throw new Error('That does not look like a valid URL.');
    }

    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const source = this.detectSource(host);
    if (!source) {
      throw new Error('Please paste a Zillow, Apartments.com, or Realtor.com listing URL.');
    }

    const extracted = this.extractDetails(source, parsed.pathname);

    return {
      url: parsed.toString(),
      source,
      extractedQuery: extracted.query,
      displayLabel: extracted.label || this.fallbackLabel(source),
    };
  }

  private detectSource(host: string): ListingSource | null {
    if (host === 'zillow.com' || host.endsWith('.zillow.com')) {
      return 'zillow';
    }
    if (host === 'apartments.com' || host.endsWith('.apartments.com')) {
      return 'apartments';
    }
    if (host === 'realtor.com' || host.endsWith('.realtor.com')) {
      return 'realtor';
    }
    return null;
  }

  private extractDetails(source: ListingSource, pathname: string): ExtractedDetails {
    const segments = pathname.split('/').filter(Boolean);

    switch (source) {
      case 'zillow':
        return this.parseZillow(segments);
      case 'realtor':
        return this.parseRealtor(segments);
      case 'apartments':
        return this.parseApartments(segments);
    }
  }

  private parseZillow(segments: string[]): ExtractedDetails {
    // Example: /homedetails/1234-Main-St-Unit-2B-Charlotte-NC-28202/123456_zpid/
    const homeIdx = segments.indexOf('homedetails');
    if (homeIdx !== -1 && segments[homeIdx + 1]) {
      const full = this.humanizeSlug(segments[homeIdx + 1]);
      return {
        query: this.formatAddressForGeocode(full),
        label: this.stripLocalCitySuffix(full),
      };
    }

    // Example: /apartments/charlotte-nc/maa-south-park/5XhwNH/
    const aptIdx = segments.indexOf('apartments');
    if (aptIdx !== -1 && segments[aptIdx + 2]) {
      const name = this.humanizeSlug(segments[aptIdx + 2]);
      const city = this.humanizeSlug(segments[aptIdx + 1]);
      return {
        query: `${name}, ${city}`,
        label: name,
      };
    }

    // Example: /b/maa-south-park-charlotte-nc-5XhwNH/
    const bIdx = segments.indexOf('b');
    if (bIdx !== -1 && segments[bIdx + 1]) {
      const withoutId = segments[bIdx + 1].replace(/-[a-zA-Z0-9]{4,}$/, '');
      const full = this.humanizeSlug(withoutId);
      return {
        query: this.formatAddressForGeocode(full),
        label: this.stripLocalCitySuffix(full),
      };
    }

    return { query: '', label: '' };
  }

  private parseRealtor(segments: string[]): ExtractedDetails {
    // Examples:
    // /realestateandhomes-detail/1234-Main-St_Charlotte_NC_28202_M12345-67890
    // /rentals/details/1234-Main-St-Apt-101_Charlotte_NC_28202_M12345-67890
    // /apartments/MAA-South-Park_Charlotte_NC
    const detailSegment = segments.find(
      (seg) => /_nc(_|$)/i.test(seg) || /_M[0-9-]+$/i.test(seg)
    );
    if (!detailSegment) {
      return { query: '', label: '' };
    }

    const withoutListingId = detailSegment.replace(/_M[0-9-]+$/i, '');
    const parts = withoutListingId.split('_').map((part) => this.humanizeSlug(part));
    const streetOrName = parts[0] ?? '';
    const cleanedStreet = streetOrName.replace(UNIT_SUFFIX_PATTERN, '').replace(/\s+/g, ' ').trim();
    const rest = parts.slice(1);

    return {
      query: [cleanedStreet || streetOrName, ...rest].filter(Boolean).join(', '),
      label: streetOrName,
    };
  }

  private parseApartments(segments: string[]): ExtractedDetails {
    // Example: /maa-south-park-charlotte-nc/abc1234/
    if (segments.length === 0) {
      return { query: '', label: '' };
    }
    const full = this.humanizeSlug(segments[0]);
    return {
      query: this.formatAddressForGeocode(full),
      label: this.stripLocalCitySuffix(full),
    };
  }

  /**
   * Strips unit/apt numbers and inserts a comma before the local city
   * so geocoders reliably separate the street/property from city & state.
   */
  private formatAddressForGeocode(full: string): string {
    const withoutUnit = full.replace(UNIT_SUFFIX_PATTERN, '').replace(/\s+/g, ' ').trim();
    const match = withoutUnit.match(LOCAL_CITY_PATTERN);
    if (!match) {
      return withoutUnit;
    }

    const prefix = withoutUnit.slice(0, match.index).trim();
    const city = match[1];
    const zip = match[2]?.trim() ?? '';
    return [prefix, city, zip ? `NC ${zip}` : 'NC'].filter(Boolean).join(', ');
  }

  private stripLocalCitySuffix(text: string): string {
    const stripped = text.replace(LOCAL_CITY_PATTERN, '').trim();
    return stripped || text;
  }

  private humanizeSlug(slug: string): string {
    const decoded = decodeURIComponent(slug);
    const cleaned = decoded.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();

    return cleaned
      .split(' ')
      .map((word) => {
        const lower = word.toLowerCase();
        if (UPPERCASE_TOKENS.has(lower)) {
          return word.toUpperCase();
        }
        return word.charAt(0).toUpperCase() + lower.slice(1);
      })
      .join(' ');
  }

  private fallbackLabel(source: ListingSource): string {
    switch (source) {
      case 'zillow':
        return 'Zillow Listing';
      case 'apartments':
        return 'Apartments.com Listing';
      case 'realtor':
        return 'Realtor.com Listing';
    }
  }
}
