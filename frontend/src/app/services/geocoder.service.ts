import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap } from 'rxjs';
import { CLT_MAP_CONFIG } from '../constants/map-bounds';
import { GeocodeResult } from '../models/listing.model';

interface ArcGisResponse {
  candidates?: Array<{
    address: string;
    score: number;
    location: { x: number; y: number };
    attributes?: {
      Addr_type?: string;
    };
  }>;
}

interface NominatimItem {
  lat: string;
  lon: string;
  display_name: string;
}

const SPECIFIC_ARCGIS_TYPES = new Set([
  'PointAddress',
  'Subaddress',
  'StreetAddress',
  'StreetInt',
  'StreetName',
  'POI',
]);

/**
 * Geocodes addresses in the Charlotte, Mint Hill, and Matthews, NC area.
 * Uses ArcGIS World Geocoder first (handles US street addresses, unit numbers,
 * and many POIs accurately without an API key) and falls back to OpenStreetMap
 * Nominatim if ArcGIS has no specific match.
 */
@Injectable({ providedIn: 'root' })
export class GeocoderService {
  private readonly http = inject(HttpClient);
  private readonly arcgisEndpoint =
    'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates';
  private readonly nominatimEndpoint = 'https://nominatim.openstreetmap.org/search';

  geocode(query: string): Observable<GeocodeResult | null> {
    const trimmed = query.trim();
    if (!trimmed) {
      return of(null);
    }

    return this.geocodeWithArcGis(trimmed).pipe(
      switchMap((result) => (result ? of(result) : this.geocodeWithNominatim(trimmed)))
    );
  }

  private geocodeWithArcGis(query: string): Observable<GeocodeResult | null> {
    const { west, south, east, north } = CLT_MAP_CONFIG.bounds;
    const params = new HttpParams()
      .set('f', 'json')
      .set('SingleLine', query)
      .set('searchExtent', `${west},${south},${east},${north}`)
      .set('maxLocations', '1')
      .set('outFields', 'Addr_type');

    return this.http.get<ArcGisResponse>(this.arcgisEndpoint, { params }).pipe(
      map((response) => {
        const match = response.candidates?.[0];
        if (!match || match.score < 75) {
          return null;
        }

        const addrType = match.attributes?.Addr_type ?? '';
        if (addrType && !SPECIFIC_ARCGIS_TYPES.has(addrType)) {
          // Reject vague city/neighborhood-only matches so we don't drop an inaccurate pin
          return null;
        }

        const lat = match.location.y;
        const lng = match.location.x;
        if (!this.isWithinBounds(lat, lng)) {
          return null;
        }

        return {
          lat,
          lng,
          formattedAddress: match.address,
        };
      }),
      catchError(() => of(null))
    );
  }

  private geocodeWithNominatim(query: string): Observable<GeocodeResult | null> {
    const { west, north, east, south } = CLT_MAP_CONFIG.bounds;
    const params = new HttpParams()
      .set('q', query)
      .set('format', 'json')
      .set('limit', '1')
      .set('bounded', '1')
      .set('viewbox', `${west},${north},${east},${south}`);

    return this.http.get<NominatimItem[]>(this.nominatimEndpoint, { params }).pipe(
      map((results) => {
        const match = results[0];
        if (!match) {
          return null;
        }
        const lat = Number.parseFloat(match.lat);
        const lng = Number.parseFloat(match.lon);
        if (!this.isWithinBounds(lat, lng)) {
          return null;
        }
        return {
          lat,
          lng,
          formattedAddress: match.display_name,
        };
      }),
      catchError(() => of(null))
    );
  }

  private isWithinBounds(lat: number, lng: number): boolean {
    const { south, north, west, east } = CLT_MAP_CONFIG.bounds;
    return lat >= south && lat <= north && lng >= west && lng <= east;
  }
}
