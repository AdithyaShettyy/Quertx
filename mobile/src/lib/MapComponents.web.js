// MapComponents.web.js - Web-specific map implementation using Leaflet
import React, { useRef, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';

// Web Map using Leaflet via iframe
const MapView = React.forwardRef(({ 
  style, 
  region, 
  initialRegion,
  showsUserLocation,
  children,
  onPress,
  onRegionChange,
  onRegionChangeComplete,
  onMapReady,
  ...props 
}, ref) => {
  const iframeRef = useRef(null);
  const [markers, setMarkers] = useState([]);
  const [circles, setCircles] = useState([]);
  const [polylines, setPolylines] = useState([]);
  
  const mapRegion = region || initialRegion || {
    latitude: 20.5937,
    longitude: 78.9629,
    latitudeDelta: 10,
    longitudeDelta: 10,
  };

  // Extract data from children
  useEffect(() => {
    const extractedMarkers = [];
    const extractedCircles = [];
    const extractedPolylines = [];
    
    React.Children.forEach(children, (child) => {
      if (!child) return;
      
      const displayName = child.type?.displayName;
      
      if (displayName === 'Marker' && child.props.coordinate) {
        extractedMarkers.push({
          id: child.key || `marker-${extractedMarkers.length}`,
          latitude: child.props.coordinate.latitude,
          longitude: child.props.coordinate.longitude,
          title: child.props.title || '',
          description: child.props.description || '',
          pinColor: child.props.pinColor || 'red',
        });
      } else if (displayName === 'Circle' && child.props.center) {
        extractedCircles.push({
          center: child.props.center,
          radius: child.props.radius || 100,
          fillColor: child.props.fillColor || 'rgba(0,0,255,0.2)',
          strokeColor: child.props.strokeColor || 'blue',
        });
      } else if (displayName === 'Polyline' && child.props.coordinates) {
        extractedPolylines.push({
          coordinates: child.props.coordinates,
          strokeColor: child.props.strokeColor || '#2196F3',
          strokeWidth: child.props.strokeWidth || 3,
        });
      }
    });
    
    setMarkers(extractedMarkers);
    setCircles(extractedCircles);
    setPolylines(extractedPolylines);
  }, [children]);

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
        .user-location-marker {
          background: #4285F4;
          border: 3px solid white;
          border-radius: 50%;
          width: 16px;
          height: 16px;
          box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        const center = [${mapRegion.latitude}, ${mapRegion.longitude}];
        const zoom = ${Math.round(15 - Math.log2(mapRegion.latitudeDelta || 0.01))};
        
        const map = L.map('map').setView(center, zoom);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map);
        
        // Add markers
        const markers = ${JSON.stringify(markers)};
        markers.forEach(m => {
          if (m.latitude && m.longitude) {
            const marker = L.marker([m.latitude, m.longitude]).addTo(map);
            if (m.title || m.description) {
              marker.bindPopup('<b>' + (m.title || '') + '</b>' + (m.description ? '<br>' + m.description : ''));
            }
          }
        });
        
        // Add circles
        const circles = ${JSON.stringify(circles)};
        circles.forEach(c => {
          if (c.center && c.center.latitude && c.center.longitude) {
            L.circle([c.center.latitude, c.center.longitude], {
              radius: c.radius,
              fillColor: c.fillColor,
              color: c.strokeColor,
              fillOpacity: 0.3,
            }).addTo(map);
          }
        });
        
        // Add polylines
        const polylines = ${JSON.stringify(polylines)};
        polylines.forEach(p => {
          if (p.coordinates && p.coordinates.length > 0) {
            const latlngs = p.coordinates.map(c => [c.latitude, c.longitude]);
            L.polyline(latlngs, {
              color: p.strokeColor,
              weight: p.strokeWidth,
            }).addTo(map);
          }
        });
        
        // Show user location
        ${showsUserLocation ? `
        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(function(pos) {
            const userIcon = L.divIcon({
              className: 'user-location-marker',
              iconSize: [16, 16],
              iconAnchor: [8, 8],
            });
            L.marker([pos.coords.latitude, pos.coords.longitude], { icon: userIcon }).addTo(map);
          }, function(err) {
            console.log('Geolocation error:', err);
          });
        }
        ` : ''}
        
        // Notify parent when map is ready
        window.parent.postMessage({ type: 'mapReady' }, '*');
      </script>
    </body>
    </html>
  `;

  useEffect(() => {
    const handleMessage = (event) => {
      if (event.data?.type === 'mapReady' && onMapReady) {
        onMapReady();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onMapReady]);

  // Expose methods via ref
  React.useImperativeHandle(ref, () => ({
    animateToRegion: (region, duration) => {
      // For iframe-based maps, we'd need to post a message
      console.log('animateToRegion called', region);
    },
    fitToCoordinates: (coordinates, options) => {
      console.log('fitToCoordinates called', coordinates);
    },
  }));

  return (
    <View style={[styles.container, style]}>
      <iframe
        ref={iframeRef}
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

MapView.displayName = 'MapView';

// Marker component - just a data holder, rendered by MapView
const Marker = ({ coordinate, title, description, onPress, children, ...props }) => {
  return null;
};
Marker.displayName = 'Marker';

// Circle component
const Circle = ({ center, radius, fillColor, strokeColor, ...props }) => {
  return null;
};
Circle.displayName = 'Circle';

// Polyline component
const Polyline = ({ coordinates, strokeColor, strokeWidth, ...props }) => {
  return null;
};
Polyline.displayName = 'Polyline';

// Callout component
const Callout = ({ children, ...props }) => {
  return children || null;
};
Callout.displayName = 'Callout';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#e0e0e0',
  },
});

export default MapView;
export { Marker, Circle, Polyline, Callout };
