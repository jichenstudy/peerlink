import { useState, useRef, useCallback } from 'react';
import { formatSize, formatSpeed, formatTime } from '../utils/formatters';
import { isImageFile, isModernFileAPISupported, calculateQuickHash } from '../utils/fileUtils';

/**
 * useFileTransfer Hook
 * 管理文件传输的发送和接收逻辑
 * 
 * @param {Object} params
 * @param {Function} params.log - 日志函数
 * @param {Function} params.addChat - 添加聊天消息函数
 * @param {Object} params.peersRef - peers 引用
 * @param {string} params.myId - 当前用户 ID
 * @param {Function} params.getDisplayName - 获取显示名称函数
 * @param {Object} params.blobUrlsRef - Blob URLs 引用，用于清理
 * @param {string|null} params.activeUser - 当前私聊用户 ID（null 表示广播）
 * @returns {Object} 文件传输相关的状态和方法
 */
export function useFileTransfer({ log, addChat, peersRef, myId, getDisplayName, blobUrlsRef, activeUser, t }) {
    const [fileProgress, setFileProgress] = useState({});
    
    const transferControlRef = useRef({});
    const incomingFilesRef = useRef({});
    const fileQueueRef = useRef([]);
    const isSendingFileRef = useRef(false);
    
    const sendFileToChannel = useCallback((dc, file, fileId, targetId, fileName, totalChunks, chunkSize, targetName, fileType, isPrivate, quickHash) => {
        return new Promise(async (resolve, reject) => {
            let offset = 0;
            const startTime = Date.now();
            let lastTime = startTime;
            
            const ctrl = transferControlRef.current[`up-${fileId}`];
            if (!ctrl) {
                console.warn(`⚠️ [sendFileToChannel] 无法开始: 未找到控制对象 up-${fileId}`);
                resolve(false); return;
            }

            // 1. 发送元数据 (file-start)
            try {
                const hashToUse = quickHash || await calculateQuickHash(file);
                const meta = {
                    type: 'file-start',
                    fileId,
                    name: fileName,
                    size: file.size,
                    fileType: fileType,
                    mode: isPrivate ? 'private' : 'broadcast',
                    totalChunks,
                    quickHash: hashToUse
                };
                
                if (dc.readyState === 'open') {
                    dc.send(JSON.stringify(meta));
                } else {
                    throw new Error('DataChannel not open');
                }
            } catch (err) {
                console.error('❌ [sendFileToChannel] 发送元数据失败:', err);
                reject(err);
                return;
            }
            
            // 2. 初始化进度条
            setFileProgress(prev => ({
                ...prev,
                [`up-${fileId}-${targetId}`]: {
                    type: 'upload',
                    name: fileName,
                    totalSize: formatSize(file.size),
                    sent: formatSize(0),
                    percent: 0,
                    speed: '0 B/s',
                    remaining: '...',
                    targetName: targetName
                }
            }));
            
            let chunkCount = 0;
            const totalChunksCount = Math.ceil(file.size / chunkSize);
            let isProcessing = false;
            
            const sendBatch = async () => {
                if (isProcessing) return;
                isProcessing = true;

                try {
                    while (chunkCount < totalChunksCount) {
                        // 实时检查控制状态 (从 Ref 获取以应对闭包陷阱)
                        const currentCtrl = transferControlRef.current[`up-${fileId}`];
                        if (!currentCtrl || currentCtrl.cancelled || currentCtrl.subCancelled[targetId]) {
                            dc.onbufferedamountlow = null;
                            resolve(false);
                            return;
                        }

                        if (currentCtrl.paused || currentCtrl.subPaused[targetId]) {
                            isProcessing = false; // 允许恢复后再次进入
                            return;
                        }

                        // 流控：缓冲区满则等待事件
                        // 降低阈值到 1MB，max 到 4MB，提高稳定性
                        const MAX_BUFFER = 4 * 1024 * 1024; 
                        const LOW_THRESHOLD = 1 * 1024 * 1024;
                        
                        if (dc.bufferedAmount > MAX_BUFFER) {
                            dc.bufferedAmountLowThreshold = LOW_THRESHOLD;
                            // 等待 onbufferedamountlow 触发
                            return;
                        }

                        // 读取并发送分片
                        const start = chunkCount * chunkSize;
                        const end = Math.min(start + chunkSize, file.size);
                        const slice = file.slice(start, end);
                        const chunk = await slice.arrayBuffer();

                        if (dc.readyState !== 'open') {
                            throw new Error('DataChannel closed');
                        }

                        dc.send(chunk);
                        chunkCount++;
                        offset += chunk.byteLength;

                        // 更新进度 (采样率控制)
                        const now = Date.now();
                        if (now - lastTime > 150 || chunkCount >= totalChunksCount) {
                            lastTime = now;
                            const percent = Math.round((chunkCount / totalChunksCount) * 100);
                            const elapsed = (now - startTime) / 1000;
                            const speed = elapsed > 0 ? offset / elapsed : 0;
                            const remaining = speed > 0 ? (file.size - offset) / speed : 0;

                            setFileProgress(prev => {
                                if (!prev[`up-${fileId}-${targetId}`]) return prev;
                                return {
                                    ...prev,
                                    [`up-${fileId}-${targetId}`]: {
                                        ...prev[`up-${fileId}-${targetId}`],
                                        percent,
                                        sent: formatSize(offset),
                                        speed: formatSpeed(speed),
                                        remaining: formatTime(remaining)
                                    }
                                };
                            });
                        }

                        // 每次循环后让出执行权，防止阻塞 UI
                        if (chunkCount % 40 === 0) {
                            await new Promise(r => setTimeout(r, 0));
                        }
                    }

                    // 3. 发送完成信号
                    if (chunkCount >= totalChunksCount) {
                        dc.onbufferedamountlow = null;
                        if (dc.readyState === 'open') {
                            dc.send(JSON.stringify({ type: 'file-done', fileId }));
                        }
                        
                        // 清理进度条
                        setFileProgress(prev => {
                            const next = { ...prev };
                            delete next[`up-${fileId}-${targetId}`];
                            return next;
                        });

                        // 清理控制引用
                        if (ctrl) {
                            delete ctrl.subPaused[targetId];
                            delete ctrl.subCancelled[targetId];
                            delete ctrl.subChannels[targetId];
                            delete ctrl.subSendBatch[targetId];
                        }

                        log(t('File sent successfully: {{file}} -> {{target}}', { file: fileName, target: targetName }));
                        resolve(true);
                    }
                } catch (err) {
                    console.error('❌ [sendBatch] 运行时错误:', err);
                    dc.onbufferedamountlow = null;
                    reject(err);
                } finally {
                    isProcessing = false;
                }
            };

            // 绑定事件与启动
            ctrl.subSendBatch[targetId] = sendBatch;
            dc.onbufferedamountlow = sendBatch;
            
            // 确保启动
            sendBatch();
        });
    }, [log, setFileProgress]);

    /**
     * 实际发送文件
     * @param {File} file - 要发送的文件
     * @param {string|null} targetUser - 目标用户ID（null表示广播）
     */
    const sendFileActual = useCallback(async (file, targetUser) => {
        const fileId = Math.random().toString(36).substr(2, 9);
        const chunkSize = 64 * 1024; // 64KB
        const totalChunks = Math.ceil(file.size / chunkSize);
        const isLargeFile = file.size > 1024 * 1024 * 1024; // 大于 1GB

        if (!file || file.size === undefined) {
            throw new Error('Invalid file object');
        }
        
        const isPrivate = targetUser !== null;
        
        let targets;
        if (isPrivate) {
            const peer = peersRef.current[targetUser];
            if (peer && peer.dc) {
                targets = [{
                    id: targetUser,
                    dc: peer.dc,
                    name: getDisplayName(targetUser)
                }];
            } else {
                targets = [];
            }
        } else {
            targets = Object.entries(peersRef.current).map(([id, peer]) => ({
                id,
                dc: peer.dc,
                name: getDisplayName(id)
            }));
        }
        
        if (targets.length === 0) {
            log(t('No connected peers to send file'));
            return;
        }

        // 计算哈希
        const quickHash = await calculateQuickHash(file);
        
        // 为大文件也提前创建控制对象，确保握手阶段和传输阶段逻辑一致
        const control = {
            paused: false,
            cancelled: false,
            subPaused: {},
            subCancelled: {},
            subChannels: {},
            subSendBatch: {},
            pause: () => {
                const ctrl = transferControlRef.current[`up-${fileId}`];
                if (!ctrl) return;
                ctrl.paused = true;
                Object.keys(ctrl.subPaused).forEach(id => { ctrl.subPaused[id] = true; });
                Object.entries(ctrl.subChannels).forEach(([id, channel]) => {
                    if (channel?.readyState === 'open') {
                        try { channel.send(JSON.stringify({ type: 'pause-transfer-by-sender', fileId })); } catch (e) {}
                    }
                });
            },
            resume: () => {
                const ctrl = transferControlRef.current[`up-${fileId}`];
                if (!ctrl) return;
                ctrl.paused = false;
                Object.keys(ctrl.subPaused).forEach(id => { ctrl.subPaused[id] = false; });
                Object.entries(ctrl.subChannels).forEach(([id, channel]) => {
                    if (channel?.readyState === 'open') {
                        try { channel.send(JSON.stringify({ type: 'resume-transfer-by-sender', fileId })); } catch (e) {}
                    }
                });
                Object.values(ctrl.subSendBatch).forEach(fn => { if (fn) fn(); });
            },
            cancel: () => {
                const ctrl = transferControlRef.current[`up-${fileId}`];
                if (!ctrl) {
                    // 如果还没正式开始传输（还在等待同意阶段），调用 pending 的取消
                    const pending = transferControlRef.current.pendingLargeFiles?.[fileId];
                    if (pending?.cancel) pending.cancel();
                    return;
                }
                ctrl.cancelled = true;
                Object.keys(ctrl.subCancelled).forEach(id => { ctrl.subCancelled[id] = true; });
                Object.values(ctrl.subSendBatch).forEach(fn => { if (fn) try { fn(); } catch(e) {} });
                Object.entries(ctrl.subChannels).forEach(([id, channel]) => {
                    if (channel) {
                        channel.onbufferedamountlow = null;
                        if (channel.readyState === 'open') {
                            try { channel.send(JSON.stringify({ type: 'cancel-transfer', fileId })); } catch (e) {}
                        }
                    }
                });
                setFileProgress(prev => {
                    const next = { ...prev };
                    Object.keys(prev).forEach(key => { if (key.startsWith(`up-${fileId}-`)) delete next[key]; });
                    return next;
                });
                delete transferControlRef.current[`up-${fileId}`];
                log(t('Transmission cancelled'));
            }
        };
        transferControlRef.current[`up-${fileId}`] = control;

        if (isLargeFile) {
            log(t('Large file request sent: {{file}}, waiting for receiver to agree...', { file: file.name }));
            
            // 为每个目标发送请求信号
            targets.forEach(target => {
                if (target.dc.readyState === 'open') {
                    // 记录通道引用
                    control.subChannels[target.id] = target.dc;
                    control.subPaused[target.id] = false;
                    control.subCancelled[target.id] = false;

                    target.dc.send(JSON.stringify({
                        type: 'file-request',
                        fileId,
                        name: file.name,
                        size: file.size,
                        fileType: file.type,
                        quickHash,
                        mode: isPrivate ? 'private' : 'broadcast'
                    }));

                    // 初始化发送方进度条，显示“等待中”
                    setFileProgress(prev => ({
                        ...prev,
                        [`up-${fileId}-${target.id}`]: {
                            type: 'upload',
                            name: file.name,
                            totalSize: formatSize(file.size),
                            sent: t('Waiting for agreement...', '等待同意...'),
                            percent: 0,
                            speed: '-',
                            remaining: '-',
                            targetName: target.name,
                            isWaiting: true
                        }
                    }));
                }
            });

            // 存入待确认列表，等待接收方的 'file-ready' 信号
            if (!transferControlRef.current.pendingLargeFiles) {
                transferControlRef.current.pendingLargeFiles = {};
            }
            
            // 定义大文件取消逻辑
            const cancelPending = (tId) => {
                const pending = transferControlRef.current.pendingLargeFiles?.[fileId];
                if (!pending) return;
            
                // 移除特定目标或全部
                const targetIds = tId ? [tId] : pending.targets.map(t => t.id);
                        
                targetIds.forEach(tid => {
                    const target = pending.targets.find(t => t.id === tid);
                    if (target && target.dc.readyState === 'open') {
                        target.dc.send(JSON.stringify({
                            type: 'cancel-transfer',
                            fileId: fileId
                        }));
                    }
                    setFileProgress(prev => {
                        const next = { ...prev };
                        delete next[`up-${fileId}-${tid}`];
                        return next;
                    });
                });
            
                // 检查是否全删
                setTimeout(() => {
                    setFileProgress(current => {
                        const remaining = Object.keys(current).filter(k => k.startsWith(`up-${fileId}-`));
                        if (remaining.length === 0) {
                            delete transferControlRef.current.pendingLargeFiles?.[fileId];
                        }
                        return current;
                    });
                }, 0);
            };
            
            transferControlRef.current.pendingLargeFiles[fileId] = {
                file,
                targets,
                fileId,
                totalChunks,
                chunkSize,
                isPrivate,
                quickHash,
                cancel: cancelPending
            };
            return; 
        }

        // --- 以下是普通文件发送逻辑 ---
        
        // 为每个目标发送文件
        const promises = targets.map(target => {
            control.subPaused[target.id] = false;
            control.subCancelled[target.id] = false;
            control.subChannels[target.id] = target.dc;
            
            return sendFileToChannel(
                target.dc,
                file, // 传入 file 对象而不是 arrayBuffer
                fileId,
                target.id,
                file.name,
                totalChunks,
                chunkSize,
                target.name,
                file.type,
                isPrivate
            );
        });
        
        await Promise.all(promises);
        
        // 检查是否在传输过程中被取消
        const ctrl = transferControlRef.current[`up-${fileId}`];
        if (!ctrl || ctrl.cancelled) {
            // 已被取消，不添加到聊天记录
            log(t('File cancelled: {{file}}', { file: file.name }));
            // 清理所有相关的进度条
            setFileProgress(prev => {
                const next = { ...prev };
                Object.keys(next).forEach(key => {
                    if (key.startsWith(`up-${fileId}`)) {
                        delete next[key];
                    }
                });
                return next;
            });
            return;
        }
        
        // 清理控制对象
        delete transferControlRef.current[`up-${fileId}`];
        
        // 直接使用 file 对象创建 URL，无需额外创建 Blob 节省内存
        const url = URL.createObjectURL(file);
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
            name: file.name,
            size: file.size,
            data: url,
            mode: isPrivate ? 'private' : 'broadcast',
            hashVerified: true, // 发送方文件默认为验证通过
            readers: [],
            roomMembers: isPrivate ? [myId, targetUser] : [...activePeers, myId]
        };
        
        if (isPrivate) {
            addChat({ from: 'Me', to: targetUser, ...msgObj });
        } else {
            addChat({ from: 'Me', ...msgObj });
        }
        
        log(t('File sent: {{file}}', { file: file.name }));
    }, [log, peersRef, getDisplayName, addChat, blobUrlsRef, setFileProgress, sendFileToChannel, t]);

    /**
     * 处理文件队列
     */
    const processFileQueue = useCallback(async () => {
        if (isSendingFileRef.current || fileQueueRef.current.length === 0) {
            return;
        }
        
        isSendingFileRef.current = true;
        const queueItem = fileQueueRef.current.shift();
        
        try {
            await sendFileActual(queueItem.file, queueItem.targetUser);
        } catch (error) {
            console.error('Failed to send file:', error);
            log(t('Failed to send file: {{file}} - {{error}}', { file: queueItem.file.name, error: error.message }));
        } finally {
            // 确保即使出错也能重置状态
            isSendingFileRef.current = false;
            
            // 继续处理下一个文件
            if (fileQueueRef.current.length > 0) {
                setTimeout(() => processFileQueue(), 100);
            }
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [log, sendFileActual]);

    /**
     * 发送文件
     */
    const sendFile = useCallback(async (file) => {
        if (file.size > 50 * 1024 * 1024 * 1024) {
            alert(t('File "{{file}}" is too large (max 50GB)', { file: file.name }) + "\n" + t('Current file size: {{size}}', { size: formatSize(file.size) }));
            return;
        }
        
        // 添加到队列，同时记录当时的 activeUser（避免闭包陷阱）
        fileQueueRef.current.push({
            file,
            targetUser: activeUser // 记录发送时的目标用户
        });
        
        // 如果没有正在发送的文件，开始处理队列
        if (!isSendingFileRef.current) {
            processFileQueue();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeUser, processFileQueue]);
    
    /**
     * 初始化文件接收
     */
    const initFileReceive = useCallback(async (remoteId, fileMeta) => {
        if (!incomingFilesRef.current[remoteId]) {
            incomingFilesRef.current[remoteId] = {};
        }
        
        // 核心修复：检查是否已经存在接收状态（例如大文件模式下，用户已经提前选好了目录并创建了 writer）
        const existing = incomingFilesRef.current[remoteId][fileMeta.fileId];
        if (existing && existing.writer) {
            // 只更新元数据，保留 writer 和 fileHandle
            existing.meta = fileMeta;
            return true;
        }

        const isImage = isImageFile(fileMeta.name, fileMeta.fileType);
        const isModernAPISupported = isModernFileAPISupported();
        
        // 尝试使用现代文件 API (FileSystem Access API)
        let writer = null;
        let fileHandle = null;
        
        // 注意：由于 showSaveFilePicker 需要用户手势，自动触发可能会在某些浏览器中失败
        // 这里我们优先尝试，如果失败则回退到内存模式
        if (isModernAPISupported && !isImage && fileMeta.size > 100 * 1024 * 1024) {
            try {
                // 如果文件大于 100MB 且不是图片，尝试提示用户保存到磁盘以节省内存
                // 注意：这可能会触发浏览器的权限提示
                // fileHandle = await window.showSaveFilePicker({...}); // 这行不能在这里自动执行
            } catch (err) {
                console.warn('FileSystem API auto-start failed:', err);
            }
        }

        incomingFilesRef.current[remoteId][fileMeta.fileId] = {
            meta: fileMeta,
            received: 0,
            chunks: isImage || fileMeta.size < 1024 * 1024 * 1024 ? [] : [], // 默认保留 chunks 以防万一，但 1GB 以上文件需小心
            startTime: Date.now(),
            lastUpdateTime: Date.now(),
            fileHandle: null,
            writer: null
        };
        
        const fileId = fileMeta.fileId;
        transferControlRef.current[`down-${fileId}`] = {
            cancelled: false,
            paused: false,
            saveToDisk: async () => {
                const ctrl = transferControlRef.current[`down-${fileId}`];
                const transfer = incomingFilesRef.current[remoteId]?.[fileId];
                if (!ctrl || !transfer || transfer.writer) return;

                try {
                    // 请求用户选择保存位置
                    const handle = await window.showSaveFilePicker({
                        suggestedName: fileMeta.name,
                    });
                    const writer = await handle.createWritable();
                    
                    // 将已接收的分片写入磁盘
                    if (transfer.chunks && transfer.chunks.length > 0) {
                        for (const chunk of transfer.chunks) {
                            await writer.write(chunk);
                        }
                        // 写入后清理内存（非常关键，防止 OOM）
                        if (fileMeta.size > 500 * 1024 * 1024) { // 只有大文件才清理，小文件留着预览
                            // 注意：如果清理了 chunks，后续哈希校验需要特殊处理
                            // 为了简单，我们暂时保留 chunks 或提示用户
                        }
                    }
                    
                    transfer.writer = writer;
                    transfer.fileHandle = handle;
                    
                    setFileProgress(prev => ({
                        ...prev,
                        [`down-${fileId}`]: {
                            ...prev[`down-${fileId}`],
                            savedToDisk: true
                        }
                    }));
                    
                    log(t('Streaming to disk enabled: {{file}}', { file: fileMeta.name }));
                } catch (err) {
                    console.error('Failed to save to disk:', err);
                    if (err.name !== 'AbortError') {
                        alert(t('Failed to enable streaming to disk: {{error}}', { error: err.message }));
                    }
                }
            },
            pause: () => {
                const ctrl = transferControlRef.current[`down-${fileId}`];
                if (ctrl) {
                    ctrl.paused = true;
                    const peer = peersRef.current[remoteId];
                    if (peer?.dc && peer.dc.readyState === 'open') {
                        try {
                            peer.dc.send(JSON.stringify({
                                type: 'pause-transfer-by-receiver',
                                fileId: fileId,
                                receiverId: myId
                            }));
                        } catch (e) {
                            console.error('Failed to send pause signal:', e);
                        }
                    }
                }
            },
            resume: () => {
                const ctrl = transferControlRef.current[`down-${fileId}`];
                if (ctrl) {
                    ctrl.paused = false;
                    const peer = peersRef.current[remoteId];
                    if (peer?.dc && peer.dc.readyState === 'open') {
                        try {
                            peer.dc.send(JSON.stringify({
                                type: 'resume-transfer-by-receiver',
                                fileId: fileId,
                                receiverId: myId
                            }));
                        } catch (e) {
                            console.error('Failed to send resume signal:', e);
                        }
                    }
                }
            },
            cancel: () => {
                const ctrl = transferControlRef.current[`down-${fileId}`];
                if (!ctrl) return;
                
                ctrl.cancelled = true;
                delete incomingFilesRef.current[remoteId]?.[fileId];
                setFileProgress(prev => {
                    const next = { ...prev };
                    delete next[`down-${fileId}`];
                    return next;
                });
                delete transferControlRef.current[`down-${fileId}`];
                
                const peer = peersRef.current[remoteId];
                if (peer?.dc && peer.dc.readyState === 'open') {
                    try {
                        peer.dc.send(JSON.stringify({
                            type: 'cancel-transfer-by-receiver',
                            fileId: fileId,
                            receiverId: myId
                        }));
                    } catch (e) {
                        console.error('Failed to send cancel signal:', e);
                    }
                }
                
                log(t('Reception cancelled: {{file}}', { file: fileMeta.name }));
            }
        };
        
        // 初始化进度
        setFileProgress(prev => ({
            ...prev,
            [`down-${fileId}`]: {
                type: 'download',
                name: fileMeta.name,
                totalSize: formatSize(fileMeta.size),
                received: formatSize(0),
                percent: 0,
                speed: '0 B/s',
                remaining: t('Calculating...', '计算中...'),
                fromName: getDisplayName(remoteId) // 添加发送者名称
            }
        }));
        
        // 现代文件 API（由于安全限制，showSaveFilePicker 必须由用户手势触发）
        // 这里的自动尝试逻辑已改为在 handleBinaryChunk 中根据需要处理或在 UI 中添加按钮
        
        return true;
    }, [log, peersRef, myId, setFileProgress]);
    
    /**
     * 取消大文件发送请求
     */
    const cancelLargeFileRequest = useCallback((fileId, targetId) => {
        // 1. 从待确认列表中查找
        const pending = transferControlRef.current.pendingLargeFiles?.[fileId];
        if (!pending) return;

        // 2. 通知接收端取消
        const target = pending.targets.find(t => t.id === targetId);
        if (target && target.dc && target.dc.readyState === 'open') {
            try {
                target.dc.send(JSON.stringify({
                    type: 'cancel-transfer',
                    fileId: fileId
                }));
            } catch (e) {
                console.error('Failed to send cancel signal for pending large file:', e);
            }
        }

        // 3. 移除进度条
        setFileProgress(prev => {
            const next = { ...prev };
            delete next[`up-${fileId}-${targetId}`];
            return next;
        });

        // 4. 检查是否所有目标都已处理（被取消或已同意）
        // 只有当所有 target 的进度条都不存在时，才从 pendingLargeFiles 中彻底删除
        // 注意：这里我们简单处理，如果有 targetId 则只删那个，如果没传 targetId 则全删
        if (targetId) {
            // 延迟检查，因为 setFileProgress 是异步的
            setTimeout(() => {
                setFileProgress(current => {
                    const remainingForThisFile = Object.keys(current).filter(k => k.startsWith(`up-${fileId}-`));
                    if (remainingForThisFile.length === 0) {
                        delete transferControlRef.current.pendingLargeFiles[fileId];
                        log(t('Large file transfer request cancelled: {{file}}', { file: pending.file.name }));
                    }
                    return current;
                });
            }, 0);
        } else {
            delete transferControlRef.current.pendingLargeFiles[fileId];
            log(t('Large file transfer request all cancelled: {{file}}', { file: pending.file.name }));
        }
    }, [log, setFileProgress, t]);

    return {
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
    };
}
