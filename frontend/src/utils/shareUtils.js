/**
 * 将WebSocket连接信息编码为Base64字符串
 * @param {string} roomId - 房间ID
 * @param {string} userId - 用户ID
 * @param {boolean} isPrivate - 是否为私有房间
 * @param {string} password - 房间密码（可选）
 * @returns {string} Base64编码的WebSocket连接信息字符串
 */
export const encodeWsConnectionInfo = (roomId, userId, isPrivate, password = null) => {
  const wsUrlParams = {
    room: roomId,
    id: userId,
    private: isPrivate ? 'true' : 'false',
    password: password || null
  };
  
  // 序列化为查询字符串格式
  const queryString = Object.entries(wsUrlParams)
    .filter(([key, value]) => value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  
  // Base64编码
  const encoded = btoa(unescape(encodeURIComponent(queryString)));
  return encoded;
};

/**
 * 从Base64字符串解码WebSocket连接信息
 * @param {string} encodedString - Base64编码的WebSocket连接信息字符串
 * @returns {object} 解码后的WebSocket连接信息对象
 */
export const decodeWsConnectionInfo = (encodedString) => {
  try {
    // Base64解码
    const decoded = decodeURIComponent(escape(atob(encodedString)));
    
    // 解析查询字符串
    const params = new URLSearchParams(decoded);
    
    const connectionInfo = {
      room: params.get('room'),
      id: params.get('id'),
      private: params.get('private') === 'true',
      password: params.get('password') || null
    };
    
    return connectionInfo;
  } catch (error) {
    console.error('解码WebSocket连接信息失败:', error);
    return null;
  }
};

/**
 * 生成分享链接（查询参数格式）
 * @param {string} roomId - 房间ID
 * @param {string} userId - 用户ID
 * @param {boolean} isPrivate - 是否为私有房间
 * @param {string} password - 房间密码（可选）
 * @returns {string} 完整的分享链接
 */
export const generateShareLink = (roomId, userId, isPrivate, password = null) => {
  const encoded = encodeWsConnectionInfo(roomId, userId, isPrivate, password);
  // 使用新的分享链接格式
  return `${window.location.origin}/share?roomkey=${encoded}`;
};

/**
 * 生成分享链接（hash格式，兼容旧版本）
 * @param {string} roomId - 房间ID
 * @param {string} userId - 用户ID
 * @param {boolean} isPrivate - 是否为私有房间
 * @param {string} password - 房间密码（可选）
 * @returns {string} 完整的分享链接
 */
export const generateHashShareLink = (roomId, userId, isPrivate, password = null) => {
  const encoded = encodeWsConnectionInfo(roomId, userId, isPrivate, password);
  // 使用hash格式，兼容旧版本
  return `${window.location.origin}#roomkey=${encoded}`;
};

/**
 * 从URL中提取WebSocket连接信息
 * @param {string} url - 完整的URL
 * @returns {object|null} 解码后的WebSocket连接信息对象，如果不存在则返回null
 */
export const extractWsConnectionInfoFromUrl = (url) => {
  const urlObj = new URL(url);
  
  // 优先从查询参数解析（新的分享链接格式）
  const roomKey = urlObj.searchParams.get('roomkey');
  if (roomKey) {
    return decodeWsConnectionInfo(roomKey);
  }
  
  // 检查hash中是否有roomkey参数（兼容旧格式）
  if (urlObj.hash) {
    // 尝试解析 hash 中的参数格式 #roomkey=encoded_string
    const hashValue = urlObj.hash.substring(1); // 移除#号
    if (hashValue.startsWith('roomkey=')) {
      const hashParams = new URLSearchParams(hashValue);
      const roomKey = hashParams.get('roomkey');
      if (roomKey) {
        return decodeWsConnectionInfo(roomKey);
      }
    }
    
    // 或者尝试解析 hash 中的完整参数格式 #...&roomkey=encoded_string
    const hashParams = new URLSearchParams(hashValue);
    const roomKey = hashParams.get('roomkey');
    if (roomKey) {
      return decodeWsConnectionInfo(roomKey);
    }
    
    // 或者直接尝试解析整个hash值（如果它本身就是编码的字符串）
    if (!hashValue.includes('=')) {
      // 如果hash不包含参数格式，可能直接是编码的字符串
      return decodeWsConnectionInfo(hashValue);
    }
  }
  
  return null;
};

/**
 * 统一处理分享链接
 * @param {string} url - 分享链接
 * @param {function} setRoomInput - 设置房间输入状态的函数
 * @param {function} setIsPrivate - 设置私有房间状态的函数
 * @param {function} setShowRoomInput - 设置显示房间输入界面的函数
 * @param {function} fetchRooms - 获取房间列表的函数
 * @param {function} joinRoom - 加入房间的函数
 * @param {function} log - 日志函数
 * @param {function} setIsJoiningFromShare - 设置是否从分享链接加入的标志
 * @param {string} currentUserId - 当前用户ID
 * @returns {boolean} 是否成功处理了分享链接
 */
export const handleShareLink = async (url, setRoomInput, setIsPrivate, setShowRoomInput, fetchRooms, joinRoom, log, setIsJoiningFromShare, currentUserId) => {
  try {
    const connectionInfo = extractWsConnectionInfoFromUrl(url);
    
    if (!connectionInfo || !connectionInfo.room) {
      console.error('❌ 无效的分享链接');
      return 'INVALID_LINK';
    }
    
    // 首先检查房间是否存在
    try {
      const response = await fetch(`/api/check-room?room=${encodeURIComponent(connectionInfo.room)}`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      // 如果房间不存在，显示错误信息并返回特定状态
      if (!data.exists) {
        return 'ROOM_NOT_EXISTS';
      }
      
    } catch (checkError) {
      console.error('检查房间时出错:', checkError);
      return 'CHECK_ERROR';
    }
    
    // 房间存在，继续加入房间
    setIsJoiningFromShare(true);
    // 在加入房间之前设置私有房间状态，确保joinRoom函数能够正确使用
    setIsPrivate(connectionInfo.private);
    // 等待状态更新完成后再调用joinRoom
    await new Promise(resolve => setTimeout(resolve, 0));
    await joinRoom(connectionInfo.room, connectionInfo.password);
    
    log(`从分享链接加入房间: ${connectionInfo.room}`);
    
    return true;
  } catch (error) {
    console.error('处理分享链接失败:', error);
    return false;
  }
};