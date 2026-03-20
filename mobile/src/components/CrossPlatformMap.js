import React from 'react';
import { Platform } from 'react-native';

// Platform-specific map imports
let MapComponent;
let MarkerComponent;
let CircleComponent;
let PolylineComponent;
let CalloutComponent;

if (Platform.OS === 'web') {
  // Web uses our custom Leaflet wrapper
  const WebMap = require('./WebMap').default;
  MapComponent = WebMap;
  // Web doesn't use separate marker components - they're handled internally
  MarkerComponent = () => null;
  CircleComponent = () => null;
  PolylineComponent = () => null;
  CalloutComponent = ({ children }) => children;
} else {
  // Native uses react-native-maps
  const RNMaps = require('react-native-maps');
  MapComponent = RNMaps.default;
  MarkerComponent = RNMaps.Marker;
  CircleComponent = RNMaps.Circle;
  PolylineComponent = RNMaps.Polyline;
  CalloutComponent = RNMaps.Callout;
}

// Cross-platform Map component
export const CrossPlatformMap = React.forwardRef(({ 
  children,
  style,
  region,
  initialRegion,
  showsUserLocation,
  onRegionChange,
  onRegionChangeComplete,
  onPress,
  markers = [],
  userLocation,
  routeCoordinates,
  onMarkerPress,
  ...props 
}, ref) => {
  if (Platform.OS === 'web') {
    return (
      <MapComponent
        ref={ref}
        style={style}
        region={region || initialRegion}
        markers={markers}
        userLocation={userLocation}
        routeCoordinates={routeCoordinates}
        onMarkerPress={onMarkerPress}
        {...props}
      />
    );
  }

  // Native MapView
  return (
    <MapComponent
      ref={ref}
      style={style}
      region={region}
      initialRegion={initialRegion}
      showsUserLocation={showsUserLocation}
      onRegionChange={onRegionChange}
      onRegionChangeComplete={onRegionChangeComplete}
      onPress={onPress}
      {...props}
    >
      {children}
    </MapComponent>
  );
});

export const Marker = MarkerComponent;
export const Circle = CircleComponent;
export const Polyline = PolylineComponent;
export const Callout = CalloutComponent;

export default CrossPlatformMap;
