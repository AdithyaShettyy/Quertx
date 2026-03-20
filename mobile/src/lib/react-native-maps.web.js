// This is a web-only shim for react-native-maps
// Metro will pick this up for web builds due to .web.js extension

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

// Web Map using Leaflet via iframe
const WebMapView = React.forwardRef(({ 
  style, 
  region, 
  initialRegion,
  showsUserLocation,
  children,
  markers = [],
  onPress,
  onRegionChange,
  onRegionChangeComplete,
  ...props 
}, ref) => {
  const mapRegion = region || initialRegion || {
    latitude: 20.5937,
    longitude: 78.9629,
    latitudeDelta: 10,
    longitudeDelta: 10,
  };

  // Extract markers from children if they are Marker components
  const extractedMarkers = React.Children.toArray(children)
    .filter(child => child?.type?.displayName === 'Marker')
    .map((child, index) => ({
      id: `marker-${index}`,
      latitude: child.props.coordinate?.latitude,
      longitude: child.props.coordinate?.longitude,
      title: child.props.title || '',
      description: child.props.description || '',
      pinColor: child.props.pinColor || 'red',
    }));

  const allMarkers = [...markers, ...extractedMarkers].filter(m => m.latitude && m.longitude);

  const mapHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body, #map { width: 100%; height: 100%; }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        const map = L.map('map').setView([${mapRegion.latitude}, ${mapRegion.longitude}], 13);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors'
        }).addTo(map);
        
        const markers = ${JSON.stringify(allMarkers)};
        markers.forEach(m => {
          if (m.latitude && m.longitude) {
            const marker = L.marker([m.latitude, m.longitude]).addTo(map);
            if (m.title) {
              marker.bindPopup('<b>' + m.title + '</b>' + (m.description ? '<br>' + m.description : ''));
            }
          }
        });
        
        ${showsUserLocation ? `
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(function(pos) {
            const userMarker = L.circleMarker([pos.coords.latitude, pos.coords.longitude], {
              radius: 8,
              fillColor: '#4285F4',
              color: '#fff',
              weight: 2,
              opacity: 1,
              fillOpacity: 1
            }).addTo(map);
          });
        }
        ` : ''}
      </script>
    </body>
    </html>
  `;

  return (
    <View style={[styles.container, style]} ref={ref}>
      <iframe
        srcDoc={mapHTML}
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
        }}
        title="Map"
      />
    </View>
  );
});

WebMapView.displayName = 'MapView';

// Marker component for web (renders nothing, data extracted by parent)
const Marker = ({ coordinate, title, description, onPress, children, ...props }) => {
  return null; // Markers are handled by the WebMapView component
};
Marker.displayName = 'Marker';

// Circle component for web
const Circle = ({ center, radius, fillColor, strokeColor, ...props }) => {
  return null; // Circles are handled by the WebMapView component
};
Circle.displayName = 'Circle';

// Polyline component for web
const Polyline = ({ coordinates, strokeColor, strokeWidth, ...props }) => {
  return null;
};
Polyline.displayName = 'Polyline';

// Callout component for web
const Callout = ({ children, ...props }) => {
  return children || null;
};
Callout.displayName = 'Callout';

// Other exports that might be used
const PROVIDER_GOOGLE = 'google';
const PROVIDER_DEFAULT = null;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e0e0e0',
  },
});

export default WebMapView;
export { 
  Marker, 
  Circle, 
  Polyline, 
  Callout,
  PROVIDER_GOOGLE,
  PROVIDER_DEFAULT,
};
