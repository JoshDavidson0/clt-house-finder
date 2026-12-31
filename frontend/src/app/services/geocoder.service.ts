import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { CLT_MAP_CONFIG } from '../constants/map-bounds';
import { GeocodeResult } from '../models/listing.model';

interface NominatimItem {
  lat: string;
  lon: string;
  display_name: string;
}

/**
 * Geocodes addresses using OpenStreetMap's free Nominatim API,
 * strictly bounded to the Charlotte, Mint Hill, and Matthews, NC area.
 */
@Injectable({ providedIn: 'root' })
export class GeocoderService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = 'https://nominatim.openstreetmap.org/search';

  geocode(query: string): Observable<GeocodeResult | null> {
    const trimmed = query.trim();
    if (!trimmed) {
      return of(null);
    }

    const { west, north, east, south } = CLT_MAP_CONFIG.bounds;
    const params = new HttpParams()
      .set('q', trimmed)
      .set('format', 'json')
      .set('limit', '1')
      .set('bounded', '1')
      .set('viewbox', `${west},${north},${east},${south}`);

    return this.http.get<NominatimItem[]>(this.endpoint, { params }).pipe(
      map((results) => {
        const match = results[0];
        if (!match) {
          return null;
        }
        return {
          lat: Number.parseFloat(match.lat),
          lng: Number.parseFloat(match.lon),
          formattedAddress: match.display_name,
        };
      }),
      catchError(() => of(null))
    );
  }
}
