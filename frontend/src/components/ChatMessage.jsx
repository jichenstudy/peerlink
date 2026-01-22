import React, { useState, useRef, useEffect } from 'react';
import { Download, FileText, Check, CheckCircle2, Copy, Play, Music, Video as VideoIcon, AlertTriangle, Users } from 'lucide-react';
import { cn } from '../utils/cnUtils';
import { formatSize } from '../utils/formatters';
import { isImageFile, isVideoFile, isAudioFile } from '../utils/fileUtils';
import { Button } from './ui/button';
import { useTranslation } from 'react-i18next';

/**
 * ChatMessage 组件
 * 显示单条聊天消息，支持文本和文件
 * 
 * @param {Object} props
 * @param {Object} props.message - 消息对象 { from, type, text, data, name, savedToDisk }
 * @param {string} props.displayName - 显示的用户名
 * @param {boolean} props.isMine - 是否是自己的消息
 * @param {Function} props.onImageClick - 图片点击回调
 */
export default function ChatMessage({ message, displayName, isMine, onImageClick, getDisplayName, myId }) {
    const { t } = useTranslation();
    const c = message;
    const [showReaders, setShowReaders] = useState(false);
    const [popoverDirection, setPopoverDirection] = useState('up'); // 'up' or 'down'
    const popoverRef = useRef(null);
    const triggerRef = useRef(null);

    // 点击外部关闭弹窗
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (popoverRef.current && !popoverRef.current.contains(event.target)) {
                setShowReaders(false);
            }
        };
        if (showReaders) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showReaders]);

    // 智能定位逻辑：检测上方空间
    const toggleReaders = (e) => {
        if (!showReaders) {
            const rect = e.currentTarget.getBoundingClientRect();
            // 如果按钮距离顶部小于 250px (弹窗预估高度)，则向下弹出
            if (rect.top < 250) {
                setPopoverDirection('down');
            } else {
                setPopoverDirection('up');
            }
        }
        setShowReaders(!showReaders);
    };

    const getReadStatus = () => {
        if (!isMine) return null;
        if (!c.id) return null; // 老消息没有 ID 不显示状态
        if (c.type !== 'text') return null; // 移除文件消息的已读未读显示

        // 过滤掉自己（无论是 'Me' 还是真实的 myId）来计算显示数值
        const readers = (c.readers || []).filter(id => id !== 'Me' && id !== myId);
        const roomMembers = (c.roomMembers || []).filter(id => id !== 'Me' && id !== myId);

        if (c.mode === 'private') {
            const isRead = readers.length > 0;
            return (
                <span className={cn("text-[10px] whitespace-nowrap self-end mb-1", isRead ? "text-blue-500 font-medium" : "text-gray-400")}>
                    {isRead ? t('Read') : t('Unread')}
                </span>
            );
        } else {
            // 群聊逻辑
            const totalToRead = roomMembers.length;
            const readCount = readers.length;

            if (totalToRead <= 0) return null;

            const isAllRead = readCount >= totalToRead;

            return (
                <div className="relative inline-block self-end mb-1">
                    <button 
                        ref={triggerRef}
                        onClick={toggleReaders}
                        className={cn(
                            "text-[10px] whitespace-nowrap hover:underline focus:outline-none transition-colors",
                            isAllRead ? "text-blue-500 font-medium" : "text-orange-500"
                        )}
                    >
                        {isAllRead ? t('All Read') : t('Unread {{count}} people').replace('{{count}}', totalToRead - readCount)}
                    </button>

                    {showReaders && (
                        <div 
                            ref={popoverRef}
                            className={cn(
                                "absolute w-48 bg-white border rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in duration-200",
                                isMine ? "right-0" : "left-0", // 右侧消息右对齐向左开，左侧消息左对齐向右开
                                popoverDirection === 'up' 
                                    ? "bottom-full mb-2 slide-in-from-bottom-2" 
                                    : "top-full mt-2 slide-in-from-top-2"
                            )}
                        >
                            <div className="px-3 py-2 bg-gray-50 border-b flex items-center justify-between">
                                <span className="text-xs font-semibold text-gray-700">{t('Message Info')}</span>
                                <Users className="w-3 h-3 text-gray-400" />
                            </div>
                            <div className="max-h-60 overflow-y-auto p-2 flex flex-col gap-2">
                                <div className="space-y-1">
                                    <div className="text-[10px] font-bold text-blue-600 px-1 uppercase tracking-wider">{t('Read')} ({readCount})</div>
                                    {readers.length > 0 ? readers.map(id => (
                                        <div key={id} className="text-[11px] px-2 py-1 bg-blue-50 text-blue-700 rounded-md truncate">
                                            {getDisplayName ? getDisplayName(id) : id}
                                        </div>
                                    )) : <div className="text-[10px] text-gray-400 px-2 italic">{t('None')}</div>}
                                </div>
                                <div className="space-y-1 mt-1">
                                    <div className="text-[10px] font-bold text-orange-600 px-1 uppercase tracking-wider">{t('Unread')} ({totalToRead - readCount})</div>
                                    {roomMembers.filter(id => !readers.includes(id)).length > 0 ? 
                                        roomMembers.filter(id => !readers.includes(id)).map(id => (
                                        <div key={id} className="text-[11px] px-2 py-1 bg-orange-50 text-orange-700 rounded-md truncate">
                                            {getDisplayName ? getDisplayName(id) : id}
                                        </div>
                                    )) : <div className="text-[10px] text-gray-400 px-2 italic">{t('None')}</div>}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            );
        }
    };
    
    const renderTextWithEmojis = (text) => {
        // 先处理换行符，然后处理表情
        const textWithLineBreaks = text.replace(/\n/g, '\nBREAK\n');
        // 匹配 [数字] 格式的表情码
        const parts = textWithLineBreaks.split(/(\[\d+\]|\nBREAK\n)/g);
        
        return parts.map((part, index) => {
            if (part.match(/^\[\d+\]$/)) {
                // 提取数字部分
                const emojiIndex = part.slice(1, -1);
                // 使用 local assets 路径
                const emojiSrc = new URL(`../assets/emoji/${emojiIndex}.gif`, import.meta.url).href;
                return (
                    <img
                        key={index}
                        src={emojiSrc}
                        alt={`表情 ${emojiIndex}`}
                        className="inline-block w-6 h-6 align-middle mx-0.5"
                        onError={(e) => {
                            e.target.style.display = 'none';
                        }}
                    />
                );
            } else if (part === '\nBREAK\n') {
                // 处理换行
                return <br key={index} />;
            }
            return part;
        });
    };
    
    const renderContent = () => {
        if (c.type === 'text') {
            return renderTextWithEmojis(c.text);
        }
        
        // 文件消息 (已保存到本地)
        if (c.savedToDisk || c.data === 'file-saved-to-disk') {
            return (
                <div className="flex items-start gap-2 p-3 bg-green-50 border border-green-200 rounded-lg max-w-full">
                    <Check className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                        <div className="font-medium text-green-900 truncate" title={c.name}>{c.name}</div>
                        <div className="text-[11px] text-green-700 mt-1 flex items-center gap-1.5">
                            {c.size && <span>({formatSize(c.size)})</span>}
                            {c.hashVerified && <CheckCircle2 className="w-3 h-3 text-green-600" />}
                            <span>{t('File saved to your local directory')}</span>
                        </div>
                    </div>
                </div>
            );
        }
        
        if (!c.data) {
            return (
                <div className="flex items-start gap-2 p-3 bg-white/10 rounded-lg">
                    <FileText className="w-5 h-5 mt-0.5" />
                    <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{c.name}</div>
                        <div className="text-[11px] opacity-60 mt-1 flex items-center gap-1.5">
                            {c.size && <span>({formatSize(c.size)})</span>}
                            {c.expired && (
                                <span>{t('File expired (history)')}</span>
                            )}
                        </div>
                    </div>
                </div>
            );
        }

        const isImage = isImageFile(c.name, c.fileType);
        const isVideo = isVideoFile(c.name, c.fileType);
        const isAudio = isAudioFile(c.name, c.fileType);
        
        if (isImage) {
            return (
                <div className="flex flex-col gap-2 max-w-full">
                    <img 
                        src={c.data} 
                        alt={c.name} 
                        className="max-w-full max-h-60 sm:max-h-80 w-auto object-contain rounded-lg cursor-zoom-in hover:opacity-90 transition-opacity"
                        onClick={() => onImageClick && onImageClick(c.data)}
                    />
                    <div className="flex items-center gap-1.5 text-[11px] opacity-70 px-1">
                        {c.size && <span>({formatSize(c.size)})</span>}
                        {c.hashVerified && <CheckCircle2 className="w-3 h-3 text-green-500" title={t('Integrity check passed')} />}
                        {c.hashVerified === false && c.data && !isMine && <AlertTriangle className="w-3 h-3 text-yellow-500" title={t('Integrity check failed')} />}
                        <span className="font-light">{t('Valid for this session, please download in time')}</span>
                    </div>
                </div>
            );
        }

        if (isVideo) {
            return (
                <div className="flex flex-col gap-2 min-w-[240px] max-w-full">
                    <video 
                        src={c.data} 
                        controls 
                        className="w-full max-h-80 rounded-lg bg-black/20"
                    />
                    <div className="flex items-center gap-1.5 text-[11px] opacity-70 px-1">
                        {c.size && <span>({formatSize(c.size)})</span>}
                        {c.hashVerified && <CheckCircle2 className="w-3 h-3 text-green-500" title={t('Integrity check passed')} />}
                        {c.hashVerified === false && c.data && !isMine && <AlertTriangle className="w-3 h-3 text-yellow-500" title={t('Integrity check failed')} />}
                        <span className="font-light">{t('Valid for this session, please download in time')}</span>
                    </div>
                </div>
            );
        }

        if (isAudio) {
            return (
                <div className="flex flex-col gap-2 min-w-[240px] max-w-full">
                    <audio 
                        src={c.data} 
                        controls 
                        className="w-full h-10"
                    />
                    <div className="flex items-center gap-1.5 text-[11px] opacity-70 px-1">
                        {c.size && <span>({formatSize(c.size)})</span>}
                        {c.hashVerified && <CheckCircle2 className="w-3 h-3 text-green-500" title={t('Integrity check passed')} />}
                        {c.hashVerified === false && c.data && !isMine && <AlertTriangle className="w-3 h-3 text-yellow-500" title={t('Integrity check failed')} />}
                        <span className="font-light">{t('Valid for this session, please download in time')}</span>
                    </div>
                </div>
            );
        }
        
        // 其他文件（可下载）
        return (
            <a 
                href={c.data} 
                download={c.name} 
                className="flex flex-col gap-2 p-3 bg-white/10 hover:bg-white/20 rounded-lg transition-colors group min-w-0"
            >
                <div className="flex items-center gap-2.5">
                    <FileText className="w-5 h-5 flex-shrink-0" />
                    <span className="flex-1 font-medium truncate">{c.name}</span>
                    <Download className="w-4 h-4 opacity-70 group-hover:opacity-100 flex-shrink-0" />
                </div>
                <div className="flex items-center gap-1.5 text-[11px] opacity-70">
                    {c.size && <span>({formatSize(c.size)})</span>}
                    {c.hashVerified && <CheckCircle2 className="w-3 h-3 text-green-500" title={t('Integrity check passed')} />}
                    {c.hashVerified === false && c.data && !isMine && <AlertTriangle className="w-3 h-3 text-yellow-500" title={t('Integrity check failed')} />}
                    <span className="font-light">{t('Valid for this session, please download in time')}</span>
                </div>
            </a>
        );
    };
    
    const [copied, setCopied] = useState(false);
    
    const handleCopy = async () => {
        try {
            if (c.type === 'text') {
                // 复制文本
                await navigator.clipboard.writeText(c.text);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } else if (c.type === 'file' && c.data) {
                // 判断是否是图片
                const isImage = /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)$/i.test(c.name);
                
                if (isImage) {
                    // 复制图片
                    const response = await fetch(c.data);
                    const blob = await response.blob();
                    await navigator.clipboard.write([
                        new ClipboardItem({ [blob.type]: blob })
                    ]);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                } else {
                    // 复制文件名
                    await navigator.clipboard.writeText(c.name);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                }
            }
        } catch (err) {
            console.error('Failed to copy:', err);
            // 如果复制失败，尝试复制文本内容作为后备
            try {
                const textContent = c.type === 'text' ? c.text : c.name;
                await navigator.clipboard.writeText(textContent);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } catch (e) {
                console.error('Fallback copy also failed:', e);
            }
        }
    };
    
    return (
        <div className={cn(
            "flex message-slide-in group gap-2.5",
            isMine ? "self-end flex-row-reverse max-w-[85%] sm:max-w-[75%]" : "self-start max-w-[85%] sm:max-w-[75%]"
        )}>
            <div className={cn(
                "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-semibold text-xs mt-0.5 shadow-sm",
                isMine ? "bg-blue-100 text-blue-700" : "bg-gray-200 text-gray-700"
            )}>
                {(displayName || 'Me').substring(0, 2).toUpperCase()}
            </div>
            
            <div className={cn(
                "flex flex-col gap-1 min-w-0",
                isMine ? "items-end" : "items-start"
            )}>
                {!isMine && (
                    <span className="text-xs font-medium text-gray-600 px-3">
                        {displayName}
                    </span>
                )}
                
                <div className={cn(
                    "flex items-end gap-2 max-w-full relative",
                    isMine ? "flex-row-reverse" : "flex-row"
                )}>
                    <div className="relative max-w-full">
                        <div className={cn(
                            "px-4 py-2.5 text-[15px] leading-relaxed break-words whitespace-pre-wrap",
                            "max-w-full overflow-hidden",
                            isMine 
                                ? "bg-blue-600 text-white rounded-2xl rounded-tr-md" 
                                : "bg-white text-gray-900 rounded-2xl rounded-tl-md border shadow-sm"
                        )}
                        style={{ wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                        >
                            {renderContent()}
                        </div>
                        <Button
                            onClick={handleCopy}
                            variant="ghost"
                            size="icon"
                            className={cn(
                                "absolute -top-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity",
                                isMine ? "right-full mr-1" : "left-full ml-1"
                            )}
                            title={t('Copy')}
                        >
                            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        </Button>
                    </div>
                    {getReadStatus()}
                </div>
                
                <div className="flex items-center gap-2 px-3">
                    <span className="text-[11px] text-gray-500">
                        {new Date(c.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                </div>
            </div>
        </div>
    );
}
