// 📌 GPS + OFFLINE LOCATION STRATEGY
// 1. Try high-accuracy GPS (timeout 5s)
// 2. If fails, try getting last known location from localStorage
// 3. Return object with source metadata

export const getLocation = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) {
      console.warn("Geolocation not supported");
      resolve(getCachedLocation());
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const location = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          source: "gps",
          timestamp: Date.now(),
        };
        // Cache it immediately
        localStorage.setItem("lastLocation", JSON.stringify(location));
        resolve(location);
      },
      (err) => {
        console.warn("GPS failed, using fallback:", err.message);
        resolve(getCachedLocation());
      },
      { enableHighAccuracy: true, timeout: 5000 }
    );
  });

const getCachedLocation = () => {
  try {
    const cached = localStorage.getItem("lastLocation");
    if (cached) {
      const parsed = JSON.parse(cached);
      return { ...parsed, source: "last-known" };
    }
  } catch (e) {
    console.error("Failed to parse cached location", e);
  }
  return null;
};
