const geolib = require('geolib');

/**
 * Calculate distance between two GPS coordinates in meters
 */
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  return geolib.getDistance(
    { latitude: lat1, longitude: lon1 },
    { latitude: lat2, longitude: lon2 }
  );
};

/**
 * Check if user is within allowed radius of quest location
 */
const isWithinRadius = (userLat, userLon, questLat, questLon, radiusMeters) => {
  const distance = calculateDistance(userLat, userLon, questLat, questLon);
  return {
    withinRadius: distance <= radiusMeters,
    distance,
    radiusMeters
  };
};

/**
 * Validate GPS coordinates
 */
const isValidCoordinates = (lat, lon) => {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
};

module.exports = {
  calculateDistance,
  isWithinRadius,
  isValidCoordinates
};
