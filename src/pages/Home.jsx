/* eslint-disable no-unused-vars */
import React, { useEffect, useState } from "react";
import Layout from "../components/Layout";
import SOSButton from "../components/SOSButton";
import EmergencyProfile from "../components/EmergencyProfile";

import { initDB } from "../utils/db";
import {
  initMesh,
  sendMeshMessage,
  onMeshMessage,
  cleanupMesh,
} from "../mesh/meshManager";

import { MESSAGE_TYPES } from "../mesh/messageTypes";
import { getLocation } from "../utils/location";
import { db } from "../utils/firebase";
import { collection, addDoc } from "firebase/firestore";
import { getEmergencyProfile } from "../utils/db";
import { MapPin, Phone, Droplet, Clock } from 'lucide-react';

function Home() {
  const [peerId] = useState(() => crypto.randomUUID());
  const [meshStatus, setMeshStatus] = useState("disconnected");
  const [messages, setMessages] = useState([]);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [installStatus, setInstallStatus] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(false);

  const [internetStatus, setInternetStatus] = useState(
    navigator.onLine ? "online" : "offline"
  );

  useEffect(() => {
    const goOnline = () => setInternetStatus("online");
    const goOffline = () => setInternetStatus("offline");

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  useEffect(() => {
    initDB();

    initMesh(peerId);

    onMeshMessage((msg) => {
      console.log("📩 Mesh message:", msg);
      setMessages((prev) => [...prev, msg]);
    });

    return () => cleanupMesh();
  }, [peerId]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPromptEvent(event);
      setInstallDismissed(false);
    };

    const handleAppInstalled = () => {
      setInstallPromptEvent(null);
      setInstallStatus("installed");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    const onMeshConnected = () => setMeshStatus("connected");
    const onMeshDisconnected = () => setMeshStatus("disconnected");

    window.addEventListener("mesh-connected", onMeshConnected);
    window.addEventListener("mesh-disconnected", onMeshDisconnected);

    return () => {
      window.removeEventListener("mesh-connected", onMeshConnected);
      window.removeEventListener("mesh-disconnected", onMeshDisconnected);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPromptEvent) return;

    installPromptEvent.prompt();
    const { outcome } = await installPromptEvent.userChoice;
    setInstallStatus(outcome);
    setInstallPromptEvent(null);
  };

  const handleSOSTrigger = async () => {
    // 1. Get Location (GPS or Fallback)
    const location = await getLocation();
    
    // 2. Get Profile
    const profile = await getEmergencyProfile() || {};

    // 3. Construct Strict SOS Object
    const sosMessage = {
      id: crypto.randomUUID(),
      type: MESSAGE_TYPES.SOS,
      sender: {
        peerId,
        name: profile.name || "Unknown User",
        phone: profile.emergencyContact || "N/A",
        bloodGroup: profile.bloodGroup || "Unknown",
      },
      location,
      timestamp: Date.now(),
      ttl: 3,
      status: "ACTIVE",
    };

    console.log("🚨 TRIGGERING SOS:", sosMessage);

    // 4. Broadcast over real mesh
    sendMeshMessage(sosMessage);

    // 5. Update local UI
    setMessages((prev) => [...prev, sosMessage]);

    // 6. Log to Firestore (Fire & Forget)
    if (db) {
      try {
        await addDoc(collection(db, "sos_events"), {
          sender: sosMessage.sender,
          location: sosMessage.location,
          timestamp: sosMessage.timestamp,
          status: sosMessage.status,
        });
      } catch (e) {
        console.error("🔥 Firestore sync failed:", e);
      }
    }
  };

  const displayStatus =
    meshStatus === "connected"
      ? "connected"
      : internetStatus === "online"
      ? "connecting"
      : "offline";

  return (
    <Layout status={displayStatus}>
      {installPromptEvent && !installDismissed && (
        <div className="fixed top-4 inset-x-0 flex justify-center px-4 pointer-events-none z-50">
          <div className="pointer-events-auto bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-full max-w-md p-4">
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <p className="text-sm text-gray-100">
                  Install for quick access
                </p>
                <p className="text-xs text-gray-400">
                  Add to your home screen to use offline.
                </p>
                {installStatus && installStatus !== "installed" && (
                  <p className="text-[11px] text-gray-500 mt-2">
                    Install {installStatus}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleInstallClick}
                  className="bg-sky-600 hover:bg-sky-500 text-white text-sm px-3 py-1.5 rounded-md"
                >
                  Install
                </button>
                <button
                  aria-label="Dismiss install prompt"
                  onClick={() => setInstallDismissed(true)}
                  className="text-gray-400 hover:text-gray-200 text-lg leading-none px-2"
                >
                  ×
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        {/* Left Column: SOS & Status */}
        <div className="flex flex-col items-center justify-center py-8">
          <SOSButton onTrigger={handleSOSTrigger} />

          <p className="mt-8 text-center text-gray-400 text-sm max-w-xs">
            Peer ID: {peerId}
            <br />
            Internet: {internetStatus}
            <br />
            Mesh: {meshStatus}
          </p>
        </div>

        {/* Right Column: Profile & Alerts */}
        <div className="space-y-6">
          <EmergencyProfile />

          <div className="w-full h-px bg-gray-800 my-4 md:hidden" />

          <div className="px-4 md:px-0">
            <h3 className="text-sm text-gray-300 mb-2 font-medium tracking-wider uppercase">Live Alerts</h3>
            <div className="space-y-3">
              {messages.length === 0 && (
                <p className="text-gray-500 text-xs italic">No active alerts via mesh...</p>
              )}
              {messages.map((m, i) => (
                <div key={m.id || i} className="bg-gray-800/80 border border-red-500/30 rounded-lg p-3 shadow-lg relative overflow-hidden">
                   {/* SOS Type Indicator */}
                   <div className="absolute top-0 right-0 bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase rounded-bl-lg">
                     {m.type}
                   </div>
 
                   {/* Header: Sender Name */}
                   <div className="flex items-center gap-2 mb-2">
                     <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-lg">
                       🚨
                     </div>
                     <div>
                       <h4 className="text-sm font-bold text-white leading-tight">
                         {m.sender?.name || "Unknown User"}
                       </h4>
                       <p className="text-[10px] text-gray-400 font-mono">
                         {m.id?.slice(0,8)}...
                       </p>
                     </div>
                   </div>
 
                   {/* Details Grid */}
                   <div className="grid grid-cols-2 gap-2 text-xs text-gray-300">
                      {/* Location */}
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-red-400" />
                        <span>
                          {m.location ? (
                            <>
                              <a 
                                href={`https://www.google.com/maps/search/?api=1&query=${m.location.lat},${m.location.lng}`}
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="hover:text-red-300 hover:underline transition-colors block sm:inline"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {m.location.lat.toFixed(4)}, {m.location.lng.toFixed(4)}
                              </a>
                              <span className="text-[9px] text-gray-500 ml-1">
                                ({m.location.source})
                              </span>
                            </>
                          ) : "Locating..."}
                        </span>
                      </div>
 
                      {/* Blood Group */}
                      <div className="flex items-center gap-1.5">
                        <Droplet className="w-3.5 h-3.5 text-red-400" />
                        <span className="font-semibold text-white">
                          Blood: {m.sender?.bloodGroup || "?"}
                        </span>
                      </div>
 
                      {/* Phone */}
                      <div className="flex items-center gap-1.5 col-span-2 bg-gray-900/50 p-1.5 rounded">
                        <Phone className="w-3.5 h-3.5 text-green-400" />
                        <span className="font-mono text-green-400 tracking-wide">
                          {m.sender?.phone || "No Contact"}
                        </span>
                      </div>
 
                      {/* Time */}
                      <div className="flex items-center gap-1.5 col-span-2 text-[10px] text-gray-500 mt-1">
                         <Clock className="w-3 h-3" />
                         {new Date(m.timestamp).toLocaleTimeString()} · TTL: {m.ttl}
                      </div>
                   </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

export default Home;
