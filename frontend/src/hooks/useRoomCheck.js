import { useState } from 'react';

/**
 * 房间检查 Hook
 * 提供检查房间是否存在的功能
 */
export const useRoomCheck = () => {
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(null);

  /**
   * 检查房间是否存在及是否为私有房间
   * @param {string} roomId - 房间ID
   * @returns {Promise<{exists: boolean, isPrivate: boolean, error?: string}>}
   */
  const checkRoom = async (roomId) => {
    if (!roomId || typeof roomId !== 'string') {
      return { exists: false, isPrivate: false, error: 'Invalid room ID' };
    }

    setChecking(true);
    setCheckError(null);

    try {
      const response = await fetch(`/api/check-room?room=${encodeURIComponent(roomId)}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      return {
        exists: data.exists,
        isPrivate: data.isPrivate,
        error: null
      };
    } catch (error) {
      console.error('Failed to check room:', error);
      setCheckError(error.message);
      return {
        exists: false,
        isPrivate: false,
        error: error.message
      };
    } finally {
      setChecking(false);
    }
  };

  return {
    checkRoom,
    checking,
    checkError
  };
};