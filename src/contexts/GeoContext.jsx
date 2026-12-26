import React, { createContext, useContext, useState, useCallback } from 'react';

const GeoContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useGeo = () => useContext(GeoContext);

export const GeoProvider = ({ children }) => {
  const [currentPosition, setCurrentPosition] = useState(null);
  const [geoError, setGeoError] = useState(null);
  const [loading, setLoading] = useState(false);

  /**
   * Fetches the current location once.
   * Returns a promise resolving to { lat, lng } or null.
   */
  const getCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported by your browser.');
      return Promise.resolve(null);
    }

    setLoading(true);
    setGeoError(null);

    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy
          };
          setCurrentPosition(coords);
          setGeoError(null);
          setLoading(false);
          resolve(coords);
        },
        (error) => {
          let msg = 'Failed to retrieve location.';
          if (error.code === error.PERMISSION_DENIED) {
            msg = 'Location permission was denied by the browser.';
          } else if (error.code === error.TIMEOUT) {
            msg = 'Location request timed out.';
          }
          setGeoError(msg);
          setLoading(false);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    });
  }, []);

  return (
    <GeoContext.Provider value={{
      currentPosition,
      geoError,
      loading,
      getCurrentLocation
    }}>
      {children}
    </GeoContext.Provider>
  );
};
