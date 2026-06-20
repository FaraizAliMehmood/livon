import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from './config';
import { getAuthToken } from './trpc';

let socket: Socket | null = null;

export async function connectSocket(): Promise<Socket> {
  const token = await getAuthToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  if (socket) {
    socket.auth = { token };
    if (!socket.connected) {
      socket.connect();
    }
    return socket;
  }

  socket = io(API_BASE_URL, {
    auth: { token },
    transports: ['websocket'],
    autoConnect: true,
  });

  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
