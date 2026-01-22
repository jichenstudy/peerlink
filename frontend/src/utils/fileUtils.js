/**
 * 检查是否为图片文件
 * @param {string} fileName - 文件名
 * @param {string} fileType - 文件MIME类型
 * @returns {boolean} 是否为图片
 */
export const isImageFile = (fileName, fileType) => {
    return fileType?.startsWith('image/') || 
           /\.(jpg|jpeg|png|gif|webp|svg|bmp|ico)$/i.test(fileName);
};

/**
 * 检查是否为视频文件
 * @param {string} fileName - 文件名
 * @param {string} fileType - 文件MIME类型
 * @returns {boolean} 是否为视频
 */
export const isVideoFile = (fileName, fileType) => {
    return fileType?.startsWith('video/') || 
           /\.(mp4|webm|ogg|mov)$/i.test(fileName);
};

/**
 * 检查是否为音频文件
 * @param {string} fileName - 文件名
 * @param {string} fileType - 文件MIME类型
 * @returns {boolean} 是否为音频
 */
export const isAudioFile = (fileName, fileType) => {
    return fileType?.startsWith('audio/') || 
           /\.(mp3|wav|ogg|aac|m4a)$/i.test(fileName);
};

/**
 * 检查浏览器是否支持现代文件API
 * @returns {boolean} 是否支持
 */
export const isModernFileAPISupported = () => {
    return 'showSaveFilePicker' in window && 'FileSystemHandle' in window;
};

/**
 * 将文件分块
 * @param {ArrayBuffer} arrayBuffer - 文件数据
 * @param {number} chunkSize - 分块大小
 * @returns {number} 总块数
 */
export const calculateTotalChunks = (arrayBuffer, chunkSize) => {
    return Math.ceil(arrayBuffer.byteLength / chunkSize);
};

/**
 * 为文件生成快速采样哈希，确保传输完整性而不牺牲太多性能
 * 采样点：文件头部 1MB、中间 1MB、尾部 1MB
 * @param {File|Blob|ArrayBuffer[]} input - 文件对象或二进制分片数组
 * @returns {Promise<string>} 哈希值
 */
export const calculateQuickHash = async (input) => {
    if (!input) return '';
    
    // 检查是否支持加密 API (仅在安全上下文 HTTPS/localhost 下可用)
    const isCryptoSupported = typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function';
    if (!isCryptoSupported) {
        console.warn('Crypto API not supported in this environment (requires HTTPS/localhost). Integrity check skipped.');
        return 'crypto_not_supported';
    }
    
    let size = 0;
    let isArray = Array.isArray(input);
    
    if (isArray) {
        size = input.reduce((acc, chunk) => acc + chunk.byteLength, 0);
    } else {
        size = input.size;
    }
    
    if (size === 0) return '';
    
    const SAMPLE_SIZE = 1024 * 1024; // 1MB
    const samples = [];

    const getChunkSlice = async (start, length) => {
        if (isArray) {
            // 从分片数组中提取切片
            const result = new Uint8Array(length);
            let currentOffset = 0;
            let resultOffset = 0;
            let remaining = length;

            for (const chunk of input) {
                const chunkEnd = currentOffset + chunk.byteLength;
                if (chunkEnd > start) {
                    const chunkStartInResult = Math.max(0, start - currentOffset);
                    const bytesToCopy = Math.min(chunk.byteLength - chunkStartInResult, remaining);
                    
                    if (bytesToCopy > 0) {
                        result.set(new Uint8Array(chunk).subarray(chunkStartInResult, chunkStartInResult + bytesToCopy), resultOffset);
                        resultOffset += bytesToCopy;
                        remaining -= bytesToCopy;
                    }
                }
                currentOffset = chunkEnd;
                if (remaining <= 0) break;
            }
            return result.buffer;
        } else {
            return input.slice(start, start + length).arrayBuffer();
        }
    };

    try {
        // 1. 头部采样
        samples.push(getChunkSlice(0, Math.min(SAMPLE_SIZE, size)));

        // 2. 中间采样 (如果文件足够大)
        if (size > SAMPLE_SIZE * 2) {
            const middle = Math.floor(size / 2) - Math.floor(SAMPLE_SIZE / 2);
            samples.push(getChunkSlice(middle, SAMPLE_SIZE));
        }

        // 3. 尾部采样 (如果文件足够大)
        if (size > SAMPLE_SIZE * 3) {
            samples.push(getChunkSlice(size - SAMPLE_SIZE, SAMPLE_SIZE));
        }

        const buffers = await Promise.all(samples);
        
        // 合并采样点并计算哈希
        const totalLength = buffers.reduce((acc, b) => acc + b.byteLength, 0);
        const combinedBuffer = new Uint8Array(totalLength);
        let offset = 0;
        for (const b of buffers) {
            combinedBuffer.set(new Uint8Array(b), offset);
            offset += b.byteLength;
        }

        const hashBuffer = await crypto.subtle.digest('SHA-256', combinedBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (err) {
        console.error('Failed to calculate quick hash:', err);
        return '';
    }
};

/**
 * 获取文件的ArrayBuffer
 * @param {File} file - 文件对象
 * @returns {Promise<ArrayBuffer>} 文件数据
 */
export const readFileAsArrayBuffer = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsArrayBuffer(file);
    });
};

/**
 * 显示文件保存对话框
 * @param {string} suggestedName - 建议的文件名
 * @returns {Promise<{fileHandle: FileSystemFileHandle, writer: FileSystemWritableFileStream}>}
 */
export const showSaveFilePicker = async (suggestedName) => {
    if (!isModernFileAPISupported()) {
        throw new Error('Modern File API not supported');
    }
    
    const fileHandle = await window.showSaveFilePicker({
        suggestedName: suggestedName,
        types: [{
            description: 'All Files',
            accept: { '*/*': [] }
        }]
    });
    
    const writer = await fileHandle.createWritable();
    return { fileHandle, writer };
};
