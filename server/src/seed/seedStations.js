/**
 * 30 Realistic Indian Automatic Weather Station (AWS) Locations
 * Includes the Punjab/North cluster (Ludhiana, Jalandhar, Patiala, Chandigarh, Ambala, Amritsar)
 * highlighted in the SIH26073 Execution Plan, plus major climate zones across India.
 */
export const INDIAN_AWS_STATIONS = [
  // Punjab & North Plains Cluster (Dense neighbor cluster for spatial consensus demo)
  { id: 'aws-ludhiana', name: 'Ludhiana AWS', lat: 30.901, lng: 75.8573, elevation_m: 247, state: 'Punjab' },
  { id: 'aws-jalandhar', name: 'Jalandhar AWS', lat: 31.326, lng: 75.5762, elevation_m: 228, state: 'Punjab' },
  { id: 'aws-patiala', name: 'Patiala AWS', lat: 30.3398, lng: 76.3869, elevation_m: 250, state: 'Punjab' },
  { id: 'aws-chandigarh', name: 'Chandigarh AWS', lat: 30.7333, lng: 76.7794, elevation_m: 321, state: 'Chandigarh' },
  { id: 'aws-ambala', name: 'Ambala AWS', lat: 30.3782, lng: 76.7767, elevation_m: 264, state: 'Haryana' },
  { id: 'aws-amritsar', name: 'Amritsar AWS', lat: 31.634, lng: 74.8723, elevation_m: 234, state: 'Punjab' },

  // Himalayan & Northern Stations
  { id: 'aws-shimla', name: 'Shimla Ridge AWS', lat: 31.1048, lng: 77.1734, elevation_m: 2206, state: 'Himachal Pradesh' },
  { id: 'aws-dehradun', name: 'Dehradun AWS', lat: 30.3165, lng: 78.0322, elevation_m: 640, state: 'Uttarakhand' },
  { id: 'aws-srinagar', name: 'Srinagar AWS', lat: 34.0837, lng: 74.7973, elevation_m: 1585, state: 'Jammu & Kashmir' },
  { id: 'aws-leh', name: 'Leh High-Alt AWS', lat: 34.1526, lng: 77.5771, elevation_m: 3500, state: 'Ladakh' },
  { id: 'aws-delhi', name: 'New Delhi Safdarjung AWS', lat: 28.5847, lng: 77.2056, elevation_m: 216, state: 'Delhi' },
  { id: 'aws-gurugram', name: 'Gurugram AWS', lat: 28.4595, lng: 77.0266, elevation_m: 217, state: 'Haryana' },

  // Arid & Western Plains
  { id: 'aws-jaipur', name: 'Jaipur AWS', lat: 26.9124, lng: 75.7873, elevation_m: 431, state: 'Rajasthan' },
  { id: 'aws-jodhpur', name: 'Jodhpur Thar AWS', lat: 26.2389, lng: 73.0243, elevation_m: 231, state: 'Rajasthan' },
  { id: 'aws-ahmedabad', name: 'Ahmedabad AWS', lat: 23.0225, lng: 72.5714, elevation_m: 53, state: 'Gujarat' },

  // Indo-Gangetic & Central India
  { id: 'aws-lucknow', name: 'Lucknow AWS', lat: 26.8467, lng: 80.9462, elevation_m: 123, state: 'Uttar Pradesh' },
  { id: 'aws-kanpur', name: 'Kanpur AWS', lat: 26.4499, lng: 80.3319, elevation_m: 126, state: 'Uttar Pradesh' },
  { id: 'aws-bhopal', name: 'Bhopal AWS', lat: 23.2599, lng: 77.4126, elevation_m: 527, state: 'Madhya Pradesh' },
  { id: 'aws-nagpur', name: 'Nagpur AWS', lat: 21.1458, lng: 79.0882, elevation_m: 310, state: 'Maharashtra' },
  { id: 'aws-patna', name: 'Patna AWS', lat: 25.5941, lng: 85.1376, elevation_m: 53, state: 'Bihar' },

  // East & Northeast India
  { id: 'aws-kolkata', name: 'Kolkata Alipore AWS', lat: 22.5354, lng: 88.3324, elevation_m: 9, state: 'West Bengal' },
  { id: 'aws-bhubaneswar', name: 'Bhubaneswar AWS', lat: 20.2961, lng: 85.8245, elevation_m: 45, state: 'Odisha' },
  { id: 'aws-guwahati', name: 'Guwahati AWS', lat: 26.1445, lng: 91.7362, elevation_m: 55, state: 'Assam' },

  // West Coast & Deccan
  { id: 'aws-mumbai', name: 'Mumbai Santacruz AWS', lat: 19.0896, lng: 72.8656, elevation_m: 14, state: 'Maharashtra' },
  { id: 'aws-pune', name: 'Pune IMD AWS', lat: 18.5204, lng: 73.8567, elevation_m: 560, state: 'Maharashtra' },
  { id: 'aws-panaji', name: 'Panaji Coastal AWS', lat: 15.4909, lng: 73.8278, elevation_m: 60, state: 'Goa' },
  { id: 'aws-hyderabad', name: 'Hyderabad Begumpet AWS', lat: 17.4435, lng: 78.4738, elevation_m: 545, state: 'Telangana' },

  // South & Coastal Peninsula
  { id: 'aws-bengaluru', name: 'Bengaluru AWS', lat: 12.9716, lng: 77.5946, elevation_m: 920, state: 'Karnataka' },
  { id: 'aws-chennai', name: 'Chennai Nungambakkam AWS', lat: 13.0623, lng: 80.2446, elevation_m: 16, state: 'Tamil Nadu' },
  { id: 'aws-kochi', name: 'Kochi Coastal AWS', lat: 9.9312, lng: 76.2673, elevation_m: 7, state: 'Kerala' }
];

const EARTH_RADIUS_KM = 6371;

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

/**
 * Computes up to `maxNeighbors` nearest stations within `maxRadiusKm`
 * (falling back to nearest overall if an isolated station like Leh has < 2 within 250 km).
 */
export function computeStationNeighbors(stations, maxNeighbors = 5, maxRadiusKm = 250) {
  const edges = [];

  for (const station of stations) {
    const candidates = stations
      .filter((other) => other.id !== station.id)
      .map((other) => {
        const distance_km = Math.max(1, Number(haversineKm(station.lat, station.lng, other.lat, other.lng).toFixed(2)));
        return {
          station_id: station.id,
          neighbor_id: other.id,
          distance_km,
          weight: Number((1 / (distance_km * distance_km)).toFixed(8))
        };
      })
      .sort((a, b) => a.distance_km - b.distance_km);

    let withinRadius = candidates.filter((c) => c.distance_km <= maxRadiusKm);
    if (withinRadius.length < 3) {
      withinRadius = candidates.slice(0, Math.min(3, candidates.length));
    }

    const selected = withinRadius.slice(0, maxNeighbors);
    const weightSum = selected.reduce((acc, item) => acc + item.weight, 0) || 1;
    for (const item of selected) {
      edges.push({
        ...item,
        weight: Number((item.weight / weightSum).toFixed(6))
      });
    }
  }

  return edges;
}
