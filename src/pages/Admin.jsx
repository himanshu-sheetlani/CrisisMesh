import React, { useEffect, useState } from "react";
import { MapContainer, TileLayer, useMap, Marker, Popup, CircleMarker } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.heat";
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider, db } from "../utils/firebase";
import { collection, onSnapshot, query, orderBy, limit } from "firebase/firestore";

// Fix Leaflet's default icon path issues
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

const HeatmapLayer = ({ points }) => {
    const map = useMap();

    useEffect(() => {
        if (!map || !points || points.length === 0) return;

        // Points for leaflet.heat are [lat, lng, intensity]
        // Increase intensity to make them popping more
        const heatPoints = points.map(p => [p.lat, p.lng, 3.0]);

        try {
             // Define a punchy high-contrast gradient
             const gradient = {
                 0.2: '#00ffff', // Cyan
                 0.4: '#00ff00', // Green
                 0.6: '#ffff00', // Yellow
                 0.8: '#ff8000', // Orange
                 1.0: '#ff0000'  // Red
             };

             const heat = L.heatLayer(heatPoints, {
                radius: 35, // Slightly larger radius
                blur: 20,
                maxZoom: 12, // Adjusted maxZoom
                minOpacity: 0.5, // Higher min opacity for visibility
                gradient: gradient
            }).addTo(map);

            return () => {
                map.removeLayer(heat);
            };
        } catch (error) {
            console.error("Leaflet Heatmap Error:", error);
        }
       
    }, [map, points]);

    return null;
};

// Default center (India roughly)
const defaultCenter = [20.5937, 78.9629];

function Admin() {
  const [user, setUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [rawPoints, setRawPoints] = useState([]);
  const [selectedSOS, setSelectedSOS] = useState(null);

  useEffect(() => {
     const unsubscribe = auth.onAuthStateChanged((u) => {
         console.log("Auth state changed:", u ? u.email : "No user");
         setUser(u);
         setLoadingAuth(false);
     });

     return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    
    // Listen to real-time SOS events
    const q = query(collection(db, "sos_events"), orderBy("timestamp", "desc"), limit(500));
    const unsubscribe = onSnapshot(q, (snapshot) => {
        const sosMap = new Map();

        snapshot.forEach((doc) => {
            const data = doc.data();
            // Group by sosId. Since query is ordered by timestamp descending,
            // the first time we see an sosId, it is the LATEST update.
            if (data.sosId && !sosMap.has(data.sosId)) {
                sosMap.set(data.sosId, data);
            }
        });

        // Convert Map to array and filter ONLY ACTIVE signals
        const points = Array.from(sosMap.values())
            .filter(event => event.status === "ACTIVE")
            .filter(data => data.location && data.location.lat && data.location.lng) // Safety check
            .map(data => ({ ...data, lat: data.location.lat, lng: data.location.lng }));

        setRawPoints(points);
    }, (error) => {
        console.error("Error fetching SOS events:", error);
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
      try {
          const result = await signInWithPopup(auth, googleProvider);
          console.log("LOGIN SUCCESS", result.user.displayName);
          setUser(result.user);
      } catch (error) {
          console.error("Login failed", error);
          alert("Login failed: " + error.message);
      }
  };

  if (loadingAuth) return <div className="h-screen w-full bg-gray-900 text-white flex items-center justify-center">Checking auth...</div>;

  if (!user) {
      return (
          <div className="flex flex-col items-center justify-center h-screen bg-gray-900 text-white p-4">
              <div className="max-w-md text-center space-y-6">
                <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-orange-500">
                    Crisis Mesh Admin
                </h1>
                <p className="text-gray-400">
                    Secure access for emergency coordinators only.
                </p>
                <div className="bg-gray-800 p-8 rounded-2xl shadow-2xl border border-gray-700">
                    <button 
                        onClick={handleLogin}
                        className="flex items-center gap-3 bg-white text-gray-900 px-8 py-4 rounded-xl font-bold hover:bg-gray-200 transition transform hover:scale-105 active:scale-95 w-full justify-center"
                    >
                        <svg className="w-6 h-6" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.11c-.22-.66-.35-1.36-.35-2.11s.13-1.45.35-2.11V7.05H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.95l3.66-2.84z" />
                            <path fill="#EA4335" d="M12 4.62c1.61 0 3.1.56 4.28 1.69l3.21-3.21C17.45 1.09 14.97 0 12 0 7.7 0 3.99 2.47 2.18 7.05l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                        </svg>
                        Sign in with Google
                    </button>
                </div>
              </div>
          </div>
      );
  }

  return (
      <div className="w-full h-screen relative bg-gray-900 isolate">
          {/* Force text black to see if tiles are just dark. But using standard tiles for now to verify layout */}
           <MapContainer 
            center={defaultCenter} 
            zoom={5} 
            scrollWheelZoom={true} 
            className="w-full h-full z-0"
            style={{ height: '100vh', width: '100vw', position: 'absolute', top: 0, left: 0 }}
          >
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
                url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            />
            <HeatmapLayer points={rawPoints} />
            
            {/* Interactive Markers for individual points */}
            {rawPoints.map((point, index) => (
                <CircleMarker 
                    key={index}
                    center={[point.lat, point.lng]}
                    radius={selectedSOS === point ? 8 : 5}
                    pathOptions={{ 
                        color: selectedSOS === point ? '#ffffff' : '#ff0000', 
                        fillColor: '#ff0000', 
                        fillOpacity: 0.7, 
                        weight: selectedSOS === point ? 2 : 1 
                    }}
                    eventHandlers={{
                        click: () => {
                            console.log("Selected SOS:", point);
                            setSelectedSOS(point);
                        }
                    }}
                >
                    <Popup>
                        <div className="text-gray-900 min-w-[150px]">
                            <strong>{point.sender?.name || "Unknown"}</strong><br/>
                            <span className="text-xs text-gray-500">{new Date(point.timestamp).toLocaleString()}</span>
                        </div>
                    </Popup>
                </CircleMarker>
            ))}
          </MapContainer>

          {/* Sidebar for Detailed View */}
          <div className={`absolute top-0 right-0 h-full w-80 bg-gray-900/95 backdrop-blur-xl border-l border-gray-800 transform transition-transform duration-300 ease-in-out z-[2000] p-6 text-white overflow-y-auto ${selectedSOS ? 'translate-x-0' : 'translate-x-full'}`}>
            <button 
                onClick={() => setSelectedSOS(null)}
                className="absolute top-4 right-4 text-gray-400 hover:text-white"
            >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>

            {selectedSOS ? (
                <div className="space-y-6 mt-8">
                    <div>
                        <h2 className="text-2xl font-bold bg-gradient-to-r from-red-500 to-orange-500 bg-clip-text text-transparent">SOS Signal</h2>
                        <p className="text-sm text-gray-400 font-mono mt-1">{selectedSOS.id}</p>
                    </div>

                    <div className="bg-gray-800/50 p-4 rounded-xl border border-gray-700 space-y-3">
                        <div>
                            <p className="text-xs text-gray-400 uppercase tracking-widest">SENDER</p>
                            <p className="text-lg font-bold">{selectedSOS.sender?.name || "Unknown"}</p>
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 uppercase tracking-widest">CONTACT</p>
                            <p className="font-mono text-green-400">{selectedSOS.sender?.phone || "N/A"}</p>
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 uppercase tracking-widest">BLOOD GROUP</p>
                            <p className="text-red-400 font-bold">{selectedSOS.sender?.bloodGroup || "Unknown"}</p>
                        </div>
                    </div>

                     <div className="bg-gray-800/50 p-4 rounded-xl border border-gray-700 space-y-3">
                        <div>
                            <p className="text-xs text-gray-400 uppercase tracking-widest">LOCATION</p>
                            <p className="font-mono text-sm">{selectedSOS.lat.toFixed(6)}, {selectedSOS.lng.toFixed(6)}</p>
                            <p className="text-xs text-gray-500 mt-1">Source: {selectedSOS.location?.source || "Unknown"}</p>
                        </div>
                        <div>
                            <p className="text-xs text-gray-400 uppercase tracking-widest">TIME</p>
                            <p className="text-sm">{new Date(selectedSOS.timestamp).toLocaleString()}</p>
                        </div>
                     </div>

                     <button 
                        className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl transition shadow-lg shadow-red-900/20"
                        onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${selectedSOS.lat},${selectedSOS.lng}`, '_blank')}
                     >
                        Open in Google Maps
                     </button>
                </div>
            ) : (
                <div className="flex items-center justify-center h-full text-gray-500">
                    Select a marker
                </div>
            )}
          </div>

          {/* Overlay UI */}
          <div className="absolute top-4 left-4 z-[1000] pointer-events-none">
            <div className="bg-gray-800/90 backdrop-blur-md border border-gray-700 p-4 rounded-xl shadow-2xl text-white min-w-[200px] pointer-events-auto">
                <div className="flex items-center gap-3 border-b border-gray-700 pb-3 mb-3">
                     {user.photoURL && <img src={user.photoURL} alt="Profile" className="w-8 h-8 rounded-full" />}
                     <div>
                        <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Authenticated</p>
                        <p className="text-sm font-medium truncate max-w-[150px]">{user.displayName}</p>
                     </div>
                </div>
                
                <div className="space-y-1 mb-4">
                    <p className="text-2xl font-black text-red-500">{rawPoints.length}</p>
                    <p className="text-xs text-gray-400 uppercase tracking-widest">Active SOS Signals</p>
                </div>

                <div className="flex flex-col gap-2">
                    <button 
                        onClick={() => auth.signOut()} 
                        className="text-xs bg-red-500/10 hover:bg-red-500/20 text-red-500 py-2 rounded-lg font-bold transition w-full"
                    >
                        Sign Out
                    </button>
                    <a href="/" className="text-xs text-center text-gray-500 hover:text-white py-2">
                        Back to App
                    </a>
                </div>
            </div>
          </div>
      </div>
  );
}

export default Admin;
