import { useState, useEffect, useRef } from 'react';
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Badge } from './ui/badge'
import { Users, Lock, Loader2, Search } from 'lucide-react'
import { Checkbox } from './ui/checkbox'
import { PinInput } from './PinInput'
import { useRoomCheck } from '../hooks/useRoomCheck'
import { useTranslation } from 'react-i18next'
import LanguageSwitcher from './LanguageSwitcher'


/**
 * 房间选择组件
 */
export const RoomSelector = ({
    roomInput,
    rooms,
    isPrivate,
    onRoomInputChange,
    onJoinRoom,
    onPrivateChange,
    shouldShowPasswordInput
}) => {
    const { t } = useTranslation();
    const [checkingRoom, setCheckingRoom] = useState(false);
    const [showPinInput, setShowPinInput] = useState(false);
    const [showCreatePrivatePinInput, setShowCreatePrivatePinInput] = useState(false);
    const [pinError, setPinError] = useState('');
    const [checkingError, setCheckingError] = useState('');
    const [pinSuccess, setPinSuccess] = useState(false);
    // 新增搜索相关状态
    const [searchTerm, setSearchTerm] = useState('');
    
    // 过滤房间列表
    const filteredRooms = rooms.filter(room => 
        room.id.toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    // 高亮显示匹配的关键词
    const highlightMatch = (text, searchTerm) => {
        if (!searchTerm) return text;
        
        const parts = text.split(new RegExp(`(${searchTerm})`, 'gi'));
        return parts.map((part, index) => 
            part.toLowerCase() === searchTerm.toLowerCase() 
                ? <span key={index} className="text-red-500 font-semibold">{part}</span>
                : part
        );
    };
    
    const joinPinInputRef = useRef(null);
    const createPinInputRef = useRef(null);
    
    const { checkRoom, checking: isCheckingRoom } = useRoomCheck();
    
    // 监听 shouldShowPasswordInput prop 并设置显示密码输入框
    useEffect(() => {
        if (shouldShowPasswordInput && isPrivate && !showPinInput) {
            setShowPinInput(true);
        }
    }, [shouldShowPasswordInput, isPrivate, showPinInput]);
    
    // 监听密码验证失败事件
    useEffect(() => {
        const handlePasswordValidationFailed = (event) => {
            setPinError(event.detail.message || t('Password validation failed'));
            setPinSuccess(false);
            
            // 如果是加入私有房间失败，保持输入框可见并清空密码
            if (showPinInput && joinPinInputRef.current && typeof joinPinInputRef.current.clear === 'function') {
                joinPinInputRef.current.clear();
            }
            
            // 如果是创建私有房间失败，保持输入框可见并清空密码
            if (showCreatePrivatePinInput && createPinInputRef.current && typeof createPinInputRef.current.clear === 'function') {
                createPinInputRef.current.clear();
            }
        };
        
        window.addEventListener('passwordValidationFailed', handlePasswordValidationFailed);
        
        return () => {
            window.removeEventListener('passwordValidationFailed', handlePasswordValidationFailed);
        };
    }, [showPinInput, showCreatePrivatePinInput]);
    
    const handleJoinRoom = async (roomId) => {
        if (!roomId.trim()) return;
        
        // 如果是私有房间创建，需要输入密码
        if (isPrivate) {
            setShowCreatePrivatePinInput(true);
            return;
        }
        
        // 如果不是私有房间创建，先检查房间是否存在
        setCheckingRoom(true);
        setCheckingError('');
        
        try {
            const result = await checkRoom(roomId);
            
            if (result.error) {
                setCheckingError(t('An error occurred while checking the room. Please try again later'));
                setCheckingRoom(false);
                return;
            }
            
            // 房间不存在
            // if (!result.exists) {
            //     setCheckingError('房间不存在');
            //     setCheckingRoom(false);
            //     return;
            // }
            
            // 房间存在但为私有房间，显示密码输入
            if (result.isPrivate) {
                // 设置当前要加入的房间ID，用于密码验证后加入正确的房间
                onRoomInputChange(roomId);
                // 设置房间为私有类型，以便joinRoom函数能正确处理
                onPrivateChange(true);
                setShowPinInput(true);
                setCheckingRoom(false);
                return;
            }
            
            // 公开房间，直接加入
            onJoinRoom(roomId);
        } catch (error) {
            setCheckingError(t('An error occurred while checking the room'));
            console.error('Error in handleJoinRoom:', error);
        } finally {
            setCheckingRoom(false);
        }
    };
    
    // 从分享链接加入房间（不检查房间是否存在）
    const handleJoinSharedRoom = (roomId, isPrivate, password = null) => {
        if (!roomId.trim()) return;
        
        // 设置房间信息
        onRoomInputChange(roomId);
        onPrivateChange(isPrivate);
        
        if (isPrivate && password) {
            // 如果是私有房间且提供了密码，直接尝试加入
            onJoinRoom(roomId, password);
        } else if (isPrivate && !password) {
            // 如果是私有房间但没有密码，显示密码输入界面
            setShowPinInput(true);
        } else {
            // 公开房间，直接加入
            onJoinRoom(roomId);
        }
    };
    
    const handlePinComplete = (pin) => {
        if (pin.length === 4 && !isNaN(pin) && /^\d+$/.test(pin)) {
            // 验证密码格式正确，传递密码给 joinRoom 函数
            onJoinRoom(roomInput, pin);
            setPinError('');
            // 不立即设置成功状态，等待后端验证结果
        } else {
            setPinError(t('Invalid PIN format'));
        }
    };
    
    const handleCreatePrivatePinComplete = (pin) => {
        if (pin.length === 4 && !isNaN(pin) && /^\d+$/.test(pin)) {
            // 验证密码格式正确，传递密码给 joinRoom 函数
            onJoinRoom(roomInput, pin);
            setPinError('');
            // 不立即设置成功状态，等待后端验证结果
        } else {
            setPinError(t('Invalid PIN format'));
        }
    };
    
    const handleCancelPin = () => {
        setShowPinInput(false);
        setShowCreatePrivatePinInput(false);
        setPinError('');
        setPinSuccess(false);
    };
    
    const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
            if (showPinInput || showCreatePrivatePinInput) {
                // 如果显示密码输入框，不执行操作，等待密码输入完成
                return;
            }
            handleJoinRoom(roomInput);
        }
    };
    
    // 如果正在显示创建私有房间的密码输入界面
    if (showCreatePrivatePinInput) {
        return (
            <div className="min-h-screen bg-blue-50 p-4 flex flex-col items-center justify-center">
                <div className="text-center mb-6 -mt-24">
                    <h1 className="text-3xl font-bold mb-3">
                        {t('PeerLink', 'PeerLink')}
                    </h1>
                </div>
                <div className="bg-white rounded-lg p-6 sm:p-8 max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg xl:max-w-2xl w-full shadow-lg border">
                    <div className="mb-6 text-center">
                        <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
                            <Lock className="w-6 h-6 text-blue-600" />
                        </div>
                        <div className="text-lg font-semibold text-gray-700 mb-2">
                            {t('Room ID: ', '房间ID: ')}<span className="text-[#1e3a8a]">{roomInput}</span>
                        </div>
                        <h2 className="text-2xl font-bold mb-3">
                            {t('Set Room Password', '设置房间密码')}
                        </h2>
                        <p className="text-gray-600 text-lg mb-4">
                            {t('Please enter a 4-digit PIN to create a private room', '请输入4位数字PIN码创建私密房间')}
                        </p>
                    </div>
                    
                    <div className="mb-8">
                        <PinInput 
                            ref={createPinInputRef}
                            length={4}
                            onComplete={handleCreatePrivatePinComplete}
                            error={!!pinError}
                            success={pinSuccess}
                        />
                        {pinError && (
                            <p className="text-red-500 text-sm mt-2 text-center">{pinError}</p>
                        )}
                    </div>
                    
                    <div className="flex gap-3">
                        <Button 
                            onClick={handleCancelPin}
                            className="flex-1 h-12 text-lg bg-[#1e3a8a] hover:bg-[#1e3a8a]/90 text-white"
                            variant="default"
                        >
                            {t('Cancel', '取消')}
                        </Button>
                    </div>
                </div>
            </div>
        );
    }
    
    // 如果正在显示加入私有房间的密码输入界面
    if (showPinInput) {
        return (
            <div className="min-h-screen bg-blue-50 p-4 flex flex-col items-center justify-center">
                <div className="text-center mb-6 -mt-24">
                    <h1 className="text-3xl font-bold mb-3">
                        {t('PeerLink', 'PeerLink')}
                    </h1>
                </div>
                <div className="bg-white rounded-lg p-6 sm:p-8 max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg xl:max-w-2xl w-full shadow-lg border">
                    <div className="mb-6 text-center">
                        <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
                            <Lock className="w-6 h-6 text-blue-600" />
                        </div>
                        <div className="text-lg font-semibold text-gray-700 mb-2">
                            {t('Room ID: ', '房间ID: ')}<span className="text-[#1e3a8a]">{roomInput}</span>
                        </div>
                        <h2 className="text-2xl font-bold mb-3">
                            {t('Enter Room Password', '输入房间密码')}
                        </h2>
                        <p className="text-gray-600 text-lg mb-4">
                            {t('Please enter a 4-digit PIN to join the private room', '请输入4位数字PIN码加入私密房间')}
                        </p>
                    </div>
                    
                    <div className="mb-8">
                        <PinInput 
                            ref={joinPinInputRef}
                            length={4}
                            onComplete={handlePinComplete}
                            error={!!pinError}
                            success={pinSuccess}
                        />
                        {pinError && (
                            <p className="text-red-500 text-sm mt-2 text-center">{pinError}</p>
                        )}
                    </div>
                    
                    <div className="flex gap-3">
                        <Button 
                            onClick={handleCancelPin}
                            className="flex-1 h-12 text-lg bg-[#1e3a8a] hover:bg-[#1e3a8a]/90 text-white"
                            variant="default"
                        >
                            {t('Cancel', '取消')}
                        </Button>
                    </div>
                </div>
            </div>
        );
    }
    
    return (
        <div className="min-h-screen bg-blue-50 p-4 flex flex-col items-center justify-center">
            <div className="flex flex-col items-center -mt-32">
                <div className="text-center mb-6 px-4">
                    <h1 className="text-3xl font-bold mb-3 text-gray-800">
                        {t('PeerLink', 'PeerLink')}
                    </h1>
                    <p className="text-gray-600 text-base max-w-2xl mx-auto">
                        {t('Based on WebRTC decentralized instant messaging platform, integrating end-to-end encrypted chat, audio and video calls, screen sharing and high-speed file direct transmission. All communications are point-to-point encrypted transmission between users, no cloud data retention, rooms are automatically destroyed after sessions end, ensuring user privacy and security from the architectural level.', '基于 WebRTC 的去中心化即时通讯平台，集成端到端加密聊天、音视频通话、屏幕共享与文件直传。所有通信均在用户之间点对点加密传输，没有云端数据留存，会话结束后自动销毁房间，从架构层面保障用户隐私与安全。')}
                    </p>
                </div>
                <div className="bg-white rounded-lg p-6 sm:p-8 max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg xl:max-w-2xl w-full shadow-lg border">
                    <div className="mb-6 flex justify-between items-start">
                        <div>
                            <p className="text-gray-600 text-lg">
                                {t('Enter room ID or select an existing room', '输入房间ID或选择已有房间')}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <LanguageSwitcher />
                            
                        </div>
                    </div>
                    
                    {/* 房间号输入框 */}
                    <div className="space-y-3 mb-4">
                        <Input
                            type="text" 
                            value={roomInput}
                            onChange={(e) => onRoomInputChange(e.target.value)}
                            onKeyPress={handleKeyPress}
                            placeholder={t('Enter room ID...', '输入房间ID...')}
                            className="h-12 text-lg"
                            disabled={checkingRoom}
                        />
                        
                        {/* 私有房间选项 */}
                        <div className="flex items-center space-x-2">
                            <Checkbox 
                                id="private" 
                                checked={isPrivate}
                                onCheckedChange={onPrivateChange}
                                disabled={checkingRoom}
                            />
                            <label
                                htmlFor="private"
                                className="text-base font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex items-center gap-1.5"
                            >
                                <Lock className="w-3.5 h-3.5" />
                                {t('Create Private Room', '创建私密房间')}
                            </label>
                        </div>
                        
                        {/* 检查房间状态 */}
                        {checkingRoom && (
                            <div className="flex items-center gap-2 text-blue-600 text-sm mt-2">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>{t('Check the room...', '检查房间...')}</span>
                            </div>
                        )}
                        
                        {checkingError && (
                            <p className="text-red-500 text-sm mt-2">{checkingError}</p>
                        )}
                    </div>
                    
                    {/* 加入按钮 */}
                    <Button 
                        onClick={() => handleJoinRoom(roomInput)}
                        className="w-full mb-6 h-12 text-lg bg-[#1e3a8a] hover:bg-[#1e3a8a]/90"
                        size="default"
                        disabled={checkingRoom || !roomInput.trim()}
                    >
                        {checkingRoom ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                {t('Check the room...', '检查房间...')}
                            </>
                        ) : (
                            t('Join/Create Room', '加入/创建房间')
                        )}
                    </Button>
                    
                    {/* 已有房间列表 */}
                    <div className="flex-1 min-h-[200px]">
                        <div className="relative my-6">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-gray-200"></div>
                            </div>
                            <div className="relative flex justify-center text-sm">
                                <span className="px-3 bg-white text-gray-500">
                                    {t('Or Select Room', '或选择房间')}
                                </span>
                            </div>
                        </div>
                        
                        {/* 搜索框 */}
                        <div className="mb-4 relative">
                            <Input
                                type="text"
                                placeholder={t('Search rooms by name...', '按名称搜索房间...')}
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                }}
                                className="pl-10 h-10"
                            />
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                        </div>
                        
                        <div id="room-list-section">
                            {(rooms.length > 0 || searchTerm) ? (
                                <div className="max-h-60 overflow-y-auto space-y-2">
                                    {filteredRooms.length > 0 ? (
                                        filteredRooms.map(room => {
                                            return (
                                                <div 
                                                    key={room.id}
                                                    onClick={() => handleJoinRoom(room.id)}
                                                    className="p-4 rounded-lg cursor-pointer transition-colors hover:bg-blue-50 border flex items-center justify-between"
                                                >
                                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                                        <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 bg-[#1e3a8a] text-white">
                                                            <Users className="w-5 h-5" />
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <div className="flex items-center gap-2 mb-0.5">
                                                                <span className="font-semibold text-sm truncate">
                                                                    {highlightMatch(room.id, searchTerm)}
                                                                </span>
                                                                {room.isPrivate && (
                                                                    <Lock className="w-3 h-3 text-gray-500" />
                                                                )}
                                                            </div>
                                                            <div className="text-[11px] text-gray-500">
                                                                {new Date(room.createdAt).toLocaleTimeString()}
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <Badge variant="secondary" className="text-xs flex items-center gap-1">
                                                        {room.clientCount}
                                                    </Badge>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="text-center py-8 text-gray-500">
                                            {searchTerm ? t('No rooms found matching your search.', '未找到匹配搜索的房间。') : t('No rooms available.', '暂无可用房间。')}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="text-center py-8 text-gray-500">
                                    {t('No rooms available.', '暂无可用房间。')}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};