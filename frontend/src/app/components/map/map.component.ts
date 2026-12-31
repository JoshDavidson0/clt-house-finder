import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import * as L from 'leaflet';
import { CLT_MAP_CONFIG } from '../../constants/map-bounds';

@Component({
  selector: 'app-map',
  standalone: true,
  templateUrl: './map.component.html',
  styleUrl: './map.component.scss',
})
export class MapComponent implements AfterViewInit, OnDestroy {
  @ViewChild('mapContainer', { static: true })
  private mapContainer!: ElementRef<HTMLDivElement>;

  private map?: L.Map;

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
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }
}
