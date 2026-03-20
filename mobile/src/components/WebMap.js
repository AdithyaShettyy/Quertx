import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';

// Web Map Component using Leaflet
const WebMap = ({ 
  region, 
  markers = [], 
  userLocation,
  onMarkerPress,
  routeCoordinates,
  style 
}) => {
  const mapRef = useRef(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const leafletMapRef = useRef(null);
  const markersLayerRef = useRef(null);

  useEffect(() => {
    // Load Leaflet CSS and JS
    if (typeof window !== 'undefined' && !window.L) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);

      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => {
        setMapLoaded(true);
      };
      document.head.appendChild(script);
    } else if (typeof window !== 'undefined' && window.L) {
      setMapLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!mapLoaded || !mapRef.current || typeof window === 'undefined' || !window.L) return;

    // Initialize map if not already done
    if (!leafletMapRef.current) {
      leafletMapRef.current = window.L.map(mapRef.current).setView(
        [region?.latitude || 12.9716, region?.longitude || 77.5946],
        region?.latitudeDelta ? Math.round(14 - Math.log2(region.latitudeDelta * 111)) : 13
      );

      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
      }).addTo(leafletMapRef.current);

      markersLayerRef.current = window.L.layerGroup().addTo(leafletMapRef.current);
    }

    // Update view
    if (region) {
      leafletMapRef.current.setView([region.latitude, region.longitude]);
    }

    // Clear existing markers
    if (markersLayerRef.current) {
      markersLayerRef.current.clearLayers();
    }

    // Add user location marker
    if (userLocation) {
      const userIcon = window.L.divIcon({
        className: 'user-marker',
        html: `<div style="
          width: 20px;
          height: 20px;
          background: #2563eb;
          border: 3px solid white;
          border-radius: 50%;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        "></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      window.L.marker([userLocation.latitude, userLocation.longitude], { icon: userIcon })
        .addTo(markersLayerRef.current);
    }

    // Add POI markers
    markers.forEach((marker, index) => {
      if (!marker.coordinate) return;

      const icon = window.L.divIcon({
        className: 'poi-marker',
        html: `<div style="
          width: 36px;
          height: 36px;
          background: ${marker.pinColor || '#10b981'};
          border: 2px solid white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
          color: white;
          font-size: 18px;
        ">${marker.icon || '📍'}</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
      });

      const m = window.L.marker(
        [marker.coordinate.latitude, marker.coordinate.longitude],
        { icon }
      ).addTo(markersLayerRef.current);

      if (marker.title) {
        m.bindPopup(`
          <div style="min-width: 150px;">
            <strong style="font-size: 14px;">${marker.title}</strong>
            ${marker.description ? `<p style="margin: 5px 0 0; font-size: 12px; color: #666;">${marker.description}</p>` : ''}
          </div>
        `);
      }

      m.on('click', () => {
        if (onMarkerPress) {
          onMarkerPress(marker, index);
        }
      });
    });

    // Add route polyline
    if (routeCoordinates && routeCoordinates.length > 1) {
      const latlngs = routeCoordinates.map(coord => [coord.latitude, coord.longitude]);
      window.L.polyline(latlngs, {
        color: '#2563eb',
        weight: 4,
        opacity: 0.8,
      }).addTo(markersLayerRef.current);
    }

    return () => {
      // Cleanup on unmount
    };
  }, [mapLoaded, region, markers, userLocation, routeCoordinates]);

  if (!mapLoaded) {
    return (
      <View style={[styles.container, style, styles.loading]}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading map...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <div 
        ref={mapRef} 
        style={{ 
          width: '100%', 
          height: '100%',
          borderRadius: 12,
        }} 
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: 12,
  },
  loading: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f0f0',
  },
  loadingText: {
    marginTop: 10,
    color: '#666',
  },
});

export default WebMap;
