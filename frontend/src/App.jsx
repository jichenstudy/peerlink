import React, { useState, useEffect, useRef, Component, useCallback } from 'react';
import { formatSize, formatTime, formatSpeed } from './utils/formatters';
import { isModernFileAPISupported, calculateQuickHash } from './utils/fileUtils';
import { ICE_SERVERS } from './constants/config';
import { useRoom } from './hooks/useRoom';
import { useFileTransfer } from './hooks/useFileTransfer';
import { useChatHistory } from './hooks/useChatHistory';
import { RoomSelector } from './components/RoomSelector';
import FileProgress from './components/FileProgress';
import MessageInput from './components/MessageInput';
import ChatMessage from './components/ChatMessage';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import { Badge } from './components/ui/badge';
import { Avatar, AvatarFallback } from './components/ui/avatar';
import { 
    Menu, 
    Globe, 
    Edit2, 
    X, 
    Trash2, 
    Upload, 
    Download, 
    Video, 
    Phone, 
    Share, 
    RefreshCw 
} from 'lucide-react';
import { useVideoCall, CALL_STATUS, CALL_MESSAGE_TYPES } from './hooks/useVideoCall';
import { IncomingCallModal, CallingModal, VideoCallWindow, CallButton } from './components/VideoCall';
import { cn } from './utils/cnUtils';
import { generateShareLink, generateHashShareLink } from './utils/shareUtils';
import { generateRandomNickname, generateUniqueRandomNickname } from './utils/nicknameUtils';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './components/LanguageSwitcher';

import RoomTimer from './components/RoomTimer';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-5 text-red-600">
          <h2 className="text-xl font-bold mb-2">Something went wrong.</h2>
          <pre className="text-sm">{this.state.error && this.state.error.toString()}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

function ChatApp() {
    const { i18n, t } = useTranslation();

    // Refs for mutable objects
    const getStoredId = () => {
        let id = sessionStorage.getItem("userId");
        if (!id) {
            id = Math.random().toString(36).substr(2, 9);
            sessionStorage.setItem("userId", id);
        }
        return id;
    };
    const myIdRef = useRef(getStoredId());
    const wsRef = useRef(null);

    const [logs, setLogs] = useState([]);
    const [message, setMessage] = useState("");
    const [isComposing, setIsComposing] = useState(false); // 输入法输入状态
    const [chatHistory, setChatHistory] = useState([]);
    const [pendingFiles, setPendingFiles] = useState([]); // 待发送的文件列表
    const [onlineUsers, setOnlineUsers] = useState(new Set());
    const [previewImage, setPreviewImage] = useState(null);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [activeUser, setActiveUser] = useState(null); // null = Global Chat, string = Private Chat User ID
    const activeUserRef = useRef(null); // Ref version of activeUser for callbacks
    const [isEditingNickname, setIsEditingNickname] = useState(false);
    const [nickname, setNickname] = useState(() => localStorage.getItem('nickname') || '');
    const nicknameRef = useRef(nickname);
    const [userNicknames, setUserNicknames] = useState({}); // id -> nickname mapping
    const userNicknamesRef = useRef({}); // 存储最新昵称以便在不触发重新渲染的情况下访问

    // 同步 nickname 和 userNicknames 到 ref
    useEffect(() => {
        nicknameRef.current = nickname;
    }, [nickname]);

    useEffect(() => {
        userNicknamesRef.current = userNicknames;
    }, [userNicknames]);
    const [connectionStatus, setConnectionStatus] = useState({}); // id -> 'connecting' | 'connected' | 'disconnected'
    const [isPrivate, setIsPrivate] = useState(false); // 是否创建私有房间
    const [currentRoomPassword, setCurrentRoomPassword] = useState(null); // 当前房间的密码（如果有的话）
    const [unreadCounts, setUnreadCounts] = useState({}); // 未读消息计数 { userId: count }
    const [lastReadTime, setLastReadTime] = useState(() => {
        // 从 localStorage 加载已读时间
        try {
            const stored = localStorage.getItem(`lastReadTime_${myIdRef.current}`);
            return stored ? JSON.parse(stored) : {};
        } catch {
            return {};
        }
    }); // 记录每个聊天窗口的最后已读时间 { chatKey: timestamp }
    const [isJoiningFromShare, setIsJoiningFromShare] = useState(false); // 是否从分享链接加入房间
    const isJoiningFromShareRef = useRef(false); // 用于在闭包中获取最新值

    // 同步 isJoiningFromShare 到 ref
    useEffect(() => {
        isJoiningFromShareRef.current = isJoiningFromShare;
    }, [isJoiningFromShare]);

    const [shouldShowPasswordInput, setShouldShowPasswordInput] = useState(false); // 是否应该显示密码输入框
    const [roomCreatedAt, setRoomCreatedAt] = useState(null); // 房间的创建时间
    const isModernAPISupported = isModernFileAPISupported();

    const peersRef = useRef({}); // id -> {pc, dc}
    const eventQueueRef = useRef({}); // remoteId -> EventQueue
    const connectionTimeoutRef = useRef({}); // remoteId -> timeout handle

    // 保存昵称到 localStorage
    useEffect(() => {
        if (nickname) {
            localStorage.setItem('nickname', nickname);
        }
    }, [nickname]);

    // 房间管理 Hook
    const {
        currentRoom,
        showRoomInput,
        roomInput,
        rooms,
        myICECandidatesRef,
        setCurrentRoom,
        setShowRoomInput,
        setRoomInput,
        fetchRooms,
        lastRoomIsPrivate,
        setLastRoomIsPrivate,
        lastRoomPassword,
        setLastRoomPassword
    } = useRoom();

    // 聊天历史管理 Hook
    const { loadChatHistory, saveChatHistory, clearChatHistory } = useChatHistory(
        myIdRef.current,
        currentRoom
    );

    // 存储 Blob URLs 用于清理
    const blobUrlsRef = useRef(new Set());

    const chatBoxRef = useRef(null);
    const firstUnreadRef = useRef(null); // 第一条未读消息的 ref
    const scrollTimeoutRef = useRef(null); // 滚动防抖定时器

    const [isDragging, setIsDragging] = useState(false);
    const dragCounter = useRef(0);

    const handleDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter.current++;
        if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        dragCounter.current--;
        if (dragCounter.current === 0) {
            setIsDragging(false);
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        dragCounter.current = 0;

        const files = Array.from(e.dataTransfer.files);
        if (files.length > 0) {
            setPendingFiles(prev => [...prev, ...files]);
        }
    };

    // 同步 activeUser 到 ref
    useEffect(() => {
        activeUserRef.current = activeUser;
    }, [activeUser]);

    // 保存 lastReadTime 到 localStorage
    useEffect(() => {
        if (Object.keys(lastReadTime).length > 0) {
            localStorage.setItem(`lastReadTime_${myIdRef.current}`, JSON.stringify(lastReadTime));
        }
    }, [lastReadTime]);

    // 滚动监听：滚动到底部时标记为已读
    useEffect(() => {
        const chatBox = chatBoxRef.current;
        if (!chatBox) return;

        const handleScroll = () => {
            // 清除之前的定时器
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
            }

            // 防抖：滚动停止 300ms 后才处理
            scrollTimeoutRef.current = setTimeout(() => {
                const isAtBottom = chatBox.scrollHeight - chatBox.scrollTop - chatBox.clientHeight < 50;

                if (isAtBottom) {
                    // 滚动到底部，标记为已读
                    const chatKey = activeUser === null ? '__global__' : activeUser;
                    setLastReadTime(prev => ({
                        ...prev,
                        [chatKey]: Date.now()
                    }));
                }
            }, 300);
        };

        chatBox.addEventListener('scroll', handleScroll);
        return () => {
            chatBox.removeEventListener('scroll', handleScroll);
            if (scrollTimeoutRef.current) {
                clearTimeout(scrollTimeoutRef.current);
            }
        };
    }, [activeUser]);

    // 页面卸载时保存当前已读时间
    useEffect(() => {
        const handleBeforeUnload = () => {
            if (activeUser !== undefined) {
                const chatKey = activeUser === null ? '__global__' : activeUser;
                const updatedTime = {
                    ...lastReadTime,
                    [chatKey]: Date.now()
                };
                localStorage.setItem(`lastReadTime_${myIdRef.current}`, JSON.stringify(updatedTime));
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [activeUser, lastReadTime]);

    const handleAcceptLargeFile = async () => {
        if (!showLargeFileModal) return;
        
        // 核心修复：检查浏览器是否支持 FileSystem Access API
        const isSupported = isModernFileAPISupported();
        
        if (!isSupported) {
            const isTooLarge = showLargeFileModal.size > 800 * 1024 * 1024; // > 800MB 认为有风险
            const confirmMsg = isTooLarge 
                ? t('Your browser does not support direct disk writing. The file is very large ({{size}}), downloading to memory may crash your browser. Do you still want to try?', { size: formatSize(showLargeFileModal.size) })
                : t('Your browser does not support direct disk writing. We will try to download to memory instead.');
            
            if (!window.confirm(confirmMsg)) return;
            
            // 降级到内存模式
            startMemoryReceive(showLargeFileModal);
            return;
        }

        try {
            // 1. 用户选择保存位置 (FileSystem Access API)
            const handle = await window.showSaveFilePicker({
                suggestedName: showLargeFileModal.name,
            });
            const writer = await handle.createWritable();

            // 2. 初始化接收状态，标记为 writer 模式
            if (!incomingFilesRef.current[showLargeFileModal.from]) {
                incomingFilesRef.current[showLargeFileModal.from] = {};
            }
            
            incomingFilesRef.current[showLargeFileModal.from][showLargeFileModal.fileId] = {
                meta: {
                    fileId: showLargeFileModal.fileId,
                    name: showLargeFileModal.name,
                    size: showLargeFileModal.size,
                    fileType: showLargeFileModal.fileType,
                    quickHash: showLargeFileModal.quickHash,
                    mode: showLargeFileModal.mode
                },
                received: 0,
                chunks: null, // 大文件模式不保留 chunks，完全依赖流式写入
                startTime: Date.now(),
                lastUpdateTime: Date.now(),
                fileHandle: handle,
                writer: writer
            };

            // 3. 设置控制对象
            transferControlRef.current[`down-${showLargeFileModal.fileId}`] = {
                cancelled: false,
                paused: false,
                cancel: () => {
                    const ctrl = transferControlRef.current[`down-${showLargeFileModal.fileId}`];
                    if (ctrl) {
                        ctrl.cancelled = true;
                        // 核心修复：这里必须向发送方发送信号，不能只清理本地
                        const peer = peersRef.current[showLargeFileModal.from];
                        if (peer?.dc && peer.dc.readyState === 'open') {
                            peer.dc.send(JSON.stringify({
                                type: 'cancel-transfer-by-receiver',
                                fileId: showLargeFileModal.fileId,
                                receiverId: myIdRef.current
                            }));
                        }
                                        
                        // 清理本地状态
                        delete incomingFilesRef.current[showLargeFileModal.from][showLargeFileModal.fileId];
                        setFileProgress(prev => {
                            const next = { ...prev };
                            delete next[`down-${showLargeFileModal.fileId}`];
                            return next;
                        });
                        delete transferControlRef.current[`down-${showLargeFileModal.fileId}`];
                        log(t('Reception cancelled: {{file}}', { file: showLargeFileModal.name }));
                    }
                }
            };

            // 4. 发送 'file-ready' 信号给发送方
            const peer = peersRef.current[showLargeFileModal.from];
            if (peer?.dc && peer.dc.readyState === 'open') {
                peer.dc.send(JSON.stringify({
                    type: 'file-ready',
                    fileId: showLargeFileModal.fileId
                }));
            } else {
                console.error('❌ 无法发送 file-ready: DataChannel 未就绪', peer?.dc?.readyState);
                alert('连接已断开，无法开始传输');
                return;
            }

            // 5. 初始化进度条
            setFileProgress(prev => ({
                ...prev,
                [`down-${showLargeFileModal.fileId}`]: {
                    type: 'download',
                    name: showLargeFileModal.name,
                    totalSize: formatSize(showLargeFileModal.size),
                    received: formatSize(0),
                    percent: 0,
                    speed: '等待传输...',
                    remaining: '-',
                    fromName: showLargeFileModal.fromName,
                    savedToDisk: true
                }
            }));

            setShowLargeFileModal(null);
            log(t('Agreed to receive large file and set save location: {{file}}', { file: showLargeFileModal.name }));
        } catch (err) {
            console.error('Failed to accept large file:', err);
            if (err.name !== 'AbortError') {
                alert(`无法初始化文件写入: ${err.message}`);
            }
        }
    };

    const handleRejectLargeFile = () => {
        if (!showLargeFileModal) return;
        
        const fileId = showLargeFileModal.fileId;
        const control = transferControlRef.current[`down-${fileId}`];
        if (control && control.cancel) {
            control.cancel();
        } else {
            // 回退逻辑
            const peer = peersRef.current[showLargeFileModal.from];
            if (peer?.dc && peer.dc.readyState === 'open') {
                peer.dc.send(JSON.stringify({
                    type: 'cancel-transfer',
                    fileId: fileId
                }));
            }
            setShowLargeFileModal(null);
        }
    };

    // 内存模式接收大文件的降级处理
    const startMemoryReceive = (fileInfo) => {
        const { from, fileId, name, size, fileType, quickHash, mode, fromName } = fileInfo;
        
        // 1. 初始化接收状态，标记为 chunks 模式
        if (!incomingFilesRef.current[from]) {
            incomingFilesRef.current[from] = {};
        }
        
        incomingFilesRef.current[from][fileId] = {
            meta: { fileId, name, size, fileType, quickHash, mode },
            received: 0,
            chunks: [], // 内存模式保留 chunks
            startTime: Date.now(),
            lastUpdateTime: Date.now(),
            fileHandle: null,
            writer: null
        };

        // 2. 设置控制对象
        transferControlRef.current[`down-${fileId}`] = {
            cancelled: false,
            paused: false,
            cancel: () => {
                const peer = peersRef.current[from];
                if (peer?.dc && peer.dc.readyState === 'open') {
                    peer.dc.send(JSON.stringify({
                        type: 'cancel-transfer-by-receiver',
                        fileId: fileId,
                        receiverId: myIdRef.current
                    }));
                }
                delete incomingFilesRef.current[from][fileId];
                setFileProgress(prev => {
                    const next = { ...prev };
                    delete next[`down-${fileId}`];
                    return next;
                });
                delete transferControlRef.current[`down-${fileId}`];
            }
        };

        // 3. 发送就绪信号
        const peer = peersRef.current[from];
        if (peer?.dc && peer.dc.readyState === 'open') {
            peer.dc.send(JSON.stringify({ type: 'file-ready', fileId }));
        }

        // 4. 初始化进度条
        setFileProgress(prev => ({
            ...prev,
            [`down-${fileId}`]: {
                type: 'download',
                name,
                totalSize: formatSize(size),
                received: formatSize(0),
                percent: 0,
                speed: t('Initializing...'),
                remaining: '-',
                fromName,
                savedToDisk: false
            }
        }));

        setShowLargeFileModal(null);
    };

    const log = (msg) => setLogs(prev => [...prev, msg]);

    // 添加聊天消息并自动保存到 localStorage
    const addChat = (msg) => {
        // 检查消息是否应该被标记为已读
        let isReadByMe = false;
        const isFromMe = msg.from === 'Me' || msg.from === myIdRef.current;

        if (!isFromMe && msg.from) {
            let chatWindow = null;
            if (msg.mode === 'private' || msg.to === myIdRef.current) {
                chatWindow = msg.from;
            } else if (msg.mode === 'broadcast') {
                chatWindow = null;
            }

            // 如果是文件消息，只有当它已经保存到磁盘或有完整数据时才发送已读回执
            // 普通文本消息维持原样（在当前窗口即已读）
            const isCompletedFile = msg.type === 'file' && (msg.savedToDisk || (msg.data && msg.data.startsWith('blob:')));
            const shouldSendForFile = msg.type === 'file' && isCompletedFile;
            const shouldSendForText = msg.type === 'text';

            if (chatWindow === activeUserRef.current && msg.id) {
                if (shouldSendForText || shouldSendForFile) {
                    sendReadReceipt(msg.id, msg.from, msg.mode);
                    isReadByMe = true;
                }
            }
        } else if (isFromMe) {
            isReadByMe = true;
        }

        const messageWithTime = {
            ...msg,
            timestamp: msg.timestamp || Date.now(),
            readers: isReadByMe 
                ? Array.from(new Set([...(msg.readers || []), myIdRef.current]))
                : (msg.readers || [])
        };

        setChatHistory(prev => {
            const newHistory = [...prev, messageWithTime];
            // 异步保存，不阻塞UI
            setTimeout(() => saveChatHistory(newHistory, currentRoom), 0);

            // 滚动到底部（如果是当前活跃窗口的消息）
            setTimeout(() => {
                if (chatBoxRef.current) {
                    chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
                }
            }, 0);

            return newHistory;
        });

        // 更新未读消息计数
        if (msg.from && msg.from !== 'Me' && msg.from !== myIdRef.current && !isReadByMe) {
            // 判断消息对应的聊天窗口
            let chatWindow = null;
            if (msg.mode === 'private' || msg.to === myIdRef.current) {
                chatWindow = msg.from;
            } else if (msg.mode === 'broadcast') {
                chatWindow = null;
            }

            const key = chatWindow === null ? '__global__' : chatWindow;
            setUnreadCounts(prev => ({
                ...prev,
                [key]: (prev[key] || 0) + 1
            }));
        } else if (isReadByMe) {
            // 如果是当前活跃窗口，更新已读时间
            let chatWindow = null;
            if (msg.mode === 'private' || msg.to === myIdRef.current) {
                chatWindow = msg.from;
            } else if (msg.mode === 'broadcast') {
                chatWindow = null;
            }
            const key = chatWindow === null ? '__global__' : chatWindow;
            setLastReadTime(prev => ({
                ...prev,
                [key]: Date.now()
            }));
        }
    };

    // 清除当前聊天窗口的历史记录
    const handleClearHistory = () => {
        const chatName = activeUser === null ? t('Global Chat') : `${t('Private Chat with', '与')} ${getDisplayName(activeUser)} ${t('Private Chat', '的聊天')}`;
        const confirmMessage = activeUser === null
            ? t('Confirm Clear History').replace('{{chatName}}', t('Global Chat'))
            : t('Confirm Clear History').replace('{{chatName}}', `${t('Private Chat with', '与')} ${getDisplayName(activeUser)} ${t('Private Chat', '的聊天')}`);
        if (window.confirm(confirmMessage)) {
            setChatHistory(prev => {
                // 过滤掉当前窗口的消息，保留其他窗口的消息
                const newHistory = prev.filter(msg => {
                    if (activeUser === null) {
                        // 如果是清除全局聊天，保留私聊消息
                        return msg.mode === 'private';
                    } else {
                        // 如果是清除私聊，保留全局消息和其他人的私聊
                        // 删除条件：mode是private 且 (与activeUser有关)
                        const isTargetMessage = msg.mode === 'private' && (
                            (msg.from === 'Me' && msg.to === activeUser) ||
                            (msg.from === activeUser)
                        );
                        return !isTargetMessage;
                    }
                });

                // 保存新的历史记录
                saveChatHistory(newHistory, currentRoom);
                return newHistory;
            });
            const logMessage = activeUser === null
                ? t('History Cleared').replace('{{chatName}}', t('Global Chat'))
                : t('History Cleared').replace('{{chatName}}', `${t('Private Chat with', '与')} ${getDisplayName(activeUser)} ${t('Private Chat', '的聊天')}`);
            log(logMessage);
        }
    };

    // 切换聊天窗口（清零未读计数并记录已读时间）
    const switchToUser = (userId) => {
        // 记录当前（旧）窗口的已读时间
        if (activeUser !== undefined) {
            const currentKey = activeUser === null ? '__global__' : activeUser;
            setLastReadTime(prev => ({
                ...prev,
                [currentKey]: Date.now()
            }));
        }

        // 切换到新窗口时，发送该窗口所有未读消息的已读回执
        setChatHistory(prev => {
            let hasChanges = false;
            const newHistory = prev.map(msg => {
                const isFromOthers = msg.from && msg.from !== 'Me' && msg.from !== myIdRef.current;
                let msgChatWindow = null;
                if (msg.mode === 'private' || msg.to === myIdRef.current) {
                    msgChatWindow = msg.from;
                } else if (msg.mode === 'broadcast') {
                    msgChatWindow = null;
                }

                // 如果是新切换到的窗口的消息，且我还没读过
                // 增加逻辑：如果是文件，只有已经下载完成的才标记为已读
                const isCompletedFile = msg.type === 'file' && (msg.savedToDisk || (msg.data && msg.data.startsWith('blob:')));
                const canMarkAsRead = msg.type === 'text' || isCompletedFile;

                if (isFromOthers && msgChatWindow === userId && msg.id && canMarkAsRead && !msg.readers?.includes(myIdRef.current)) {
                    sendReadReceipt(msg.id, msg.from, msg.mode);
                    hasChanges = true;
                    return { ...msg, readers: [...(msg.readers || []), myIdRef.current] };
                }
                return msg;
            });

            if (hasChanges) {
                setTimeout(() => saveChatHistory(newHistory, currentRoom), 0);
                return newHistory;
            }
            return prev;
        });

        // 重置第一条未读消息的 ref
        firstUnreadRef.current = null;

        setActiveUser(userId);

        // 清零该聊天窗口的未读计数
        const key = userId === null ? '__global__' : userId;
        setUnreadCounts(prev => {
            const newCounts = { ...prev };
            delete newCounts[key];
            return newCounts;
        });

        // 延迟滚动，等待DOM更新和ref绑定
        setTimeout(() => scrollToUnreadOrBottom(key), 200);
    };

    // 智能滚动：滚动到第一条未读消息或底部
    const scrollToUnreadOrBottom = (chatKey) => {
        if (!chatBoxRef.current) return;

        // 如果有第一条未读消息的 ref，滚动到那里
        if (firstUnreadRef.current) {
            firstUnreadRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
            // 否则滚动到底部
            chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
            // 滚动到底部后标记为已读
            setLastReadTime(prev => ({
                ...prev,
                [chatKey]: Date.now()
            }));
        }
    };

    // getDisplayName 用于获取用户的显示名称，优先使用状态以确保 UI 即时更新
    const getDisplayName = useCallback((userId) => {
        if (userId === 'Me' || userId === myIdRef.current) return nickname || myIdRef.current;
        return userNicknames[userId] || userId;
    }, [nickname, userNicknames]);

    // 文件传输 Hook
    const {
        fileProgress,
        setFileProgress,
        transferControlRef,
        incomingFilesRef,
        isSendingFileRef,
        fileQueueRef,
        sendFile,
        initFileReceive,
        sendFileToChannel,
        processFileQueue,
        cancelLargeFileRequest
    } = useFileTransfer({
        log,
        addChat,
        peersRef,
        myId: myIdRef.current,
        getDisplayName,
        blobUrlsRef,
        activeUser,
        t
    });

    const updateOnlineUsers = (action, userId, list = null) => {
        setOnlineUsers(prev => {
            if (action === 'set' && Array.isArray(list)) {
                return new Set(list);
            }

            const newSet = new Set(prev);
            if (action === 'add' && userId) {
                newSet.add(userId);
            } else if (action === 'remove' && userId) {
                newSet.delete(userId);
            }
            return newSet;
        });
    };

    // 清理连接的辅助函数
    const cleanupConnections = () => {
        // 清除重连定时器
        if (reconnectTimeoutRef.current) {
            clearTimeout(reconnectTimeoutRef.current);
            reconnectTimeoutRef.current = null;
        }

        // 标记为手动关闭
        isManualCloseRef.current = true;

        // 重置密码验证失败标志
        isPasswordValidationFailedRef.current = false;

        if (wsRef.current) {
            wsRef.current.close();
            wsRef.current = null;
        }

        Object.values(peersRef.current).forEach(peer => {
            if (peer.dc) peer.dc.close();
            if (peer.pc) peer.pc.close();
        });
        peersRef.current = {};

        // 清除所有连接超时定时器
        Object.values(connectionTimeoutRef.current).forEach(timer => {
            if (timer) clearTimeout(timer);
        });
        connectionTimeoutRef.current = {};
        setConnectionStatus({}); // 清空连接状态
    };

    useEffect(() => {
        // 页面可见性变化监听
        const handleVisibilityChange = () => {
            if (document.hidden) {
                // 页面隐藏时标记为手动关闭，避免自动重连
                isManualCloseRef.current = true;
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        // 检查URL中是否有roomkey参数，统一处理分享链接
        const url = window.location.href;


        // 检查URL中是否有roomkey参数
        const urlObj = new URL(url);
        const roomKey = urlObj.searchParams.get('roomkey') ||
                      (urlObj.hash && new URLSearchParams(urlObj.hash.substring(1)).get('roomkey'));

        if (roomKey) {
            // 如果URL中有roomkey参数，则处理分享链接
            import('./utils/shareUtils').then(async ({ extractWsConnectionInfoFromUrl }) => {
                const connectionInfo = extractWsConnectionInfoFromUrl(url);

                if (connectionInfo && connectionInfo.room) {


                    // 首先检查房间是否存在
                    try {
                        const response = await fetch(`/api/check-room?room=${encodeURIComponent(connectionInfo.room)}`);

                        if (!response.ok) {
                            throw new Error(`HTTP error! status: ${response.status}`);
                        }

                        const data = await response.json();

                        if (!data.exists) {

                            alert(t('Share link has expired or room does not exist'));

                            // 清除URL中的roomkey参数
                            const url = new URL(window.location);
                            url.searchParams.delete('roomkey');
                            if (url.hash) {
                                const hashValue = url.hash.substring(1); // 去掉#号
                                if (hashValue.includes('roomkey=')) {
                                    url.hash = '';
                                }
                            }
                            // 使用 replaceState 来更新URL而不触发页面刷新
                            window.history.replaceState({}, document.title, url.toString());

                            setShowRoomInput(true);
                            fetchRooms();
                            return;
                        }


                    } catch (checkError) {

                        alert(t('Unable to verify if room exists, please try again later'));

                        // 清除URL中的roomkey参数
                        const url = new URL(window.location);
                        url.searchParams.delete('roomkey');
                        if (url.hash) {
                            const hashValue = url.hash.substring(1); // 去掉#号
                            if (hashValue.includes('roomkey=')) {
                                url.hash = '';
                            }
                        }
                        // 使用 replaceState 来更新URL而不触发页面刷新
                        window.history.replaceState({}, document.title, url.toString());

                        setShowRoomInput(true);
                        fetchRooms();
                        return;
                    }

                    // 设置状态并加入房间
                    setIsJoiningFromShare(true);
                    setIsPrivate(connectionInfo.private);

                    // 使用 forceIsPrivate 参数确保正确的私有状态
                    await joinRoom(connectionInfo.room, connectionInfo.password, connectionInfo.private);

                    log(t('Joining room from share link', '从分享链接加入房间') + `: ${connectionInfo.room}`);
                } else {
                    alert(t('Invalid share link'));

                    // 清除URL中的roomkey参数
                    const url = new URL(window.location);
                    url.searchParams.delete('roomkey');
                    if (url.hash) {
                        const hashValue = url.hash.substring(1); // 去掉#号
                        if (hashValue.includes('roomkey=')) {
                            url.hash = '';
                        }
                    }
                    // 使用 replaceState 来更新URL而不触发页面刷新
                    window.history.replaceState({}, document.title, url.toString());

                    setShowRoomInput(true);
                    fetchRooms();
                }
            }).catch(err => {


                // 清除URL中的roomkey参数
                const url = new URL(window.location);
                url.searchParams.delete('roomkey');
                if (url.hash) {
                    const hashValue = url.hash.substring(1); // 去掉#号
                    if (hashValue.includes('roomkey=')) {
                        url.hash = '';
                    }
                }
                // 使用 replaceState 来更新URL而不触发页面刷新
                window.history.replaceState({}, document.title, url.toString());

                // 如果导入失败，显示房间选择界面
                setShowRoomInput(true);
                fetchRooms();
            });
        } else {
            // 如果URL中没有roomkey参数，使用默认逻辑
            const lastRoom = localStorage.getItem('lastRoom');

            // 检查是否有有效的上一个房间信息
            if (lastRoom) {
                // 从本地存储恢复房间的私有状态和密码
                const savedIsPrivate = localStorage.getItem('lastRoomIsPrivate') === 'true';
                const savedPassword = localStorage.getItem('lastRoomPassword');

                // 更新组件状态以匹配保存的房间信息
                setIsPrivate(savedIsPrivate);
                setCurrentRoomPassword(savedPassword);

                // 保存房间连接信息到引用
                roomConnectionInfoRef.current = {
                    isPrivate: savedIsPrivate,
                    password: savedPassword
                };

                joinRoom(lastRoom, savedPassword);
            } else {
                setShowRoomInput(true);
                fetchRooms();
            }
        }

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            cleanupConnections();
            // 清理所有 Blob URLs
            blobUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
            blobUrlsRef.current.clear();
        };
    }, []);

    const joinRoom = async (roomId, password = null, forceIsPrivate = null) => {
        if (!roomId.trim()) return;

        // 记录当前房间当前窗口的已读时间
        if (currentRoom && activeUser !== undefined) {
            const key = activeUser === null ? '__global__' : activeUser;
            setLastReadTime(prev => ({
                ...prev,
                [key]: Date.now()
            }));
        }

        cleanupConnections();

        // 加载该房间的聊天历史
        const history = loadChatHistory(roomId);
        setChatHistory(history);

        if (history.length > 0) {
            log(t('Loaded {{count}} messages from history', { count: history.length }));
        }

        // 清空未读计数（切换房间时）
        setUnreadCounts({});

        setOnlineUsers(new Set([myIdRef.current]));
        setCurrentRoom(roomId);

        // 存储当前房间的密码（如果提供）
        if (isPrivate && password) {
            setCurrentRoomPassword(password);
        } else {
            setCurrentRoomPassword(null);
        }

        // 如果没有设置昵称，自动生成一个唯一的随机昵称
        if (!nickname) {
            const existingNames = Object.values(userNicknamesRef.current);
            const newNickname = generateUniqueRandomNickname(existingNames);
            setNickname(newNickname);
            log(t('Automatic nickname generated: "{{nickname}}"', { nickname: newNickname }));
        }

        // 使用强制的私有状态，如果提供了的话
        const actualIsPrivate = forceIsPrivate !== null ? forceIsPrivate : isPrivate;

        // 连接到新房间，传递 isPrivate 参数
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        let wsUrl = `${protocol}//${window.location.host}/ws?id=${myIdRef.current}&room=${encodeURIComponent(roomId)}`;

        if (actualIsPrivate) {
            wsUrl += '&private=true';
        }

        // 保存当前连接的房间信息，用于分享功能
        roomConnectionInfoRef.current = {
            isPrivate: actualIsPrivate,
            password
        };


        if (password) {
            wsUrl += `&password=${encodeURIComponent(password)}`;
        }

        // 尝试连接，只有连接成功后才切换到房间界面
        const connected = await connectWs(wsUrl);

        if (connected) {
            setShowRoomInput(false);



            // 如果有昵称，在连接成功后广播给所有在线用户
            const finalNickname = nicknameRef.current;
            if (finalNickname) {
                // 延迟一点时间确保连接完全建立
                setTimeout(() => {
                    Object.keys(peersRef.current).forEach(id => {
                        sendSignal('nickname', id, { nickname: finalNickname });
                    });
                    log(t('Broadcasted nickname after join: "{{nickname}}"', { nickname: finalNickname }));
                }, 100);
            }

            // 保存房间信息和类型到本地存储
            localStorage.setItem('lastRoom', roomId);
            localStorage.setItem('lastRoomIsPrivate', actualIsPrivate);
            if (password) {
                localStorage.setItem('lastRoomPassword', password);
            } else {
                localStorage.removeItem('lastRoomPassword');
            }

            // 获取房间信息，包括创建时间
            try {
                const response = await fetch('/api/rooms');
                if (response.ok) {
                    const rooms = await response.json();
                    const roomInfo = rooms.find(r => r.id === roomId);
                    if (roomInfo && roomInfo.createdAt) {
                        setRoomCreatedAt(roomInfo.createdAt);
                    }
                }
            } catch (error) {
                console.error('获取房间信息失败:', error);
            }

            const privateStr = actualIsPrivate ? t('Private') : t('Public');
            log(t('Joined room: {{room}}', { room: roomId }) + ` ${privateStr}`);
        } else {
            log(t('Failed to join room: {{room}}', { room: roomId }));

            // 重置密码验证失败标志，允许下次重试
            isPasswordValidationFailedRef.current = false;

            // 如果是通过分享链接加入失败，不管是什么原因，都应该显示房间选择界面
            if (isJoiningFromShare) {
                setIsJoiningFromShare(false); // 重置标志

                // 清除URL中的roomkey参数
                const url = new URL(window.location);
                url.searchParams.delete('roomkey');
                if (url.hash) {
                    const hashValue = url.hash.substring(1); // 去掉#号
                    if (hashValue.includes('roomkey=')) {
                        url.hash = '';
                    }
                }
                // 使用 replaceState 来更新URL而不触发页面刷新
                window.history.replaceState({}, document.title, url.toString());

                setShowRoomInput(true);
                setRoomInput(''); // 清空房间输入框
                setIsPrivate(false); // 重置为公有房间
                setShouldShowPasswordInput(false); // 不显示密码输入框（因为是从分享链接失败的，不需要再显示密码输入框）
                fetchRooms();
                log(t('Failed to join room from share link, returning to room selection interface'));
            } else if (actualIsPrivate && showRoomInput === false) {
                // 如果是私有房间且当前不在房间选择界面，则显示房间选择界面并提示输入密码
                setShowRoomInput(true);
                setRoomInput(roomId);
                setIsPrivate(actualIsPrivate); // 确保房间类型设置正确
                setShouldShowPasswordInput(true); // 显示密码输入框
                fetchRooms();
                log(t('Private room connection failed, showing password input interface'));
            } else {
                // 连接失败，清除本地存储的房间信息，避免循环尝试连接
                localStorage.removeItem('lastRoom');
                localStorage.removeItem('lastRoomIsPrivate');
                localStorage.removeItem('lastRoomPassword');

                // 同时清除相关状态
                setCurrentRoom('');
                setCurrentRoomPassword(null);

                // 如果当前在聊天界面，也要返回房间选择界面
                if (!showRoomInput) {
                    setShowRoomInput(true);
                    fetchRooms();
                }
            }

            // 连接失败时也要更新房间连接信息
            roomConnectionInfoRef.current = {
                isPrivate: actualIsPrivate,
                password
            };

        }
    };

    const reconnectTimeoutRef = useRef(null);
    const isManualCloseRef = useRef(false);
    const isPasswordValidationFailedRef = useRef(false);

    const connectWs = (url) => {
        return new Promise((resolve) => {
            // 清除之前的重连定时器
            if (reconnectTimeoutRef.current) {
                clearTimeout(reconnectTimeoutRef.current);
                reconnectTimeoutRef.current = null;
            }

            // 关闭旧连接
            if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
                isManualCloseRef.current = true;
                wsRef.current.close();
            }

            // 重置密码验证失败标志
            isPasswordValidationFailedRef.current = false;

            const ws = new WebSocket(url);
            wsRef.current = ws;
            isManualCloseRef.current = false;

            // 标记是否已经 resolve，防止重复 resolve
            let resolved = false;

            // 设置连接超时，如果在一定时间内没有成功连接或收到错误，就认为连接失败
            const timeoutId = setTimeout(() => {
                log(t('WebSocket connection timeout'));
                if (!resolved) {
                    resolved = true;
                    resolve(false);
                }

                // 如果连接仍然打开，关闭它
                if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
                    isManualCloseRef.current = true;
                    ws.close();
                }
            }, 10000); // 10秒超时

            // 辅助函数，用于安全 resolve Promise
            const safeResolve = (value) => {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timeoutId);
                    resolve(value);
                }
            };

            ws.onopen = () => {
                log(t('Connected to Signaling Server'));
                // 连接成功，清除重连标记
                reconnectTimeoutRef.current = null;
            
                // 注意：这里不立即 resolve，等待确保连接稳定
                // 只有在后续没有错误的情况下才认为连接成功
            
                // 连接成功后，向所有现有用户发送我的昵称
                const currentNicknameOnOpen = nicknameRef.current;
                if (currentNicknameOnOpen) {
                    // 延迟一点时间确保连接完全建立
                    setTimeout(() => {
                        Object.keys(peersRef.current).forEach(id => {
                            sendSignal('nickname', id, { nickname: currentNicknameOnOpen });
                        });
                        log(t('Broadcasted nickname on connect: "{{nickname}}"', { nickname: currentNicknameOnOpen }));
                    }, 100);
                }
            };

            ws.onmessage = async (evt) => {
                try {
                    // 检查是否是错误消息（文本消息格式为JSON）
                    if (typeof evt.data === 'string') {
                        try {
                            const errorData = JSON.parse(evt.data);
                            if (errorData.type === 'error' && errorData.message) {
                                log(t('Error: ') + errorData.message);

                                // 标记密码验证失败，避免重连
                                isPasswordValidationFailedRef.current = true;

                                // 如果是通过分享链接加入失败，清除URL参数并跳转首页
                                if (isJoiningFromShareRef.current) {
                                    // 清除URL中的roomkey参数
                                    const url = new URL(window.location);
                                    url.searchParams.delete('roomkey');
                                    if (url.hash) {
                                        const hashValue = url.hash.substring(1); // 去掉#号
                                        if (hashValue.includes('roomkey=')) {
                                            url.hash = '';
                                        }
                                    }
                                    // 使用 replaceState 来更新URL而不触发页面刷新
                                    window.history.replaceState({}, document.title, url.toString());

                                    // 跳转到首页
                                    setIsJoiningFromShare(false);
                                    setShowRoomInput(true);
                                    fetchRooms();
                                } else {
                                    // 不是通过分享链接加入的，才通知RoomSelector显示密码验证失败
                                    // 通过全局事件通知 RoomSelector 组件密码验证失败
                                    // 根据错误消息内容使用对应的国际化翻译
                                    let translatedMessage = errorData.message;
                                    if (errorData.message.includes('Password validation failed')) {
                                        translatedMessage = t('Password validation failed');
                                    } else if (errorData.message.includes('No password provided for private room')) {
                                        translatedMessage = t('Private room requires password');
                                    }

                                    window.dispatchEvent(new CustomEvent('passwordValidationFailed', {
                                        detail: { message: translatedMessage }
                                    }));
                                }

                                // 连接失败
                                safeResolve(false);
                                return;
                            }
                        } catch (parseErr) {
                            // 如果不是JSON格式，可能是其他文本消息，按原有逻辑处理
                            if (evt.data.includes('Password validation failed')) {
                                log(t('Password verification failed: ') + evt.data);

                                // 标记密码验证失败，避免重连
                                isPasswordValidationFailedRef.current = true;

                                // 如果是通过分享链接加入失败，清除URL参数并跳转首页
                                if (isJoiningFromShareRef.current) {
                                    // 清除URL中的roomkey参数
                                    const url = new URL(window.location);
                                    url.searchParams.delete('roomkey');
                                    if (url.hash) {
                                        const hashValue = url.hash.substring(1); // 去掉#号
                                        if (hashValue.includes('roomkey=')) {
                                            url.hash = '';
                                        }
                                    }
                                    // 使用 replaceState 来更新URL而不触发页面刷新
                                    window.history.replaceState({}, document.title, url.toString());

                                    // 跳转到首页
                                    setIsJoiningFromShare(false);
                                    setShowRoomInput(true);
                                    fetchRooms();
                                } else {
                                    // 不是通过分享链接加入的，才通知RoomSelector显示密码验证失败
                                    // 通过全局事件通知 RoomSelector 组件密码验证失败
                                    window.dispatchEvent(new CustomEvent('passwordValidationFailed', {
                                        detail: { message: t('Password validation failed') }
                                    }));
                                }

                                // 连接失败
                                safeResolve(false);
                                return;
                            }
                        }
                    }

                    const msg = JSON.parse(evt.data);
                    await handleSignalMessage(msg);
                } catch (err) {
                    console.error('Failed to parse WebSocket message:', err);
                }
            };

            ws.onerror = (error) => {
                console.error("WebSocket error:", error);

                // 连接失败
                setIsJoiningFromShare(false); // 重置分享链接标志

                // 如果是通过分享链接加入失败，清除URL参数
                if (isJoiningFromShareRef.current) {  // 使用ref来获取当前状态
                    // 清除URL中的roomkey参数
                    const url = new URL(window.location);
                    url.searchParams.delete('roomkey');
                    if (url.hash) {
                        const hashValue = url.hash.substring(1); // 去掉#号
                        if (hashValue.includes('roomkey=')) {
                            url.hash = '';
                        }
                    }
                    // 使用 replaceState 来更新URL而不触发页面刷新
                    window.history.replaceState({}, document.title, url.toString());
                }

                safeResolve(false);
            };

            ws.onclose = (event) => {
                // 检查是否是密码验证失败导致的关闭
                if (event.reason && (event.reason.includes('Password validation failed') || event.reason.includes('No password provided for private room'))) {
                    log(t('Password validation failed or no password provided'));

                    // 连接失败，不进行重连
                    isPasswordValidationFailedRef.current = true;

                    // 清除URL中的roomkey参数
                    const url = new URL(window.location);
                    url.searchParams.delete('roomkey');
                    if (url.hash) {
                        const hashValue = url.hash.substring(1); // 去掉#号
                        if (hashValue.includes('roomkey=')) {
                            url.hash = '';
                        }
                    }
                    // 使用 replaceState 来更新URL而不触发页面刷新
                    window.history.replaceState({}, document.title, url.toString());

                    // 如果是通过分享链接加入失败，清除URL参数并跳转首页
                    if (isJoiningFromShareRef.current) {
                        setIsJoiningFromShare(false); // 重置分享链接标志

                        // 跳转到首页
                        setShowRoomInput(true);
                        fetchRooms();
                    } else {
                        // 不是通过分享链接加入的，才通知RoomSelector显示密码验证失败
                        // 通过全局事件通知 RoomSelector 组件密码验证失败
                        window.dispatchEvent(new CustomEvent('passwordValidationFailed', {
                            detail: { message: event.reason.includes('Password validation failed') ? t('Password validation failed') : t('Private room requires password') }
                        }));

                        // 连接失败，不进行重连
                        setIsJoiningFromShare(false); // 重置分享链接标志

                        // 跳转到首页
                        setShowRoomInput(true);
                        fetchRooms();
                    }

                    safeResolve(false);
                    return;
                }

                // 如果是手动关闭或页面卸载，不自动重连
                if (isManualCloseRef.current || document.hidden) {
                    log(t('Connection closed', '连接已关闭'));

                    // 连接失败
                    setIsJoiningFromShare(false); // 重置分享链接标志
                    safeResolve(false);
                    return;
                }

                // 检查是否是密码验证失败（通过事件代码或原因）
                // 修改逻辑：只有在不是密码验证失败且不是手动关闭的情况下才重连
                if (event.code !== 1000 &&
                    !event.reason?.includes('Password validation failed') &&
                    !event.reason?.includes('No password provided for private room') &&
                    !isPasswordValidationFailedRef.current) {
                    log(t('Connection lost. Reconnecting in 3 seconds...', '连接丢失。3秒后重连...'));
                    reconnectTimeoutRef.current = setTimeout(() => {
                        // 确保当前没有活跃连接
                        if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
                            connectWs(url);
                        }
                    }, 3000);
                } else {
                    log(t('Disconnected from server', '与服务器断开连接'));

                    // 对于密码验证失败或其他非网络错误，不应自动重连
                    setIsJoiningFromShare(false); // 重置分享链接标志
                    safeResolve(false);
                }
            };

            // 在 onopen 事件后的一小段时间内，如果没有错误发生，则认为连接成功
            // 这可以处理连接建立后立即收到错误消息的情况
            ws.addEventListener('open', () => {
                // 使用 setTimeout 确保当前事件循环完成
                setTimeout(() => {
                    // 如果在连接建立后一段时间内没有发生错误，则认为连接成功
                    if (!resolved) {
                        // 如果是通过分享链接进入且在指定时间内没有错误响应，则认为密码正确并已进入房间
                        if (isJoiningFromShareRef.current) {
                            log(t('Successfully entered room via share link', '通过分享链接成功进入房间'));
                        }
                        safeResolve(true);
                    }
                }, 100); // 100ms 延迟，确保错误消息有时间被处理
            });
        });
    };

    const handleSignalMessage = async (msg) => {
        const { type, from, payload } = msg;

        switch(type) {
            case 'user_joined':
                log(`User ${from} joined`);
                updateOnlineUsers('add', from);
                // 收到新用户加入，主动推送我的昵称给新用户
                const myNickname = nicknameRef.current;
                if (myNickname) {
                    // 使用 setTimeout 稍微延迟，确保对方 WebSocket 已准备好接收
                    setTimeout(() => {
                        sendSignal('nickname', from, { nickname: myNickname });
                        log(`Actively pushed nickname to new user ${from}: "${myNickname}"`);
                    }, 200);
                }

                break;
            case 'nickname':
                // 收到其他用户的昵称
                if (payload && payload.nickname) {
                    const receivedNickname = payload.nickname;
                    const currentNickname = nicknameRef.current;
                    
                    // 碰撞检测：如果对方昵称和我的相同，且对方ID比我大（由ID小的用户保留昵称，ID大的重试）
                    // 这样可以确保两人中只有一人重试
                    if (receivedNickname === currentNickname && from < myIdRef.current) {
                        const existingNames = Object.values(userNicknamesRef.current);
                        const newNickname = generateUniqueRandomNickname(existingNames);
                        setNickname(newNickname);
                        log(`Nickname collision with ${from} detected. Regenerated to: "${newNickname}"`);
                        
                        // 立即广播新昵称
                        Object.keys(peersRef.current).forEach(id => {
                            sendSignal('nickname', id, { nickname: newNickname });
                        });
                    }

                    setUserNicknames(prev => ({ ...prev, [from]: receivedNickname }));
                    log(`User ${from} is now "${receivedNickname}"`);
                }
                break;

            case 'existing_users':
                // from is 'server', payload is list of IDs
                if (Array.isArray(payload)) {
                    updateOnlineUsers('set', null, [...payload, myIdRef.current]);
                    payload.forEach(id => {
                        log(`Found existing user ${id}`);
                        createPeerConnection(id, true);
                        
                        // 向已存在的用户主动推送我的昵称
                        const myNicknameForExisting = nicknameRef.current;
                        if (myNicknameForExisting) {
                            // 稍微延迟确保连接建立
                            setTimeout(() => {
                                sendSignal('nickname', id, { nickname: myNicknameForExisting });
                                log(`Pushed nickname to existing user ${id}: "${myNicknameForExisting}"`);
                            }, 500);
                        }
                    });
                }
                break;
            case 'user_left':
                log(`User ${from} left`);
                updateOnlineUsers('remove', from);
                if (peersRef.current[from]) {
                    // 完整清理 PeerConnection
                    const peer = peersRef.current[from];
                    if (peer.dc) peer.dc.close();
                    if (peer.pc) peer.pc.close();
                    delete peersRef.current[from];
                }
                // 清理该用户的连接超时定时器
                if (connectionTimeoutRef.current[from]) {
                    clearTimeout(connectionTimeoutRef.current[from]);
                    delete connectionTimeoutRef.current[from];
                }
                // 清理该用户的事件队列
                delete eventQueueRef.current[from];
                // 清理该用户的文件传输状态
                delete incomingFilesRef.current[from];
                // 清理连接状态
                setConnectionStatus(prev => {
                    const next = { ...prev };
                    delete next[from];
                    return next;
                });
                // 如果正在与该用户私聊，切回全局聊天
                if (activeUser === from) {
                    switchToUser(null);
                    log(`User ${from} left. Switched to Global Chat.`);
                }
                break;
            case 'offer':
                await createPeerConnection(from, false);
                const pc = peersRef.current[from].pc;
                await pc.setRemoteDescription(new RTCSessionDescription(payload));
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                sendSignal('answer', from, answer);
                break;
            case 'answer':
                 if (peersRef.current[from]) {
                     await peersRef.current[from].pc.setRemoteDescription(new RTCSessionDescription(payload));
                 }
                break;
            case 'candidate':
                 if (peersRef.current[from]) {
                     await peersRef.current[from].pc.addIceCandidate(new RTCIceCandidate(payload));
                 }
                break;
            case 'file-done':
                // 文件传输完成信号（通常由 DataChannel 处理，这里作为备用或简单清理）
                // 真正的文件组装和哈希校验移到了 handleMessage 中统一处理
                break;
            case 'file-start':
                await initFileReceive(from, payload);
                break;
        }
    };

    const createPeerConnection = async (remoteId, initiator) => {
        if (peersRef.current[remoteId]) return;

        // 清除之前的超时定时器（如果存在）
        if (connectionTimeoutRef.current[remoteId]) {
            clearTimeout(connectionTimeoutRef.current[remoteId]);
        }

        // 设置连接状态为连接中
        setConnectionStatus(prev => ({ ...prev, [remoteId]: { status: 'connecting' } }));

        // 设置连接超时（30秒）
        connectionTimeoutRef.current[remoteId] = setTimeout(() => {
            const peer = peersRef.current[remoteId];
            if (peer && (!peer.dc || peer.dc.readyState !== 'open')) {
                log(`Connection timeout with ${remoteId}, retrying...`);

                // 清理旧连接
                if (peer.dc) peer.dc.close();
                if (peer.pc) peer.pc.close();
                delete peersRef.current[remoteId];

                // 更新连接状态为断开
                setConnectionStatus(prev => ({ ...prev, [remoteId]: { status: 'disconnected' } }));

                // 如果我们是发起方，尝试重新连接
                if (initiator) {
                    log(`Initiating reconnection with ${remoteId} after timeout...`);
                    setTimeout(() => {
                        createPeerConnection(remoteId, true);
                    }, 1000);
                }
            }
        }, 30000); // 30秒超时

        const pc = new RTCPeerConnection(ICE_SERVERS);
        let dc;

        if (initiator) {
            // 配置 DataChannel 以优化大文件传输
            dc = pc.createDataChannel("chat", {
                ordered: true,  // 保证顺序，文件传输需要
                maxRetransmits: undefined  // 可靠传输
            });
            setupDataChannel(dc, remoteId);
        } else {
            pc.ondatachannel = (e) => {
                setupDataChannel(e.channel, remoteId);
            };
        }

        peersRef.current[remoteId] = { pc, dc: initiator ? dc : null };

        // 检测网络连接类型的辅助函数
        const detectNetworkType = () => {
            pc.getStats().then(stats => {
                stats.forEach(report => {
                    if (report.type === 'candidate-pair' && report.state === 'succeeded') {
                        // 获取本地和远程候选者信息
                        stats.forEach(candidate => {
                            if (candidate.id === report.localCandidateId) {
                                const localType = candidate.candidateType;
                                const localAddress = candidate.address || candidate.ip;

                                stats.forEach(remote => {
                                    if (remote.id === report.remoteCandidateId) {
                                        const remoteType = remote.candidateType;
                                        const remoteAddress = remote.address || remote.ip;

                                        // 判断是否为局域网连接
                                        const isPrivateIP = (addr) => {
                                            if (!addr) return false;
                                            // 1. IPv4 私有网段
                                            if (addr.startsWith('192.168.') || addr.startsWith('10.') || addr.startsWith('172.')) return true;
                                            if (addr === '127.0.0.1' || addr === 'localhost' || addr.endsWith('.local')) return true;
                                            // 2. IPv6 私有/本地网段 (::1, fe80::, fd00::)
                                            if (addr === '::1' || addr.toLowerCase().startsWith('fe80:') || addr.toLowerCase().startsWith('fd')) return true;
                                            return false;
                                        };

                                        // 如果 localAddress 为空，尝试从 stats 原始 candidate 字符串中解析
                                        let finalLocalAddr = localAddress;
                                        let finalRemoteAddr = remoteAddress;
                                        
                                        // 只要有一方是 host (直连) 且另一方不是 relay (中继)，或者是内网 IP，即视为局域网
                                        const isDirect = (localType === 'host' || remoteType === 'host');
                                        const isNotRelay = localType !== 'relay' && remoteType !== 'relay';
                                        const addressMatch = finalLocalAddr && finalRemoteAddr && finalLocalAddr === finalRemoteAddr;
                                        
                                        const isLAN = (isDirect && isNotRelay) || 
                                                     isPrivateIP(finalLocalAddr) || 
                                                     isPrivateIP(finalRemoteAddr) ||
                                                     addressMatch;
                                        
                                        const networkType = isLAN ? 'lan' : 'wan';

                                        // 更新连接状态，包含网络类型信息
                                        setConnectionStatus(prev => ({
                                            ...prev,
                                            [remoteId]: {
                                                status: 'connected',
                                                networkType,
                                                localAddress,
                                                remoteAddress,
                                                localType,
                                                remoteType
                                            }
                                        }));
                                    }
                                });
                            }
                        });
                    }
                });
            }).catch(err => {
                console.error('Failed to get connection stats:', err);
            });
        };

        pc.onicecandidate = (e) => {
            if (e.candidate) {
                // 收集 ICE Candidates 用于局域网检测
                if (e.candidate.address) {
                    myICECandidatesRef.current.push({
                        type: e.candidate.type,
                        address: e.candidate.address,
                        candidate: e.candidate.candidate
                    });
                }
                sendSignal('candidate', remoteId, e.candidate);
            }
        };

        // 监听 ICE 连接状态变化，处理网络切换等情况
        pc.oniceconnectionstatechange = () => {
            const state = pc.iceConnectionState;
            log(`ICE connection state with ${remoteId}: ${state}`);

            if (state === 'failed' || state === 'disconnected') {
                log(`Connection ${state} with ${remoteId}, attempting to reconnect...`);

                // 延迟重连，避免频繁重试
                setTimeout(() => {
                    // 检查是否还在断开状态
                    if (peersRef.current[remoteId] &&
                        (peersRef.current[remoteId].pc.iceConnectionState === 'failed' ||
                         peersRef.current[remoteId].pc.iceConnectionState === 'disconnected')) {

                        // 清理旧连接
                        const peer = peersRef.current[remoteId];
                        if (peer) {
                            if (peer.dc) peer.dc.close();
                            if (peer.pc) peer.pc.close();
                            delete peersRef.current[remoteId];
                        }

                        // 更新连接状态
                        setConnectionStatus(prev => ({ ...prev, [remoteId]: { status: 'disconnected' } }));

                        // 如果我们是发起方，尝试重新连接
                        if (initiator) {
                            log(`Initiating reconnection with ${remoteId}...`);
                            setTimeout(() => {
                                createPeerConnection(remoteId, true);
                            }, 1000);
                        }
                    }
                }, 2000); // 等待2秒，看连接是否能自动恢复
            } else if (state === 'connected' || state === 'completed') {
                log(`ICE connection established with ${remoteId}`);
                // ICE连接稳定后，延迟500ms检测网络类型（等待候选者对最终确定）
                setTimeout(() => {
                    if (peersRef.current[remoteId]) {
                        detectNetworkType();
                    }
                }, 500);
            }
        };

        // 监听整体连接状态
        pc.onconnectionstatechange = () => {
            const state = pc.connectionState;
            log(`Connection state with ${remoteId}: ${state}`);

            if (state === 'failed') {
                log(`Connection failed with ${remoteId}`);
                setConnectionStatus(prev => ({ ...prev, [remoteId]: { status: 'disconnected' } }));
            }
        };

        if (initiator) {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendSignal('offer', remoteId, offer);
        }
    };

    const setupDataChannel = (dc, remoteId) => {
        if (peersRef.current[remoteId]) {
            peersRef.current[remoteId].dc = dc;
        }

        // 重要：设置为 arraybuffer 以便接收二进制数据
        dc.binaryType = 'arraybuffer';
        dc.bufferedAmountLowThreshold = 0;

        dc.onopen = () => {
            log(`Connected to ${remoteId}`);
            // 清除连接超时定时器
            if (connectionTimeoutRef.current[remoteId]) {
                clearTimeout(connectionTimeoutRef.current[remoteId]);
                delete connectionTimeoutRef.current[remoteId];
            }
            // 更新连接状态为已连接（先设置基本状态）
            setConnectionStatus(prev => ({ ...prev, [remoteId]: { status: 'connected' } }));
            // 注意：网络类型检测移到 ICE 状态变化监听中，等待连接稳定后再检测
        };

        dc.onclose = () => {
            log(`DataChannel closed with ${remoteId}`);
            // 清除连接超时定时器
            if (connectionTimeoutRef.current[remoteId]) {
                clearTimeout(connectionTimeoutRef.current[remoteId]);
                delete connectionTimeoutRef.current[remoteId];
            }
            // 更新连接状态为已断开
            setConnectionStatus(prev => ({ ...prev, [remoteId]: { status: 'disconnected' } }));
            // 清理该用户的事件队列
            delete eventQueueRef.current[remoteId];
        };

        dc.onerror = (error) => {
            // DataChannel 错误通常是连接断开或关闭时的正常现象
            // 只有在 DataChannel 处于 open 状态时才是真正的错误
            if (dc.readyState === 'open' || dc.readyState === 'connecting') {
                console.warn(`DataChannel error with ${remoteId}:`, error);
                log(`⚠️ Connection issue with ${remoteId}`);
            }
            // readyState 为 'closing' 或 'closed' 时是正常清理，忽略
        };

        // 创建事件队列保证接收顺序
        if (!eventQueueRef.current[remoteId]) {
            eventQueueRef.current[remoteId] = createEventQueue();
        }

        dc.onmessage = (e) => {
            // 添加到事件队列，保证顺序处理
            eventQueueRef.current[remoteId].enqueue(() => handleMessage(remoteId, e.data));
        };
    };

    // 创建事件队列
    const createEventQueue = () => {
        let tail = Promise.resolve();
        return {
            enqueue: (handler) => {
                tail = tail.then(handler).catch(err => console.error('EventQueue error:', err));
            }
        };
    };

    const [showLargeFileModal, setShowLargeFileModal] = useState(null);

    const handleMessage = async (remoteId, data) => {
        // 1. 处理二进制 chunk
        if (data instanceof ArrayBuffer) {
            handleBinaryChunk(remoteId, data);
            return;
        }

        // 2. 处理 JSON 消息
        try {
            const msg = JSON.parse(data);
            if (msg.type === 'file-request') {
                // 收到大文件发送请求
                setShowLargeFileModal({
                    from: remoteId,
                    fromName: getDisplayName(remoteId),
                    fileId: msg.fileId,
                    name: msg.name,
                    size: msg.size,
                    fileType: msg.fileType,
                    quickHash: msg.quickHash,
                    mode: msg.mode
                });

                // 为尚未同意的请求也建立一个基础控制对象，支持取消
                if (!transferControlRef.current[`down-${msg.fileId}`]) {
                    transferControlRef.current[`down-${msg.fileId}`] = {
                        cancelled: false,
                        paused: false,
                        isRequestStage: true, // 标记为请求阶段
                        cancel: () => {
                            log(t('You rejected the file request') + `: ${msg.name}`);
                            const peer = peersRef.current[remoteId];
                            if (peer?.dc && peer.dc.readyState === 'open') {
                                peer.dc.send(JSON.stringify({
                                    type: 'cancel-transfer',
                                    fileId: msg.fileId
                                }));
                            }
                            setShowLargeFileModal(current => 
                                (current && current.fileId === msg.fileId) ? null : current
                            );
                            setFileProgress(prev => {
                                const next = { ...prev };
                                delete next[`down-${msg.fileId}`];
                                return next;
                            });
                            delete transferControlRef.current[`down-${msg.fileId}`];
                        }
                    };
                }
            } else if (msg.type === 'file-ready') {
                // 接收方已准备好（已选择保存位置）
                const pending = transferControlRef.current.pendingLargeFiles?.[msg.fileId];
                if (pending) {
                    const target = pending.targets.find(t => t.id === remoteId);
                    if (target) {
                        log(t('Receiver') + ` ${target.name} ` + t('has agreed and set save location, starting stream push...'));
                        
                        // 1. 先更新进度条状态，从“等待同意”变为“准备传输”
                        setFileProgress(prev => ({
                            ...prev,
                            [`up-${msg.fileId}-${remoteId}`]: {
                                ...prev[`up-${msg.fileId}-${remoteId}`],
                                sent: t('Initializing...', '正在初始化...'),
                                isWaiting: false
                            }
                        }));

                        // 2. 核心修复：确保使用 file 对象触发发送，并传入 quickHash
                        sendFileToChannel(
                            target.dc,
                            pending.file,
                            pending.fileId,
                            target.id,
                            pending.file.name,
                            pending.totalChunks,
                            pending.chunkSize,
                            target.name,
                            pending.file.type,
                            pending.isPrivate,
                            pending.quickHash
                        ).then((success) => {
                            if (!success) {
                                return;
                            }
                            
                            
                            // 发送完成后，为发送方添加聊天记录（只添加一次）
                            if (pending && !pending.chatAdded) {
                                pending.chatAdded = true;
                                const url = URL.createObjectURL(pending.file);
                                blobUrlsRef.current.add(url);
                                
                                const activePeers = Object.keys(peersRef.current).filter(id => {
                                    const { dc } = peersRef.current[id];
                                    return dc && dc.readyState === 'open';
                                });

                                const msgObj = {
                                    id: (typeof crypto !== 'undefined' && crypto.randomUUID) 
                                        ? crypto.randomUUID() 
                                        : `msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                                    type: 'file',
                                    name: pending.file.name,
                                    size: pending.file.size,
                                    fileType: pending.file.type,
                                    data: url,
                                    mode: pending.isPrivate ? 'private' : 'broadcast',
                                    hashVerified: true,
                                    isLargeFile: true,
                                    readers: [],
                                    roomMembers: pending.isPrivate ? [myIdRef.current, remoteId] : [...activePeers, myIdRef.current]
                                };
                                
                                if (pending.isPrivate) {
                                    const targetUser = pending.targets && pending.targets[0] ? pending.targets[0].id : remoteId;
                                    addChat({ from: 'Me', to: targetUser, ...msgObj });
                                } else {
                                    addChat({ from: 'Me', ...msgObj });
                                }
                            }
                        }).catch(err => {
                            console.error('❌ 大文件发送失败:', err);
                            log(t('Failed to send file: {{file}} - {{error}}', { file: pending.file.name, error: err.message }));
                        });
                    } else {
                        console.warn('⚠️ 收到 file-ready 但未找到匹配的目标用户:', remoteId);
                    }
                } else {
                    console.warn('⚠️ 收到 file-ready 但未找到待确认的文件:', msg.fileId);
                }
            } else if (msg.type === 'cancel-transfer') {
                // 收到取消信号。可能是发送端主动取消（通知接收端），也可能是接收端拒绝了大文件请求（通知发送端）
                
                // 1. 检查是否是正在接收的文件（作为接收端，已同意接收后）
                const downControl = transferControlRef.current[`down-${msg.fileId}`];
                if (downControl) {
                    log(t('Sender has cancelled transmission'));
                    downControl.cancelled = true;
                    delete incomingFilesRef.current[remoteId]?.[msg.fileId];
                    setFileProgress(prev => {
                        const next = { ...prev };
                        delete next[`down-${msg.fileId}`];
                        return next;
                    });
                    delete transferControlRef.current[`down-${msg.fileId}`];
                }

                // 2. 检查是否正在显示大文件接收弹窗（作为接收端，还在犹豫中）
                setShowLargeFileModal(current => {
                    if (current && current.fileId === msg.fileId) {
                        log(t('Sender has cancelled the large file request'));
                        return null;
                    }
                    return current;
                });

                // 3. 检查是否是待确认的大文件（作为发送端，对方点击了拒绝）
                const pending = transferControlRef.current.pendingLargeFiles?.[msg.fileId];
                if (pending) {
                    log(t('Receiver rejected large file transfer') + `: ${getDisplayName(remoteId)}`);
                    // 使用现有的取消逻辑清理
                    cancelLargeFileRequest(msg.fileId, remoteId);
                }
            } else if (msg.type === 'pause-transfer-by-sender') {
                // 发送端暂停，接收端显示暂停状态
                const control = transferControlRef.current[`down-${msg.fileId}`];
                if (control) {
                    log(t('Sending end has paused transmission'));
                    control.paused = true;
                    // 强制更新UI显示暂停状态
                    setFileProgress(prev => ({...prev}));
                }
            } else if (msg.type === 'resume-transfer-by-sender') {
                // 发送端恢复，接收端显示恢复状态
                const control = transferControlRef.current[`down-${msg.fileId}`];
                if (control) {
                    log(t('Sending end has resumed transmission'));
                    control.paused = false;
                    // 强制更新UI显示恢复状态
                    setFileProgress(prev => ({...prev}));
                }
            } else if (msg.type === 'pause-transfer-by-receiver') {
                // 接收端暂停，发送端停止向该接收端发送
                const control = transferControlRef.current[`up-${msg.fileId}`];
                if (control && msg.receiverId) {
                    log(t('Receiver ') + ` ${msg.receiverId} ` + t('has paused reception'));
                    control.subPaused[msg.receiverId] = true;
                    // 强制更新UI显示暂停状态
                    setFileProgress(prev => ({...prev}));
                }
            } else if (msg.type === 'resume-transfer-by-receiver') {
                // 接收端恢复，发送端继续向该接收端发送
                const control = transferControlRef.current[`up-${msg.fileId}`];
                if (control && msg.receiverId) {
                    log(t('Receiver ') + ` ${msg.receiverId} ` + t('has resumed reception'));
                    control.subPaused[msg.receiverId] = false;
                    // 主动触发该接收端的 sendBatch 继续发送
                    const sendBatch = control.subSendBatch[msg.receiverId];
                    if (sendBatch) sendBatch();
                    // 强制更新UI显示恢复状态
                    setFileProgress(prev => ({...prev}));
                }
            } else if (msg.type === 'cancel-transfer-by-receiver') {
                // 接收端主动取消，发送端只停止向该接收端发送
                const control = transferControlRef.current[`up-${msg.fileId}`];
                if (control && msg.receiverId) {
                    log(t('Receiver ', '接收端 ') + ` ${getDisplayName(msg.receiverId)} ` + t('has cancelled reception', '已取消接收'));
                    control.subCancelled[msg.receiverId] = true;

                    // 清理该接收端的进度条
                    setFileProgress(prev => {
                        const next = { ...prev };
                        delete next[`up-${msg.fileId}-${msg.receiverId}`];
                        return next;
                    });

                    // 检查是否所有接收端都已取消
                    const allCancelled = Object.keys(control.subChannels).every(
                        id => control.subCancelled[id] === true
                    );

                    if (allCancelled) {
                        log(t('All receivers cancelled, stopping transmission', '所有接收端都已取消，停止发送'));
                        // 移除所有事件监听器
                        Object.values(control.subChannels).forEach(channel => {
                            if (channel) channel.onbufferedamountlow = null;
                        });
                        // 清理控制对象
                        delete transferControlRef.current[`up-${msg.fileId}`];
                    }
                } else {
                    // 如果传输还没开始（还在 pending 阶段），处理取消请求
                    const pending = transferControlRef.current.pendingLargeFiles?.[msg.fileId];
                    if (pending) {
                        log(t('Receiver rejected large file transfer', '接收方已取消大文件传输请求') + `: ${getDisplayName(remoteId)}`);
                        cancelLargeFileRequest(msg.fileId, remoteId);
                    }
                }
            } else if (msg.type === 'file-done') {
                // 文件传输完成
                const transfer = incomingFilesRef.current[remoteId]?.[msg.fileId];
                if (transfer) {
                    log(t('File received: {{file}}', { file: transfer.meta.name }) + ` (${formatSize(transfer.meta.size)})`);

                    // 1. 验证哈希 (在创建 Blob 前，直接对 chunks 数组采样，极其节省内存)
                    let hashVerified = null;
                    if (transfer.meta.quickHash && transfer.chunks && transfer.chunks.length > 0) {
                        try {
                            const receivedHash = await calculateQuickHash(transfer.chunks);
                            
                            // 只有当双方都支持加密 API 时才进行结果比对
                            if (receivedHash === 'crypto_not_supported' || transfer.meta.quickHash === 'crypto_not_supported') {
                                hashVerified = null; // 标记为跳过
                                log(t('Integrity check skipped (environment limitation)') + `: ${transfer.meta.name}`);
                            } else {
                                hashVerified = receivedHash === transfer.meta.quickHash;
                                if (hashVerified) {
                                    log(t('Integrity check passed') + `: ${transfer.meta.name}`);
                                } else {
                                    log(t('Integrity check failed') + `: ${transfer.meta.name}`);
                                }
                            }
                        } catch (err) {
                            console.error('Hash verification failed:', err);
                        }
                    }

                    // 2. 关闭 writer (如果是流式写入磁盘)
                    if (transfer.writer) {
                        try {
                            await transfer.writer.close();
                            log(t('Streaming to disk enabled: {{file}}', { file: transfer.meta.name }));
                        } catch (err) {
                            console.error('Failed to close writer:', err);
                        }
                    }

                    // 3. 创建下载链接 (针对内存模式)
                    let fileUrl = null;
                    if (transfer.chunks && transfer.chunks.length > 0) {
                        try {
                            // 检查大文件限制 (通常浏览器对 Blob 有 2GB-4GB 限制)
                            if (transfer.meta.size > 2 * 1024 * 1024 * 1024) {
                                log(t('Large file detected ({{size}}). Memory limits may apply.', { size: formatSize(transfer.meta.size) }));
                            }
                            
                            const blob = new Blob(transfer.chunks, { type: transfer.meta.fileType });
                            fileUrl = URL.createObjectURL(blob);
                            blobUrlsRef.current.add(fileUrl);
                        } catch (err) {
                            console.error('Blob creation failed (likely out of memory):', err);
                            log(t('Failed to create download link for {{file}}: Out of memory', { file: transfer.meta.name }));
                        }
                    }

                    // 4. 添加到聊天记录
                    const fileMsg = {
                        id: transfer.meta.fileId, // 使用发送方传来的 fileId 作为消息 ID
                        type: 'file',
                        name: transfer.meta.name,
                        size: transfer.meta.size,
                        data: fileUrl, // 如果为 null，UI 会显示不可下载
                        mode: transfer.meta.mode || 'broadcast',
                        savedToDisk: !!transfer.writer,
                        hashVerified,
                        readers: transfer.meta.readers || [], // 如果发送方传了初始读者
                        roomMembers: transfer.meta.roomMembers || [] // 如果发送方传了成员列表
                    };
                    addChat({ from: remoteId, ...fileMsg });

                    // 无论当前是否在聊天窗口，因为文件已经接收到了
                    if (msg.fileId) {
                        sendReadReceipt(msg.fileId, remoteId, fileMsg.mode);
                    }

                    // 清理
                    delete incomingFilesRef.current[remoteId][msg.fileId];
                    delete transferControlRef.current[`down-${msg.fileId}`];
                    
                    // 确保大文件弹窗在传输完成时关闭（如果是流式写入）
                    if (transfer.writer) {
                        setShowLargeFileModal(current => 
                            (current && current.fileId === msg.fileId) ? null : current
                        );
                    }
                }
            } else if (msg.type === 'file-start') {
                await initFileReceive(remoteId, msg);
            } else if (Object.values(CALL_MESSAGE_TYPES).includes(msg.type) ||
                       msg.type === 'video-offer' || msg.type === 'video-answer') {
                // 处理通话相关信令（包括视频重新协商）
                handleCallSignal(msg.type, remoteId, msg);
            } else if (msg.type === 'nickname_update') {
                // 处理通过 DataChannel 实时收到的昵称更新
                const { nickname: newNick, from } = msg;
                if (from && newNick) {
                    setUserNicknames(prev => ({ ...prev, [from]: newNick }));
                    log(`User ${from} updated nickname via P2P: "${newNick}"`);
                }
            } else if (msg.type === 'read_receipt') {
                // 处理已读回执
                const { messageId, from } = msg;
                setChatHistory(prev => {
                    const messageIndex = prev.findIndex(m => m.id === messageId);
                    if (messageIndex === -1) return prev;

                    const message = prev[messageIndex];
                    const readers = message.readers || [];
                    
                    if (readers.includes(from)) return prev;

                    const newHistory = [...prev];
                    newHistory[messageIndex] = {
                        ...message,
                        readers: [...readers, from]
                    };

                    // 异步保存
                    setTimeout(() => saveChatHistory(newHistory, currentRoom), 0);
                    return newHistory;
                });
            } else {
                // Normal chat or other signaling
                if (!msg.mode) {
                    msg.mode = 'broadcast';
                }
                addChat({ from: remoteId, ...msg });
            }
        } catch {
            addChat({ from: remoteId, text: data, type: 'text', mode: 'broadcast' });
        }
    };

    const handleBinaryChunk = async (remoteId, chunk) => {
        const transfers = incomingFilesRef.current[remoteId];
        if (!transfers) return;

        // 找到第一个未完成的文件
        for (const fileId in transfers) {
            const transfer = transfers[fileId];

            // 检查是否已取消
            if (transferControlRef.current[`down-${fileId}`]?.cancelled) {
                if (transfer.writer) await transfer.writer.close();
                delete transfers[fileId];
                continue;
            }

            // 检查是否已暂停（暂停时数据继续接收但不显示进度更新）
            const isPaused = transferControlRef.current[`down-${fileId}`]?.paused;

            if (transfer.received < transfer.meta.size) {
                // 核心修复：先更新内存状态（计数和分片数组），确保同步
                // 这样可以避免 file-done 消息在 chunk 写入磁盘完成前到达导致哈希验证失败
                if (transfer.chunks) {
                    transfer.chunks.push(chunk);
                }
                transfer.received += chunk.byteLength;

                // 写入文件
                if (transfer.writer) {
                    // 现代 API: 流式写入 (直写磁盘)
                    // 注意：这里仍然 await 以保证磁盘写入完成，但内存状态已经更新
                    await transfer.writer.write(chunk);
                }

                // Update Progress (除非暂停)
                if (!isPaused) {
                    const now = Date.now();
                    const elapsed = (now - transfer.startTime) / 1000; // 秒
                    const percent = Math.round((transfer.received / transfer.meta.size) * 100);
                    const speed = elapsed > 0 ? transfer.received / elapsed : 0; // bytes/s
                    const remaining = speed > 0 ? (transfer.meta.size - transfer.received) / speed : 0; // 秒

                    // 每 100ms 更新一次（避免过于频繁）
                    if (now - transfer.lastUpdateTime > 100) {
                        transfer.lastUpdateTime = now;
                        setFileProgress(prev => {
                            const current = prev[`down-${fileId}`] || {};
                            return {
                                ...prev,
                                [`down-${fileId}`]: {
                                    ...current,
                                    name: transfer.meta.name,
                                    type: 'download',
                                    percent,
                                    speed: formatSpeed(speed),
                                    totalSize: formatSize(transfer.meta.size),
                                    received: formatSize(transfer.received),
                                    remaining: formatTime(remaining)
                                }
                            };
                        });
                    }
                }

                // Check completion
                if (transfer.received >= transfer.meta.size) {
                    // 文件接收完成，清除进度条
                    setFileProgress(prev => {
                        const next = { ...prev };
                        delete next[`down-${fileId}`];
                        return next;
                    });
                    // 等待 hash 验证
                    // 验证在 file-done 消息中处理
                }
                break;
            }
        }
    };

    const sendSignal = (type, to, payload) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type, to, payload }));
        }
    };

    // 发送 DataChannel 消息（用于通话信令等）
    // 参数格式与 WebSocket sendSignal 保持一致: (type, targetUserId, payload)
    const sendDataChannelMessage = (type, targetUserId, payload) => {
        const peer = peersRef.current[targetUserId];
        if (peer && peer.dc && peer.dc.readyState === 'open') {
            peer.dc.send(JSON.stringify({ type, ...payload }));
            return true;
        }
        return false;
    };

    // 音视频通话 Hook
    const {
        callStatus,
        remoteUser: callRemoteUser,
        isVideoEnabled,
        isAudioEnabled,
        isScreenSharing,
        remoteVideoEnabled,
        remoteAudioEnabled,
        localStream,
        remoteStream,
        startCall,
        acceptCall,
        rejectCall,
        endCall,
        toggleVideo,
        toggleAudio,
        startScreenShare,
        stopScreenShare,
        handleCallSignal,
        cleanupCall
    } = useVideoCall({
        peersRef,
        sendSignal: sendDataChannelMessage, // 通话信令通过 DataChannel 发送
        log,
        myId: myIdRef.current,
        getDisplayName
    });

    const sendReadReceipt = useCallback((messageId, fromUserId, mode) => {
        if (!messageId) return;
        
        const receipt = {
            type: 'read_receipt',
            messageId,
            mode,
            from: myIdRef.current // 明确发送者
        };

        if (mode === 'private') {
            const { dc } = peersRef.current[fromUserId] || {};
            if (dc && dc.readyState === 'open') {
                dc.send(JSON.stringify(receipt));
            }
        } else {
            // 广播已读回执，让房间内所有人知道我读了
            Object.keys(peersRef.current).forEach(id => {
                const { dc } = peersRef.current[id];
                if (dc && dc.readyState === 'open') {
                    dc.send(JSON.stringify(receipt));
                }
            });
        }
    }, [currentRoom]);

    const sendMessage = () => {
        // 检查是否有消息或文件要发送
        if (!message.trim() && pendingFiles.length === 0) return;

        const isPrivate = activeUser !== null;
        const messageId = (typeof crypto !== 'undefined' && crypto.randomUUID) 
            ? crypto.randomUUID() 
            : `msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
        const activePeers = Object.keys(peersRef.current).filter(id => {
            const { dc } = peersRef.current[id];
            return dc && dc.readyState === 'open';
        });

        // 发送文本消息
        if (message.trim()) {
            const msgObj = {
                id: messageId,
                text: message,
                type: 'text',
                mode: isPrivate ? 'private' : 'broadcast',
                readers: [],
                roomMembers: isPrivate ? [myIdRef.current, activeUser] : [...activePeers, myIdRef.current]
            };

            if (isPrivate) {
                // Private Chat - 检查用户是否在线
                const { dc } = peersRef.current[activeUser] || {};
                const status = connectionStatus[activeUser];

                if (!dc || dc.readyState !== 'open') {
                    if (status === 'connecting') {
                        alert(t('Trying to connect to') + getDisplayName(activeUser) + t('to establish connection, please wait...'));
                    } else {
                        alert(t('Cannot send message: ') + getDisplayName(activeUser) + t('is not connected.'));
                    }
                    return;
                }
                dc.send(JSON.stringify(msgObj));
                addChat({ from: 'Me', to: activeUser, ...msgObj });
            } else {
                // Global Chat
                const connectingPeers = Object.keys(connectionStatus).filter(id =>
                    connectionStatus[id] === 'connecting'
                );

                if (activePeers.length === 0) {
                    if (connectingPeers.length > 0) {
                        alert(t('Connecting with ') + connectingPeers.length + t(' users, please wait...'));
                    } else {
                        alert(t('No active connections. Please wait for other users to join.'));
                    }
                    return;
                }

                activePeers.forEach(id => {
                    peersRef.current[id].dc.send(JSON.stringify(msgObj));
                });
                addChat({ from: 'Me', ...msgObj });
            }
        }

        // 发送所有待发送的文件
        pendingFiles.forEach(file => {
            sendFile(file);
        });

        // 清空输入
        setMessage("");
        setPendingFiles([]);
    };

    const handlePaste = (e) => {
        const items = e.clipboardData.items;
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.kind === 'file') {
                const file = item.getAsFile();
                if (file) {
                    // 添加到待发送列表，而不是直接发送
                    setPendingFiles(prev => [...prev, file]);
                    e.preventDefault();
                }
            }
        }
    };

    // 添加文件选择处理
    const handleFileSelect = (files) => {
        if (Array.isArray(files)) {
            setPendingFiles(prev => [...prev, ...files]);
        } else {
            setPendingFiles(prev => [...prev, files]);
        }
    };

    // 移除待发送的文件
    const removePendingFile = (index) => {
        setPendingFiles(prev => prev.filter((_, i) => i !== index));
    };

    const getInitials = (name) => name ? name.substring(0, 2).toUpperCase() : '??';

    const saveNickname = () => {
        const trimmedNickname = nickname.trim();
        if (trimmedNickname) {
            // 1. 更新本地状态和 Ref
            setNickname(trimmedNickname);
            nicknameRef.current = trimmedNickname;
            
            // 2. 广播给所有在线用户 (通过 Signaling Server)
            Object.keys(peersRef.current).forEach(id => {
                sendSignal('nickname', id, { nickname: trimmedNickname });
            });
            
            // 3. 同时也通过 DataChannel 广播 (更实时，不依赖服务器转发速度)
            const nicknameMsg = JSON.stringify({
                type: 'nickname_update',
                nickname: trimmedNickname,
                from: myIdRef.current
            });
            
            Object.values(peersRef.current).forEach(peer => {
                if (peer.dc && peer.dc.readyState === 'open') {
                    peer.dc.send(nicknameMsg);
                }
            });

            setIsEditingNickname(false);
            log(`Nickname changed to "${trimmedNickname}"`);

            // 保存昵称到 localStorage
            localStorage.setItem('nickname', trimmedNickname);
        }
    };

    // 分享房间功能


    // 保存房间连接信息，用于分享功能
    const roomConnectionInfoRef = useRef({
        isPrivate: false,
        password: null
    });

    const handleShareRoom = () => {
        if (!currentRoom) {
            alert(t('There is no room to share'));
            return;
        }

        // 使用当前连接的实际房间信息，而不是当前的状态值
        const actualIsPrivate = roomConnectionInfoRef.current.isPrivate;
        const actualPassword = roomConnectionInfoRef.current.password;

        // 根据房间类型决定如何处理
        if (actualIsPrivate && actualPassword) {
            // 私有房间且有密码，直接生成分享链接
            const shareLink = generateHashShareLink(currentRoom, myIdRef.current, actualIsPrivate, actualPassword);
            navigator.clipboard.writeText(shareLink);
            alert(t('Share link copied to clipboard!'));
        } else if (actualIsPrivate && !actualPassword) {
            // 私有房间但没有密码，提示无法生成分享链接
            alert(t('Private room requires password to generate share link'));
        } else {
            // 公开房间，直接生成分享链接
            const shareLink = generateHashShareLink(currentRoom, myIdRef.current, false, null);
            navigator.clipboard.writeText(shareLink);
            alert(t('Share link copied to clipboard!'));
        }
    };



    // Filter chat history based on activeUser
    const filteredChatHistory = chatHistory.filter(msg => {
        if (activeUser === null) {
            // Global chat: show only broadcast messages
            return msg.mode === 'broadcast' || !msg.mode; // fallback for old messages without mode
        } else {
            // Private chat: show only private messages between me and activeUser
            return (
                msg.mode === 'private' && (
                    (msg.from === 'Me' && msg.to === activeUser) || // My private messages to activeUser
                    (msg.from === activeUser) // Private messages from activeUser to me
                )
            );
        }
    });

    const currentChatName = activeUser === null ? 'Global Chat' : activeUser;

    // 房间选择界面
    if (showRoomInput) {
        return (
            <RoomSelector
                roomInput={roomInput}
                rooms={rooms}
                isPrivate={isPrivate}
                onRoomInputChange={setRoomInput}
                onJoinRoom={joinRoom}
                onPrivateChange={setIsPrivate}
                shouldShowPasswordInput={shouldShowPasswordInput}
            />
        );
    }

    return (
        <div
            className="w-full h-screen bg-blue-50 relative"
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            {/* Drag & Drop Overlay */}
            {isDragging && (
                <div className="absolute inset-0 z-50 bg-blue-900/50 flex items-center justify-center backdrop-blur-sm border-4 border-dashed border-blue-500 m-4 rounded-xl pointer-events-none">
                    <div className="text-white text-xl font-medium flex flex-col items-center gap-4">
                        <div className="p-4 bg-blue-500/20 rounded-full">
                            <Upload className="w-16 h-16 text-blue-400" />
                        </div>
                        <span>{t('Release file to add to send list', '释放文件以添加到发送列表')}</span>
                    </div>
                </div>
            )}

            <div className="w-full h-full flex relative">
                {/* Left Side: User List */}
                <div className={cn(
                    "w-full md:w-56 lg:w-64 bg-white border-r flex flex-col transition-transform duration-300 z-20",
                    "md:translate-x-0 md:relative",
                    isSidebarOpen ? "translate-x-0 fixed inset-0" : "-translate-x-full fixed md:relative"
                )}>
                    <div className="px-3 sm:px-4 py-3 sm:py-4 border-b">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                <h2 className="font-semibold text-sm">
                                    {onlineUsers.size} {t('Online', '在线')}
                                </h2>
                            </div>
                            <button
                                className="md:hidden p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                                onClick={() => setIsSidebarOpen(false)}
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
                        {/* Global Chat Option */}
                        <div
                            key="global-chat"
                            className={cn(
                                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all cursor-pointer relative",
                                activeUser === null
                                    ? "bg-[#1e3a8a] text-white"
                                    : unreadCounts['__global__'] > 0
                                        ? "hover:bg-blue-100 text-blue-900 ring-2 ring-green-400 shadow-lg shadow-green-200/50"
                                        : "hover:bg-blue-100 text-blue-900"
                            )}
                            onClick={() => {
                                switchToUser(null);
                                setIsSidebarOpen(false);
                            }}
                        >
                            <div className={cn(
                                "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0",
                                activeUser === null
                                    ? "bg-white/10"
                                    : "bg-blue-100"
                            )}>
                                <Globe className={cn("w-5 h-5", activeUser === null ? "text-white" : "text-blue-600")} />
                            </div>
                            <div className="flex flex-col flex-1 min-w-0">
                                <span className="text-sm font-medium truncate">
                                    {t('Global Chat', '全局聊天')}
                                </span>
                                <span className={cn(
                                    "text-xs",
                                    activeUser === null ? "text-white/70" : "text-blue-500"
                                )}>
                                    {t('Everyone', '所有人')}
                                </span>
                            </div>
                            {unreadCounts['__global__'] > 0 && (
                                <div className="flex-shrink-0 bg-green-500 text-white text-xs font-semibold px-2 py-0.5 rounded-full min-w-[20px] text-center">
                                    {unreadCounts['__global__']}
                                </div>
                            )}
                        </div>

                        {/* Individual Users */}
                        {[...onlineUsers].map(user => {
                            if (user === myIdRef.current) return null; // Don't show myself in private chat list
                            const displayName = getDisplayName(user);
                            const connInfo = connectionStatus[user] || { status: 'connecting' };
                            const status = connInfo.status || 'connecting';
                            const networkType = connInfo.networkType; // 'lan' or 'wan'
                            const statusConfig = {
                                connecting: { color: '#f59e0b', text: t('Connecting') },
                                connected: { color: '#10b981', text: networkType === 'lan' ? `${t('🏠LAN', '🏠LAN')}` : `${t('🌐WAN', '🌐WAN')}` },
                                disconnected: { color: '#9ca3af', text: t('Offline') }
                            };
                            const currentStatus = statusConfig[status];

                            const unreadCount = unreadCounts[user] || 0;

                            return (
                                <div
                                    key={user}
                                    className={cn(
                                        "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all cursor-pointer relative",
                                        activeUser === user
                                            ? "bg-[#1e3a8a] text-white"
                                            : unreadCount > 0
                                                ? "hover:bg-blue-100 text-blue-900 ring-2 ring-green-400 shadow-lg shadow-green-200/50"
                                                : "hover:bg-blue-100 text-blue-900"
                                    )}
                                    onClick={() => {
                                        switchToUser(user);
                                        setIsSidebarOpen(false);
                                    }}
                                >
                                    <div className="relative flex-shrink-0">
                                        <div className={cn(
                                            "w-9 h-9 rounded-lg flex items-center justify-center font-semibold text-xs",
                                            activeUser === user
                                                ? "bg-white/10 text-white"
                                                : "bg-[#1e3a8a] text-white"
                                        )}>
                                            {getInitials(displayName)}
                                        </div>
                                        <div
                                            className={cn(
                                                "absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2",
                                                activeUser === user ? "border-[#1e3a8a]" : "border-white",
                                                status === 'connected' && "bg-green-500",
                                                status === 'connecting' && "bg-amber-500",
                                                status === 'disconnected' && "bg-blue-400"
                                            )}
                                        />
                                    </div>
                                    <div className="flex flex-col flex-1 min-w-0">
                                        <span className="text-sm font-medium truncate">
                                            {displayName}
                                        </span>
                                        <span className={cn(
                                            "text-xs",
                                            activeUser === user ? "text-white/70" : "text-blue-500"
                                        )}>
                                            {currentStatus.text}
                                        </span>
                                    </div>
                                    {unreadCount > 0 && (
                                        <div className="flex-shrink-0 bg-green-500 text-white text-xs font-semibold px-2 py-0.5 rounded-full min-w-[20px] text-center">
                                            {unreadCount}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Overlay for mobile sidebar */}
                {isSidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/20 z-10 md:hidden"
                        onClick={() => setIsSidebarOpen(false)}
                    />
                )}

                {/* Right Side: Chat */}
                <div className="flex-1 flex flex-col bg-white">
                    {/* Header */}
                    <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b flex items-center gap-2 sm:gap-3 bg-white">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="md:hidden -ml-2 h-9 w-9"
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                        >
                            <Menu className="w-5 h-5" />
                        </Button>
                        <div className="flex-1 min-w-0">
                            <h2 className="text-base font-semibold truncate">
                                {activeUser === null ? t('Global Chat', '全局聊天') : getDisplayName(activeUser)}
                            </h2>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <Badge variant="secondary" className="text-xs h-5 px-2">
                                    {currentRoom}
                                </Badge>
                                {nickname ? (
                                    <div className="flex items-center gap-1">
                                        <span className="text-xs text-muted-foreground">
                                            {nickname}
                                        </span>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-5 w-5 p-0 hover:bg-blue-100"
                                            onClick={() => setIsEditingNickname(true)}
                                        >
                                            <Edit2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                ) : (
                                    <Button
                                        onClick={() => setIsEditingNickname(true)}
                                        size="icon"
                                        variant="ghost"
                                        className="h-5 w-5 p-0 text-muted-foreground hover:text-foreground hover:bg-blue-100"
                                        title={t('设置昵称', '设置昵称')}
                                    >
                                        <Edit2 className="w-3 h-3" />
                                    </Button>
                                )}
                            </div>
                        </div>
                        {/* 只在全局聊天中显示语言切换按钮，私聊时不显示 */}
                        {activeUser === null && <LanguageSwitcher />}

                        {/* 分享按钮 */}
                        <Button
                            onClick={handleShareRoom}
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 shrink-0"
                            title={t('分享房间', '分享房间')}
                        >
                            <Share className="w-4 h-4" />
                        </Button>

                        {/* 通话按钮 - 仅在私聊时显示 */}
                        {activeUser !== null && connectionStatus[activeUser]?.status === 'connected' && (
                            <div className="flex gap-1 shrink-0">
                                <Button
                                    onClick={() => startCall(activeUser, false)}
                                    disabled={callStatus !== CALL_STATUS.IDLE}
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 w-8 p-0"
                                    title={t('语音通话', '语音通话')}
                                >
                                    <Phone className="w-4 h-4" />
                                </Button>
                                <Button
                                    onClick={() => startCall(activeUser, true)}
                                    disabled={callStatus !== CALL_STATUS.IDLE}
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 w-8 p-0"
                                    title={t('视频通话', '视频通话')}
                                >
                                    <Video className="w-4 h-4" />
                                </Button>
                            </div>
                        )}

                        <Button
                            onClick={handleClearHistory}
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 shrink-0"
                            title={t('清除聊天历史', '清除聊天历史')}
                        >
                            <Trash2 className="w-4 h-4" />
                        </Button>
                        <Button
                            onClick={() => {
                                // 清除本地存储的房间信息
                                localStorage.removeItem('lastRoom');
                                localStorage.removeItem('lastRoomIsPrivate');
                                localStorage.removeItem('lastRoomPassword');

                                // 清理现有连接
                                cleanupConnections();

                                // 重置房间相关信息
                                setCurrentRoom('');
                                setIsPrivate(false);
                                setCurrentRoomPassword(null);

                                // 清除URL中的roomkey参数，包括查询参数和hash部分
                                const url = new URL(window.location);
                                url.searchParams.delete('roomkey');

                                // 处理hash部分，如果hash中包含roomkey参数则清除
                                if (url.hash) {
                                    const hashValue = url.hash.substring(1); // 去掉#号
                                    if (hashValue.includes('roomkey=')) {
                                        // 直接清空整个hash，因为我们只关心roomkey参数
                                        url.hash = '';
                                    }
                                }
                                // 使用 replaceState 来更新URL而不触发页面刷新
                                window.history.replaceState({}, document.title, url.toString());

                                setShowRoomInput(true);
                                fetchRooms();
                            }}
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs shrink-0"
                        >
                            {t('Switch', '切换')}
                        </Button>
                    </div>
                    <div className="px-3 sm:px-4 py-2 text-xs flex items-center justify-start">
                        <RoomTimer roomCreatedAt={roomCreatedAt} />
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 sm:py-4 flex flex-col gap-3 sm:gap-4 bg-blue-50 relative" ref={chatBoxRef}>
                        {/* 大文件接收确认弹窗 */}
                        {showLargeFileModal && (
                            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
                                <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in duration-200">
                                    <div className="p-6">
                                        <div className="flex items-center gap-4 mb-4">
                                            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                                                <Download className="w-6 h-6" />
                                            </div>
                                            <h3 className="text-xl font-bold text-gray-900">{t('Large File Receive Request')}</h3>
                                        </div>
                                        
                                        <div className="space-y-3 bg-gray-50 p-4 rounded-xl border mb-6">
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-500">{t('Sender')}:</span>
                                                <span className="font-semibold text-gray-900">{showLargeFileModal.fromName || showLargeFileModal.from}</span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-500">{t('File Name')}:</span>
                                                <span className="font-semibold text-gray-900 truncate max-w-[200px]" title={showLargeFileModal.name}>
                                                    {showLargeFileModal.name}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-500">{t('File Size')}:</span>
                                                <span className="font-semibold text-gray-900">{formatSize(showLargeFileModal.size)}</span>
                                            </div>
                                        </div>
                                        
                                        <p className="text-sm text-gray-600 leading-relaxed mb-6">
                                            {t('This file is large. To ensure stability and save memory, it will be transmitted using "Streaming Direct Write to Disk" mode.')}
                                            {t('After agreeing, please select the local save location first.')}
                                        </p>
                                        
                                        <div className="flex gap-3">
                                            <Button 
                                                variant="outline" 
                                                className="flex-1 py-6 rounded-xl border-gray-200"
                                                onClick={handleRejectLargeFile}
                                            >
                                                {t('Reject')}
                                            </Button>
                                            <Button 
                                                className="flex-1 py-6 rounded-xl bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200"
                                                onClick={handleAcceptLargeFile}
                                            >
                                                {t('Select Location and Start Receiving')}
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        
                        {filteredChatHistory.map((c, i) => {
                            // 计算是否是第一条未读消息
                            const chatKey = activeUser === null ? '__global__' : activeUser;
                            const lastRead = lastReadTime[chatKey] || 0;
                            const isUnread = c.timestamp && c.timestamp > lastRead && c.from !== 'Me' && c.from !== myIdRef.current;

                            // 检查这是否是第一条未读消息（往前找第一个非自己发送的消息）
                            let isFirstUnread = false;
                            if (isUnread) {
                                // 往前找，看前面是否还有未读消息
                                let hasUnreadBefore = false;
                                for (let j = i - 1; j >= 0; j--) {
                                    const prev = filteredChatHistory[j];
                                    // 跳过自己发送的消息
                                    if (prev.from === 'Me' || prev.from === myIdRef.current) continue;
                                    // 找到一条非自己的消息，检查是否已读
                                    if (prev.timestamp && prev.timestamp > lastRead) {
                                        hasUnreadBefore = true;
                                    }
                                    break;
                                }
                                isFirstUnread = !hasUnreadBefore;
                            }

                            return (
                                <React.Fragment key={i}>
                                    {isFirstUnread && (
                                        <div ref={firstUnreadRef} className="flex items-center gap-3 my-2">
                                            <div className="flex-1 h-px bg-red-300"></div>
                                            <span className="text-xs font-medium text-red-500 px-2 py-1 bg-red-50 rounded-full">
                                                {t('Unread Messages')}
                                            </span>
                                            <div className="flex-1 h-px bg-red-300"></div>
                                        </div>
                                    )}
                                    <ChatMessage
                                        message={c}
                                        displayName={getDisplayName(c.from)}
                                        isMine={c.from === 'Me'}
                                        onImageClick={setPreviewImage}
                                        getDisplayName={getDisplayName}
                                        myId={myIdRef.current}
                                    />
                                </React.Fragment>
                            );
                        })}
                    </div>

                    {/* File Progress Bars */}
                    {Object.keys(fileProgress).length > 0 && (
                        <div className="px-4 py-3 border-t bg-white">
                            {Object.entries(fileProgress).map(([id, p]) => {
                                // 对于上传进度条，id格式是 up-{fileId}-{targetId}，需要提取 fileId 和 targetId
                                const isUpload = id.startsWith('up-');
                                const parts = id.split('-');
                                const fileId = isUpload ? parts.slice(0, 2).join('-') : id;
                                const targetId = isUpload && parts.length > 2 ? parts[2] : null;
                                const control = transferControlRef.current[fileId];
                                // 检查该目标是否暂停
                                const isPaused = p.type === 'upload' && targetId
                                    ? control?.subPaused[targetId]
                                    : control?.paused;

                                // 为单个进度条创建暂停/恢复函数
                                const handlePauseResume = () => {
                                    if (p.type === 'upload' && targetId) {
                                        // 上传：只暂停/恢复该目标
                                        if (control) {
                                            const channel = control.subChannels[targetId];
                                            if (control.subPaused[targetId]) {
                                                // 恢复
                                                control.subPaused[targetId] = false;
                                                // 通知该接收端恢复
                                                if (channel && channel.readyState === 'open') {
                                                    try {
                                                        channel.send(JSON.stringify({
                                                            type: 'resume-transfer-by-sender',
                                                            fileId: parts[1]
                                                        }));
                                                    } catch (e) {
                                                        console.error('Failed to send resume signal:', e);
                                                    }
                                                }
                                                // 主动触发该目标的 sendBatch
                                                const sendBatch = control.subSendBatch[targetId];
                                                if (sendBatch) sendBatch();
                                                log(t('Resumed sending to') + ` ${getDisplayName(targetId)}`);
                                            } else {
                                                // 暂停
                                                control.subPaused[targetId] = true;
                                                // 通知该接收端暂停
                                                if (channel && channel.readyState === 'open') {
                                                    try {
                                                        channel.send(JSON.stringify({
                                                            type: 'pause-transfer-by-sender',
                                                            fileId: parts[1]
                                                        }));
                                                    } catch (e) {
                                                        console.error('Failed to send pause signal:', e);
                                                    }
                                                }
                                                log(t('Paused sending to') + ` ${getDisplayName(targetId)}`);
                                            }
                                            // 强制更新
                                            setFileProgress(prev => ({...prev}));
                                        }
                                    } else {
                                        // 下载或全局暂停/恢复
                                        if (control) {
                                            if (isPaused) {
                                                control.resume();
                                                control.paused = false;
                                            } else {
                                                control.pause();
                                                control.paused = true;
                                            }
                                            setFileProgress(prev => ({...prev}));
                                        }
                                    }
                                };

                                // 为单个进度条创建取消函数
                                const handleCancel = () => {
                                    if (p.type === 'upload' && targetId) {
                                        // 上传：只取消该目标
                                        if (control) {
                                            control.subCancelled[targetId] = true;
                                            // 通知接收端
                                            const channel = control.subChannels[targetId];
                                            if (channel && channel.readyState === 'open') {
                                                try {
                                                    channel.send(JSON.stringify({
                                                        type: 'cancel-transfer',
                                                        fileId: parts[1]
                                                    }));
                                                } catch (e) {
                                                    console.error('Failed to send cancel signal:', e);
                                                }
                                            }
                                            // 删除该进度条
                                            setFileProgress(prev => {
                                                const next = { ...prev };
                                                delete next[id];
                                                return next;
                                            });
                                            log(t('Cancelled sending to') + ` ${getDisplayName(targetId)}`);

                                            // 检查是否所有目标都已取消
                                            const allCancelled = Object.keys(control.subChannels).every(
                                                id => control.subCancelled[id] === true
                                            );
                                            if (allCancelled) {
                                                log(t('All receivers cancelled'));
                                                delete transferControlRef.current[fileId];

                                                // 重置发送标志，允许发送新文件
                                                isSendingFileRef.current = false;

                                                // 继续处理队列中的其他文件
                                                if (fileQueueRef.current.length > 0) {
                                                    setTimeout(() => processFileQueue(), 100);
                                                }
                                            }
                                        } else {
                                            // 如果没有控制对象（可能是大文件等待阶段），尝试从 pendingLargeFiles 中取消
                                            const realFileId = parts[1];
                                            const pending = transferControlRef.current.pendingLargeFiles?.[realFileId];
                                            if (pending && pending.cancel) {
                                                pending.cancel(targetId);
                                            }
                                        }
                                    } else {
                                        // 下载或全局取消
                                        if (control) control.cancel();
                                    }
                                };

                                // 实时获取用户昵称
                                let displayProgress = p;
                                if (p.type === 'upload' && targetId) {
                                    // 发送端：显示接收者昵称
                                    displayProgress = { ...p, targetName: getDisplayName(targetId) };
                                } else if (p.type === 'download') {
                                    // 接收端：查找发送者并显示其昵称
                                    const downloadFileId = id.replace('down-', '');
                                    let senderId = null;
                                    // 在 incomingFilesRef 中查找这个 fileId 对应的 remoteId
                                    for (const [remoteId, files] of Object.entries(incomingFilesRef.current)) {
                                        if (files[downloadFileId]) {
                                            senderId = remoteId;
                                            break;
                                        }
                                    }
                                    if (senderId) {
                                        displayProgress = { ...p, fromName: getDisplayName(senderId) };
                                    }
                                }

                                return (
                                    <FileProgress
                                        key={id}
                                        id={id}
                                        progress={displayProgress}
                                        control={control}
                                        isPaused={isPaused}
                                        onPauseResume={handlePauseResume}
                                        onCancel={handleCancel}
                                    />
                                );
                            })}
                        </div>
                    )}

                    <MessageInput
                        message={message}
                        onMessageChange={setMessage}
                        onSendMessage={sendMessage}
                        onFileSelect={handleFileSelect}
                        onPaste={handlePaste}
                        isComposing={isComposing}
                        onCompositionStart={() => setIsComposing(true)}
                        onCompositionEnd={() => setIsComposing(false)}
                        pendingFiles={pendingFiles}
                        onRemoveFile={removePendingFile}
                    />
                </div>
            </div>

            {/* Image Preview Modal */}
            {previewImage && (
                <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4" onClick={() => setPreviewImage(null)}>
                    <img src={previewImage} alt="Preview" className="max-w-full max-h-full object-contain" />
                </div>
            )}

            {/* Nickname Edit Modal */}
            {isEditingNickname && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setIsEditingNickname(false)}>
                    <div className="bg-white rounded-lg p-6 max-w-sm w-full shadow-xl" onClick={(e) => e.stopPropagation()}>
                        <h3 className="text-lg font-semibold mb-4">{t('Set Your Nickname', '设置昵称')}</h3>
                        <div className="relative">
                            <Input
                                type="text"
                                value={nickname}
                                onChange={(e) => setNickname(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && saveNickname()}
                                placeholder={t('Enter your nickname...', '请输入昵称...')}
                                autoFocus
                                className="mb-4 pr-10"
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="absolute right-2 top-1/2 transform -translate-y-1/2 h-7 w-7 p-0"
                                onClick={() => {
                                    // 获取所有现有的昵称用于冲突检测
                                    const existingNicknames = [nickname, ...Object.values(userNicknames), ...Array.from(onlineUsers)];
                                    const newNickname = generateRandomNickname({
                                        existingNicknames: existingNicknames.filter(n => n && n.trim())
                                    });
                                    setNickname(newNickname);
                                }}
                                title={t('Generate Random Nickname', '生成随机昵称')}
                            >
                                <RefreshCw className="w-4 h-4" />
                            </Button>
                        </div>
                        <div className="flex gap-2 justify-end">
                            <Button
                                onClick={() => setIsEditingNickname(false)}
                                variant="outline"
                                size="sm"
                            >
                                {t('Cancel', '取消')}
                            </Button>
                            <Button onClick={saveNickname} size="sm">
                                {t('Save', '保存')}
                            </Button>
                        </div>
                    </div>
                </div>
            )}



            {/* 来电弹窗 */}
            <IncomingCallModal
                isOpen={callStatus === CALL_STATUS.INCOMING}
                callerName={callRemoteUser ? getDisplayName(callRemoteUser) : ''}
                isVideoCall={isVideoEnabled}
                onAccept={acceptCall}
                onReject={rejectCall}
            />

            {/* 呼叫中弹窗 */}
            <CallingModal
                isOpen={callStatus === CALL_STATUS.CALLING}
                calleeName={callRemoteUser ? getDisplayName(callRemoteUser) : ''}
                onCancel={endCall}
            />

            {/* 视频通话窗口 */}
            <VideoCallWindow
                isOpen={callStatus === CALL_STATUS.CONNECTED}
                localStream={localStream}
                remoteStream={remoteStream}
                remoteName={callRemoteUser ? getDisplayName(callRemoteUser) : ''}
                isVideoEnabled={isVideoEnabled}
                isAudioEnabled={isAudioEnabled}
                isScreenSharing={isScreenSharing}
                remoteVideoEnabled={remoteVideoEnabled}
                onEndCall={endCall}
                onToggleVideo={toggleVideo}
                onToggleAudio={toggleAudio}
                onStartScreenShare={startScreenShare}
                onStopScreenShare={stopScreenShare}
            />
        </div>
    );
}

export default function App() {
    return (
        <ErrorBoundary>
            <ChatApp />
        </ErrorBoundary>
    );
}
