import { useEffect, useRef, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import { getStoredToken } from '../lib/api';
import type { RoomSlotDto } from '../types';

export type HubStatus = 'offline' | 'connecting' | 'connected' | 'reconnecting';

interface UseBookingHubOptions {
  roomId?: string;
  enabled: boolean;
  onBookingCreated?: (slot: RoomSlotDto) => void;
  onBookingUpdated?: (slot: RoomSlotDto) => void;
  onBookingCancelled?: (payload: { bookingId: string; roomId: string }) => void;
}

export function useBookingHub({
  roomId,
  enabled,
  onBookingCreated,
  onBookingUpdated,
  onBookingCancelled,
}: UseBookingHubOptions): HubStatus {
  const [status, setStatus] = useState<HubStatus>('offline');
  const connectionRef = useRef<signalR.HubConnection | null>(null);
  const subscribedRoomRef = useRef<string | null>(null);

  const callbacksRef = useRef({ onBookingCreated, onBookingUpdated, onBookingCancelled });
  callbacksRef.current = { onBookingCreated, onBookingUpdated, onBookingCancelled };

  useEffect(() => {
    if (!enabled) {
      setStatus('offline');
      return;
    }

    let cancelled = false;
    const connection = new signalR.HubConnectionBuilder()
      .withUrl('/hubs/bookings', {
        accessTokenFactory: () => getStoredToken() ?? '',
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    connection.on('BookingCreated', (slot: RoomSlotDto) => {
      callbacksRef.current.onBookingCreated?.(slot);
    });
    connection.on('BookingUpdated', (slot: RoomSlotDto) => {
      callbacksRef.current.onBookingUpdated?.(slot);
    });
    connection.on('BookingCancelled', (payload: { bookingId: string; roomId: string }) => {
      callbacksRef.current.onBookingCancelled?.(payload);
    });

    connection.onreconnecting(() => {
      if (!cancelled) setStatus('reconnecting');
    });
    connection.onreconnected(async () => {
      if (cancelled) return;
      setStatus('connected');
      if (subscribedRoomRef.current) {
        try {
          await connection.invoke('SubscribeToRoom', subscribedRoomRef.current);
        } catch {
          // ignored
        }
      }
    });
    connection.onclose(() => {
      if (!cancelled) setStatus('offline');
    });

    connectionRef.current = connection;
    setStatus('connecting');

    connection
      .start()
      .then(async () => {
        if (cancelled) return;
        setStatus('connected');
        if (subscribedRoomRef.current) {
          await connection.invoke('SubscribeToRoom', subscribedRoomRef.current);
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('offline');
      });

    return () => {
      cancelled = true;
      connectionRef.current = null;
      subscribedRoomRef.current = null;
      void connection.stop();
    };
  }, [enabled]);

  useEffect(() => {
    const connection = connectionRef.current;
    const previous = subscribedRoomRef.current;
    subscribedRoomRef.current = roomId ?? null;

    if (!connection || connection.state !== signalR.HubConnectionState.Connected) {
      return;
    }

    const sync = async () => {
      try {
        if (previous && previous !== roomId) {
          await connection.invoke('UnsubscribeFromRoom', previous);
        }
        if (roomId && roomId !== previous) {
          await connection.invoke('SubscribeToRoom', roomId);
        }
      } catch {
        // ignored
      }
    };

    void sync();
  }, [roomId]);

  return status;
}
