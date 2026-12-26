/**
 * Route & Geocoding Service
 * Interfaces with OpenStreetMap's Nominatim (Geocoding) and OSRM (Routing) APIs.
 */

/**
 * Geocodes a text address to latitude and longitude coordinates.
 * Accepts optional proximity { lat, lng } to prioritize nearby search results.
 * 
 * @param {string} address - The text address to search for.
 * @param {{lat: number, lng: number}|null} [proximity=null] - Optional center point for nearby bias.
 * @returns {Promise<Array<{lat: number, lng: number, display_name: string}>>}
 */
export async function geocodeAddress(address, proximity = null) {
  if (!address || address.trim().length < 2) return [];
  
  const queryParam = encodeURIComponent(address.trim());
  let url = `https://nominatim.openstreetmap.org/search?q=${queryParam}&format=json&limit=10&countrycodes=in`;
  
  if (proximity && typeof proximity.lat === 'number' && typeof proximity.lng === 'number') {
    const delta = 0.5; // ~50km bounding box
    const minLng = proximity.lng - delta;
    const maxLng = proximity.lng + delta;
    const maxLat = proximity.lat + delta;
    const minLat = proximity.lat - delta;
    url += `&lat=${proximity.lat}&lon=${proximity.lng}&viewbox=${minLng},${maxLat},${maxLng},${minLat}`;
  }

  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Claimora-Expense-OS-V2' // Required by Nominatim Policy
      }
    });
    
    if (!response.ok) {
      throw new Error(`Nominatim error: ${response.statusText}`);
    }
    
    let data = await response.json();

    // If local biased search yielded 0 results and proximity was provided, retry global search without viewbox as fallback
    if ((!data || data.length === 0) && proximity) {
      const fallbackUrl = `https://nominatim.openstreetmap.org/search?q=${queryParam}&format=json&limit=10&countrycodes=in`;
      const fallbackResp = await fetch(fallbackUrl, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Claimora-Expense-OS-V2'
        }
      });
      if (fallbackResp.ok) {
        data = await fallbackResp.json();
      }
    }

    if (!data) return [];
    
    return data.map(item => ({
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
      display_name: item.display_name
    }));
  } catch (error) {
    console.error('Geocoding failed:', error);
    throw error;
  }
}

/**
 * Calculates driving routes between start and end coordinates.
 * Requests alternative routes if available.
 * 
 * @param {{lat: number, lng: number}} start - Start coordinates
 * @param {{lat: number, lng: number}} end - End coordinates
 * @returns {Promise<Array<{distance: number, duration: number, path: Array<[number, number]>}>>}
 */
export async function calculateDrivingRoutes(start, end) {
  if (!start || !end) return [];
  
  // OSRM coordinates are in lng,lat format
  const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson&alternatives=true`;
  
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`OSRM error: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      return [];
    }
    
    // Map OSRM routes to a standardized structure
    return data.routes.map((route, index) => {
      // OSRM returns coordinates as [lng, lat], Leaflet needs [lat, lng]
      const path = route.geometry.coordinates.map(coord => [coord[1], coord[0]]);
      
      return {
        id: `route-${index}`,
        distance: route.distance / 1000, // convert meters to kilometers
        duration: route.duration / 60,   // convert seconds to minutes
        path: path,
        summary: route.legs?.[0]?.summary || `Route ${index + 1}`
      };
    });
  } catch (error) {
    console.error('OSRM routing failed:', error);
    throw error;
  }
}

/**
 * Reverse geocodes coordinates to a text address.
 * 
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {Promise<string>} - Display name of the address
 */
export async function reverseGeocodeCoords(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`;
  
  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Claimora-Expense-OS-V2'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Nominatim error: ${response.statusText}`);
    }
    
    const data = await response.json();
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch (error) {
    console.error('Reverse geocoding failed:', error);
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

