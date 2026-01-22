import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// 中英文翻译资源
const resources = {
  zh: {
    translation: {
      // App.jsx 相关
      "Global Chat": "全局聊天",
      "Everyone": "所有人",
      "Online": "在线",
      "Connecting": "连接中",
      "LAN": "局域网",
      "WAN": "公网",
      "Offline": "离线",
      "Set Nickname": "设置昵称",
      "Share Room": "分享房间",
      "Clear Chat History": "清除聊天历史",
      "Switch": "切换",
      "Room has existed for {{minutes}} minutes.": "房间已存在 {{minutes}} 分钟。",
      "Room has existed for {{minutes}} minutes. Will be automatically deleted if empty for more than 5 minutes.": "房间已存在 {{minutes}} 分钟。若超过5分钟无人使用将被自动销毁。",
      "Room has existed for {{minutes}} minutes and will be automatically deleted soon if empty.": "房间已存在 {{minutes}} 分钟，若无人使用将很快被自动销毁。",
      "Room has existed for {{minutes}} minutes, will be automatically destroyed if no members in room.": "房间已存在 {{minutes}} 分钟，若房间内无成员将自动清理并销毁。",
      "Rooms are automatically deleted if empty for more than 5 minutes": "房间创建超过5分钟且无人使用将被自动销毁",
      "Unread Messages": "未读消息",
      "Set Your Nickname": "设置昵称",
      "设置昵称": "设置昵称",
      "Enter your nickname...": "请输入昵称...",
      "Cancel": "取消",
      "Save": "保存",
      "Generate Random Nickname": "生成随机昵称",
      
      // RoomSelector.jsx 相关
      "PeerLink": "PeerLink",
      "Enter room ID or select an existing room": "输入房间ID或选择已有房间",
      "Enter room ID...": "输入房间ID...",
      "Create Private Room": "创建私密房间",
      "Join/Create Room": "加入/创建房间",
      "Or Select Room": "或选择房间",
      "Search rooms by name...": "按名称搜索房间...",
      "No rooms found matching your search.": "未找到匹配搜索的房间。",
      "No rooms available.": "暂无可用房间。",
      "Room ID: ": "房间ID: ",
      "Set Room Password": "设置房间密码",
      "Please enter a 4-digit PIN to create a private room": "请输入4位数字PIN码创建私密房间",
      "Enter Room Password": "输入房间密码",
      "Please enter a 4-digit PIN to join the private room": "请输入4位数字PIN码加入私密房间",
      "Check the room...": "检查房间...",
      "Invalid PIN format": "密码格式不正确",
      "An error occurred while checking the room. Please try again later": "检查房间时发生错误，请稍后再试",
      "An error occurred while checking the room": "检查房间时发生错误",
      "Based on WebRTC decentralized instant messaging platform, integrating end-to-end encrypted chat, audio and video calls, screen sharing and high-speed file direct transmission. All communications are point-to-point encrypted transmission between users, no cloud data retention, rooms are automatically destroyed after sessions end, ensuring user privacy and security from the architectural level.": "基于 WebRTC 的去中心化即时通讯平台，集成端到端加密聊天、音视频通话、屏幕共享与文件直传。所有通信均在用户之间点对点加密传输，没有云端数据留存，会话结束后自动销毁房间，从架构层面保障用户隐私与安全。",
      
      // MessageInput.jsx 相关
      "Input message ...": "输入消息...",
      "Send File": "发送文件",
      "Insert Emoji": "插入表情",
      "Remove": "移除",
      
      // ChatMessage.jsx 相关
      "Copy": "复制",
      "File saved to your chosen location": "文件已保存到您选择的位置",
      "File expired (history)": "文件已过期（历史记录）",
      "File saved to your local directory": "文件已保存到您的本地目录",
      "Integrity check passed": "已通过完整性校验",
      "Integrity check failed": "完整性校验失败",
      "Valid for this session, please download in time": "本次会话有效，请及时下载",
      "Read": "已读",
      "Unread": "未读",
      "All Read": "全部已读",
      "Unread {{count}} people": "未读 {{count}} 人",
      "Message Info": "消息详情",
      "None": "无",
      "You rejected the file request": "你已拒绝文件请求",
      "Large File Receive Request": "大文件接收请求",
      "Sender": "发送者",
      "File Name": "文件名",
      "File Size": "文件大小",
      "This file is large. To ensure stability and save memory, it will be transmitted using \"Streaming Direct Write to Disk\" mode.": "该文件较大，为了确保稳定性和节省内存，将采用“流式直写磁盘”模式传输。",
      "After agreeing, please select the local save location first.": "点击同意后，请先选择本地保存位置。",
      "Reject": "拒绝",
      "Select Location and Start Receiving": "选择位置并开始接收",
      
      // VideoCall.jsx 相关
      "Incoming Call...": "来电...",
      "Calling...": "正在呼叫",
      "In call with {{name}}": "与 {{name}} 通话中",
      "Exit Fullscreen": "退出全屏",
      "Fullscreen": "全屏",
      "Other party has turned off the camera": "对方已关闭摄像头",
      "Turn off microphone": "关闭麦克风",
      "Turn on microphone": "开启麦克风",
      "Turn off camera": "关闭摄像头",
      "Turn on camera": "开启摄像头",
      "Stop sharing": "停止共享",
      "Share screen": "共享屏幕",
      "End call": "结束通话",
      "Start video call": "发起视频通话",
      "Start voice call": "发起语音通话",
      
      // 文件传输状态
      "Initializing...": "正在初始化...",
      "Waiting for agreement...": "等待同意...",
      "Calculating...": "计算中...",
      "File sent successfully: {{file}} -> {{target}}": "文件发送成功: {{file}} -> {{target}}",
      "No connected peers to send file": "没有连接的用户可以发送文件",
      "Transmission cancelled": "已取消发送",
      "Large file request sent: {{file}}, waiting for receiver to agree...": "大文件发送请求中: {{file}}，等待接收方同意并设置保存位置...",
      "has agreed and set save location, starting stream push...": "已同意并设置保存位置，开始流式推送...",
      "Receiver": "接收端",
      "File cancelled: {{file}}": "文件已取消: {{file}}",
      "File sent: {{file}}": "文件已发送: {{file}}",
      "Failed to send file: {{file}} - {{error}}": "发送文件失败: {{file}} - {{error}}",
      "File \"{{file}}\" is too large (max 50GB)": "文件 \"{{file}}\" 过大（最大支持 50GB）",
      "Current file size: {{size}}": "当前文件大小：{{size}}",
      "Streaming to disk enabled: {{file}}": "已开启流式落盘: {{file}}",
      "Failed to enable streaming to disk: {{error}}": "开启流式落盘失败: {{error}}",
      "Large file transfer request cancelled: {{file}}": "大文件发送请求已取消: {{file}}",
      "Large file transfer request all cancelled: {{file}}": "大文件发送请求已全取消: {{file}}",
      "File received: {{file}}": "✅ 文件已收到: {{file}}",
      "Large file detected ({{size}}). Memory limits may apply.": "⚠️ 检测到大文件 ({{size}})。可能会受到内存限制。",
      "Failed to create download link for {{file}}: Out of memory": "❌ 无法为 {{file}} 创建下载链接：内存不足",
      "Reception cancelled: {{file}}": "已手动取消接收: {{file}}",
      "Agreed to receive large file and set save location: {{file}}": "已同意大文件接收并设置保存位置: {{file}}",
      "Loaded {{count}} messages from history": "已从历史记录加载 {{count}} 条消息",
      "Automatic nickname generated: \"{{nickname}}\"": "自动生成昵称: \"{{nickname}}\"",
      "Broadcasted nickname after join: \"{{nickname}}\"": "加入后广播昵称: \"{{nickname}}\"",
      "Joined room: {{room}}": "已加入房间: {{room}}",
      "Failed to join room: {{room}}": "加入房间失败: {{room}}",
      "WebSocket connection timeout": "WebSocket 连接超时",
      "Connected to Signaling Server": "已连接到信令服务器",
      "Broadcasted nickname on connect: \"{{nickname}}\"": "连接时广播昵称: \"{{nickname}}\"",
      "Private": "（私有）",
      "Public": "（公开）",

      // 通用
      "Yes": "是",
      "No": "否",
      "OK": "确定",
      "Confirm": "确认",
      "Alert": "警告",
      "Loading": "加载中",
      "Error": "错误",
      "Success": "成功",
      "Warning": "警告",
      "Info": "信息",
      
      // 语言切换
      "Language": "语言",
      "English": "英语",
      "Chinese": "中文",
      
      // 通话相关
      "Voice Call": "语音通话",
      "Video Call": "视频通话",
      
      // 文件传输相关
      "Release file to add to send list": "释放文件以添加到发送列表",
      
      // 通用
      "Confirm Clear History": "确定要清除 {{chatName}} 记录吗？此操作不可恢复。",
      "History Cleared": "{{chatName}} 记录已清除",
      "Private Chat with": "与",
      "Private Chat": "的聊天",
      "Trying to connect to": "正在与",
      "to establish connection, please wait...": "建立连接，请稍候...",
      "Cannot send message: ": "无法发送消息：",
      "is not connected.": "未连接。",
      "There is no room to share": "当前没有房间可以分享",
      "Private room requires password to generate share link": "私有房间需要密码才能生成分享链接",
      
      // 错误信息
      "Something went wrong.": "出了些问题。",
      "Password validation failed": "密码验证失败",
      "Private room requires password": "私有房间需要密码",
      
      // 网络状态
      "🏠LAN": "🏠局域网",
      "🌐WAN": "🌐公网",
      
      // 文件传输
      "Resumed sending to": "恢复发送给",
      "Paused sending to": "暂停发送给",
      "Cancelled sending to": "已取消发送给",
      "All receivers cancelled": "所有接收端都已取消",
      
      // 连接状态
      "Password validation failed or no password provided": "密码验证失败或未提供密码",
      "Connection closed": "连接已关闭",
      "Connection lost. Reconnecting in 3 seconds...": "连接丢失。3秒后重连...",
      "Disconnected from server": "与服务器断开连接",
      "Successfully entered room via share link": "通过分享链接成功进入房间",
      
      // 网络连接类型
      "Connection type: ": "连接类型: ",
      "Sender has cancelled transmission": "发送方已取消传输",
      "Sending end has paused transmission": "发送端已暂停发送",
      "Sending end has resumed transmission": "发送端已恢复发送",
      "Receiver ": "接收端 ",
      "has paused reception": "已暂停接收",
      "has resumed reception": "已恢复接收",
      "has cancelled reception": "已取消接收",
      "All receivers cancelled, stopping transmission": "所有接收端都已取消，停止发送",
      "Trying to connect to ": "正在与 ",
      " to establish connection, please wait...": " 建立连接，请稍候...",
      " is not connected.": " 未连接。",
      "Connecting with ": "正在与 ",
      " users, please wait...": " 个用户建立连接，请稍候...",
      "No active connections. Please wait for other users to join.": "没有活跃连接。请等待其他用户加入。",
      "Private room but missing password, cannot generate share link": "私有房间但缺少密码，无法生成分享链接",
      "Room does not exist, share link has expired": "房间不存在，分享链接已失效",
      "Share link copied to clipboard!": "分享链接已复制到剪贴板！",
      "Share link has expired or room does not exist": "分享链接已过期或房间不存在",
      "Invalid share link": "无效的分享链接",
      "Unable to verify if room exists, please try again later": "无法验证房间是否存在，请稍后重试",
      "Joining room from share link": "从分享链接加入房间",
      "Failed to join room from share link, returning to room selection interface": "从分享链接加入房间失败，返回房间选择界面",
      "Private room connection failed, showing password input interface": "私有房间连接失败，显示密码输入界面",
      "Error: ": "错误: ",
      "Password verification failed: ": "密码验证失败: "
    }
  },
  en: {
    translation: {
      // App.jsx 相关
      "Global Chat": "Global Chat",
      "Everyone": "Everyone",
      "Online": "Online",
      "Connecting": "Connecting",
      "LAN": "LAN",
      "WAN": "WAN",
      "Offline": "Offline",
      "Set Nickname": "Set Nickname",
      "Share Room": "Share Room",
      "Clear Chat History": "Clear Chat History",
      "Switch": "Switch",
      "Room has existed for {{minutes}} minutes.": "Room has existed for {{minutes}} minutes.",
      "Room has existed for {{minutes}} minutes. Will be automatically deleted if empty for more than 5 minutes.": "Room has existed for {{minutes}} minutes. Will be automatically deleted if empty for more than 5 minutes.",
      "Room has existed for {{minutes}} minutes and will be automatically deleted soon if empty.": "Room has existed for {{minutes}} minutes and will be automatically deleted soon if empty.",
      "Room has existed for {{minutes}} minutes, will be automatically destroyed if no members in room.": "Room has existed for {{minutes}} minutes, will be automatically cleaned up and destroyed if no members in room.",
      "Rooms are automatically deleted if empty for more than 5 minutes": "Rooms created over 5 minutes ago and unused will be automatically destroyed",
      "Unread Messages": "Unread Messages",
      "Set Your Nickname": "Set Your Nickname",
      "设置昵称": "Set Nickname",
      "Enter your nickname...": "Enter your nickname...",
      "Cancel": "Cancel",
      "Save": "Save",
      "Generate Random Nickname": "Generate Random Nickname",
      
      // RoomSelector.jsx 相关
      "PeerLink": "PeerLink",
      "Enter room ID or select an existing room": "Enter room ID or select an existing room",
      "Enter room ID...": "Enter room ID...",
      "Create Private Room": "Create Private Room",
      "Join/Create Room": "Join/Create Room",
      "Or Select Room": "Or Select Room",
      "Search rooms by name...": "Search rooms by name...",
      "No rooms found matching your search.": "No rooms found matching your search.",
      "No rooms available.": "No rooms available.",
      "Room ID: ": "Room ID: ",
      "Set Room Password": "Set Room Password",
      "Please enter a 4-digit PIN to create a private room": "Please enter a 4-digit PIN to create a private room",
      "Enter Room Password": "Enter Room Password",
      "Please enter a 4-digit PIN to join the private room": "Please enter a 4-digit PIN to join the private room",
      "Check the room...": "Check the room...",
      "Invalid PIN format": "Invalid PIN format",
      "An error occurred while checking the room. Please try again later": "An error occurred while checking the room. Please try again later",
      "An error occurred while checking the room": "An error occurred while checking the room",
      "Based on WebRTC decentralized instant messaging platform, integrating end-to-end encrypted chat, audio and video calls, screen sharing and high-speed file direct transmission. All communications are point-to-point encrypted transmission between users, no cloud data retention, rooms are automatically destroyed after sessions end, ensuring user privacy and security from the architectural level.": "Based on WebRTC decentralized instant messaging platform, integrating end-to-end encrypted chat, audio and video calls, screen sharing and high-speed file direct transmission. All communications are point-to-point encrypted transmission between users, no cloud data retention, rooms are automatically destroyed after sessions end, ensuring user privacy and security from the architectural level.",
      
      // MessageInput.jsx 相关
      "Input message ...": "Input message ...",
      "Send File": "Send File",
      "Remove": "Remove",
      
      // ChatMessage.jsx 相关
      "Copy": "Copy",
      "File saved to your chosen location": "File saved to your chosen location",
      "File expired (history)": "File expired (history)",
      "File saved to your local directory": "File saved to your local directory",
      "Integrity check passed": "Integrity check passed",
      "Integrity check failed": "Integrity check failed",
      "Valid for this session, please download in time": "Valid for this session, please download in time",
      "Read": "Read",
      "Unread": "Unread",
      "All Read": "All Read",
      "Unread {{count}} people": "Unread {{count}} people",
      "Message Info": "Message Info",
      "None": "None",
      "You rejected the file request": "You rejected the file request",
      "Large File Receive Request": "Large File Receive Request",
      "Sender": "Sender",
      "File Name": "File Name",
      "File Size": "File Size",
      "This file is large. To ensure stability and save memory, it will be transmitted using \"Streaming Direct Write to Disk\" mode.": "This file is large. To ensure stability and save memory, it will be transmitted using \"Streaming Direct Write to Disk\" mode.",
      "After agreeing, please select the local save location first.": "After agreeing, please select the local save location first.",
      "Reject": "Reject",
      "Select Location and Start Receiving": "Select Location and Start Receiving",

      // VideoCall.jsx
      "Incoming Call...": "Incoming Call...",
      "Calling...": "Calling...",
      "In call with {{name}}": "In call with {{name}}",
      "Exit Fullscreen": "Exit Fullscreen",
      "Fullscreen": "Fullscreen",
      "Other party has turned off the camera": "Other party has turned off the camera",
      "Turn off microphone": "Turn off microphone",
      "Turn on microphone": "Turn on microphone",
      "Turn off camera": "Turn off camera",
      "Turn on camera": "Turn on camera",
      "Stop sharing": "Stop sharing",
      "Share screen": "Share screen",
      "End call": "End call",
      "Start video call": "Start video call",
      "Start voice call": "Start voice call",

      // File transfer status
      "Initializing...": "Initializing...",
      "Waiting for agreement...": "Waiting for agreement...",
      "Calculating...": "Calculating...",
      "File sent successfully: {{file}} -> {{target}}": "File sent successfully: {{file}} -> {{target}}",
      "No connected peers to send file": "No connected peers to send file",
      "Transmission cancelled": "Transmission cancelled",
      "Large file request sent: {{file}}, waiting for receiver to agree...": "Large file request sent: {{file}}, waiting for receiver to agree...",
      "has agreed and set save location, starting stream push...": "has agreed and set save location, starting stream push...",
      "Receiver": "Receiver",
      "File cancelled: {{file}}": "File cancelled: {{file}}",
      "File sent: {{file}}": "File sent: {{file}}",
      "Failed to send file: {{file}} - {{error}}": "Failed to send file: {{file}} - {{error}}",
      "File \"{{file}}\" is too large (max 50GB)": "File \"{{file}}\" is too large (max 50GB)",
      "Current file size: {{size}}": "Current file size: {{size}}",
      "Streaming to disk enabled: {{file}}": "Streaming to disk enabled: {{file}}",
      "Failed to enable streaming to disk: {{error}}": "Failed to enable streaming to disk: {{error}}",
      "Large file transfer request cancelled: {{file}}": "Large file transfer request cancelled: {{file}}",
      "Large file transfer request all cancelled: {{file}}": "Large file transfer request all cancelled: {{file}}",
      "File received: {{file}}": "✅ File received: {{file}}",
      "Large file detected ({{size}}). Memory limits may apply.": "⚠️ Large file detected ({{size}}). Memory limits may apply.",
      "Failed to create download link for {{file}}: Out of memory": "❌ Failed to create download link for {{file}}: Out of memory",
      "Reception cancelled: {{file}}": "Reception cancelled: {{file}}",
      "Agreed to receive large file and set save location: {{file}}": "Agreed to receive large file and set save location: {{file}}",
      "Loaded {{count}} messages from history": "Loaded {{count}} messages from history",
      "Automatic nickname generated: \"{{nickname}}\"": "Automatic nickname generated: \"{{nickname}}\"",
      "Broadcasted nickname after join: \"{{nickname}}\"": "Broadcasted nickname after join: \"{{nickname}}\"",
      "Joined room: {{room}}": "Joined room: {{room}}",
      "Failed to join room: {{room}}": "Failed to join room: {{room}}",
      "WebSocket connection timeout": "WebSocket connection timeout",
      "Connected to Signaling Server": "Connected to Signaling Server",
      "Broadcasted nickname on connect: \"{{nickname}}\"": "Broadcasted nickname on connect: \"{{nickname}}\"",
      "Private": "(Private)",
      "Public": "(Public)",
      
      // 通用
      "Yes": "Yes",
      "No": "No",
      "OK": "OK",
      "Confirm": "Confirm",
      "Alert": "Alert",
      "Loading": "Loading",
      "Error": "Error",
      "Success": "Success",
      "Warning": "Warning",
      "Info": "Info",
      
      // 语言切换
      "Language": "Language",
      "English": "English",
      "Chinese": "Chinese",
      
      // 通话相关
      "Voice Call": "Voice Call",
      "Video Call": "Video Call",
      
      // 文件传输相关
      "Release file to add to send list": "Release file to add to send list",
      
      // 通用
      "Confirm Clear History": "Are you sure you want to clear {{chatName}} history? This action cannot be undone.",
      "History Cleared": "{{chatName}} history cleared",
      "Private Chat with": "with",
      "Private Chat": "'s chat",
      
      // 错误信息
      "Something went wrong.": "Something went wrong.",
      "Password verification failed, please check your password": "Password verification failed, please check your password",
      "Private room requires password": "Private room requires password",
      
      // 网络状态
      "🏠LAN": "🏠LAN",
      "🌐WAN": "🌐WAN",
      
      // 文件传输
      "Resumed sending to": "Resumed sending to",
      "Paused sending to": "Paused sending to",
      "Cancelled sending to": "Cancelled sending to",
      "All receivers cancelled": "All receivers cancelled",
      
      // 连接状态
      "Password validation failed or no password provided": "Password validation failed or no password provided",
      "Connection closed": "Connection closed",
      "Connection lost. Reconnecting in 3 seconds...": "Connection lost. Reconnecting in 3 seconds...",
      "Disconnected from server": "Disconnected from server",
      "Successfully entered room via share link": "Successfully entered room via share link",
      
      // 网络连接类型
      "Connection type: ": "Connection type: ",
      "Sender has cancelled transmission": "Sender has cancelled transmission",
      "Sending end has paused transmission": "Sending end has paused transmission",
      "Sending end has resumed transmission": "Sending end has resumed transmission",
      "Receiver ": "Receiver ",
      "has paused reception": "has paused reception",
      "has resumed reception": "has resumed reception",
      "has cancelled reception": "has cancelled reception",
      "All receivers cancelled, stopping transmission": "All receivers cancelled, stopping transmission",
      "Trying to connect to ": "Trying to connect to ",
      " to establish connection, please wait...": " to establish connection, please wait...",
      "Cannot send message: ": "Cannot send message: ",
      " is not connected.": " is not connected.",
      "Connecting with ": "Connecting with ",
      " users, please wait...": " users, please wait...",
      "No active connections. Please wait for other users to join.": "No active connections. Please wait for other users to join.",
      "There is no room to share": "There is no room to share",
      "Private room but missing password, cannot generate share link": "Private room but missing password, cannot generate share link",
      "Private room requires password to generate share link": "Private room requires password to generate share link",
      "Room does not exist, share link has expired": "Room does not exist, share link has expired",
      "Joining room from share link": "Joining room from share link",
      "Failed to join room from share link, returning to room selection interface": "Failed to join room from share link, returning to room selection interface",
      "Private room connection failed, showing password input interface": "Private room connection failed, showing password input interface",
      "Share link has expired or room does not exist": "Share link has expired or room does not exist",
      "Invalid share link": "Invalid share link",
      "Unable to verify if room exists, please try again later": "Unable to verify if room exists, please try again later",
      "Error: ": "Error: ",
      "Password verification failed: ": "Password verification failed: ",
      "Share link copied to clipboard!": "Share link copied to clipboard!"
    }
  }
};

i18n
  .use(LanguageDetector) // 检测浏览器语言
  .use(initReactI18next) // 将i18n实例传递给react-i18next
  .init({
    resources,
    fallbackLng: 'zh', // 默认语言为中文
    debug: false,
    
    interpolation: {
      escapeValue: false, // react已经安全地转义
    },
    
    detection: {
      order: ['localStorage', 'navigator'], // 优先使用本地存储的语言设置
      caches: ['localStorage'],
      lookupLocalStorage: 'i18nextLng',
      convertDetectedLanguage: (lng) => {
        // 将完整语言代码转换为基础语言代码，例如将 'zh-CN' 转换为 'zh'
        return lng.split('-')[0];
      }
    },
  });

// 初始化完成后设置默认语言
i18n.on('initialized', () => {
  // 检查当前语言是否为中文变种，如果是则确保状态同步
  if (!localStorage.getItem('i18nextLng')) {
    i18n.changeLanguage('zh');
  } else if (i18n.language.startsWith('zh')) {
    // 如果当前是中文变种（如zh-CN），但显示不正确，确保为标准zh
    if (i18n.language !== 'zh') {
      i18n.changeLanguage('zh');
    }
  }
});

export default i18n;
