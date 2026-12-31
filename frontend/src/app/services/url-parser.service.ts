import { Injectable } from '@angular/core';
import { ListingSource, ParsedListingUrl } from '../models/listing.model';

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

    const extractedQuery = this.extractAddressQuery(source, parsed.pathname);
    const displayLabel = extractedQuery || this.fallbackLabel(source);

    return {
      url: parsed.toString(),
      source,
      extractedQuery,
      displayLabel,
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

  private extractAddressQuery(source: ListingSource, pathname: string): string {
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

  private parseZillow(segments: string[]): string {
    // Example: /homedetails/1234-Main-St-Charlotte-NC-28202/123456_zpid/
    const homeIdx = segments.indexOf('homedetails');
    if (homeIdx !== -1 && segments[homeIdx + 1]) {
      return this.humanizeSlug(segments[homeIdx + 1]);
    }

    // Example: /apartments/charlotte-nc/the-vue/5Xj8k/
    const aptIdx = segments.indexOf('apartments');
    if (aptIdx !== -1 && segments[aptIdx + 2]) {
      const name = this.humanizeSlug(segments[aptIdx + 2]);
      const city = this.humanizeSlug(segments[aptIdx + 1]);
      return `${name}, ${city}`;
    }

    // Example: /b/the-vue-charlotte-nc-5Xj8k/
    const bIdx = segments.indexOf('b');
    if (bIdx !== -1 && segments[bIdx + 1]) {
      const withoutId = segments[bIdx + 1].replace(/-[a-zA-Z0-9]{4,}$/, '');
      return this.humanizeSlug(withoutId);
    }

    return '';
  }

  private parseRealtor(segments: string[]): string {
    // Example: /realestateandhomes-detail/1234-Main-St_Charlotte_NC_28202_M12345-67890
    // Example: /rentals/details/1234-Main-St_Charlotte_NC_28202_M12345-67890
    const detailSegment = segments.find((seg) => seg.includes('_NC_') || seg.includes('_M'));
    if (!detailSegment) {
      return '';
    }

    const withoutListingId = detailSegment.replace(/_M[0-9-]+$/i, '');
    return withoutListingId
      .split('_')
      .map((part) => this.humanizeSlug(part))
      .join(', ');
  }

  private parseApartments(segments: string[]): string {
    // Example: /the-vue-charlotte-nc/abc1234/
    if (segments.length === 0) {
      return '';
    }
    return this.humanizeSlug(segments[0]);
  }

  private humanizeSlug(slug: string): string {
    const decoded = decodeURIComponent(slug);
    const cleaned = decoded.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();

    return cleaned
      .split(' ')
      .map((word) => {
        if (/^(nc|sc|nw|ne|sw|se|dr|rd|st|ln|ct|ave|blvd|pkwy|pl|cir|trl)$/i.test(word)) {
          return word.toUpperCase() === 'NC' || word.toUpperCase() === 'SC'
            ? word.toUpperCase()
            : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        }
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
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
