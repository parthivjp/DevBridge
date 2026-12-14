"use client";

import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { createSupabaseBrowserClient } from "../lib/supabase/client";

export function useSocket() {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    let active = true;
    let connection: Socket | null = null;
    async function connect() {
      const supabase = createSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      if (!active || !data.session) return;
      connection = io(process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4000", {
        auth: { token: data.session.access_token },
        transports: ["websocket"]
      });
      setSocket(connection);
    }
    void connect();
    return () => {
      active = false;
      connection?.disconnect();
    };
  }, []);

  return socket;
}
