"use client";

import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { createSupabaseBrowserClient } from "../lib/supabase/client";
import { getServerBaseUrl } from "../lib/serverUrl";

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    let active = true;
    let connection: Socket | null = null;
    let authSubscription: { unsubscribe: () => void } | null = null;
    async function connect() {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase.auth.getSession();
      if (!active || error || !data.session) return;
      connection = io(getServerBaseUrl(), {
        auth: { token: data.session.access_token },
        transports: ["websocket"],
        autoConnect: false
      });
      setSocket(connection);
      authSubscription = supabase.auth.onAuthStateChange((_event, session) => {
        if (!connection || !active) return;
        if (!session?.access_token) {
          connection.disconnect();
          return;
        }
        connection.auth = { token: session.access_token };
        if (!connection.connected) connection.connect();
      }).data.subscription;
      connection.connect();
    }
    void connect();
    return () => {
      active = false;
      authSubscription?.unsubscribe();
      connection?.disconnect();
    };
  }, []);

  return socket;
}
