/* eslint-disable no-unused-vars */
import React, { useEffect, useState } from "react";
import Layout from "./components/Layout";
import SOSButton from "./components/SOSButton";
import EmergencyProfile from "./components/EmergencyProfile";

import { initDB } from "./utils/db";
import {
  initMesh,
  sendMeshMessage,
  onMeshMessage,
  cleanupMesh,
} from "./mesh/meshManager";
import { MESSAGE_TYPES } from "./mesh/messageTypes";

function App() {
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

  const handleSOSTrigger = () => {
    const sosMessage = {
      type: MESSAGE_TYPES.SOS,
      from: peerId,
      timestamp: Date.now(),
      payload: {
        message: "Emergency SOS triggered",
      },
    };

    // Broadcast over real mesh
    sendMeshMessage(sosMessage);

    setMessages((prev) => [...prev, sosMessage]);
  };

  const displayStatus =
    meshStatus === "connected"
      ? "Mesh Connected"
      : internetStatus === "online"
      ? "Connecting"
      : "Offline";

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

      <div className="w-full h-px bg-gray-800 my-4" />

      <EmergencyProfile />

      <div className="mt-6 px-4">
        <h3 className="text-sm text-gray-300 mb-2">Mesh Messages</h3>
        <ul className="text-xs text-gray-400 space-y-1">
          {messages.map((m, i) => (
            <li key={i}>
              [{m.type}] from {m.from}
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}

export default App;
