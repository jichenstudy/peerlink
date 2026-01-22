/**
 * WebRTC ICE Servers 配置
 */
export const ICE_SERVERS = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

/**
 * WebSocket 配置
 */
export const WS_CONFIG = {
    // WebSocket URL 会根据当前页面协议自动选择
    getUrl: (room) => {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        return `${protocol}//${window.location.host}/ws?room=${room}`;
    }
};

/**
 * 文件传输配置
 */
export const FILE_TRANSFER_CONFIG = {
    CHUNK_SIZE: 16384,           // 16KB per chunk
    BATCH_SIZE: 32,              // Send 32 chunks at once
    BUFFER_THRESHOLD: 16,        // Buffer threshold for flow control
    PROGRESS_UPDATE_INTERVAL: 100 // 100ms between progress updates
};

/**
 * 消息类型定义
 */
export const MESSAGE_TYPES = {
    // WebSocket 信令消息
    NEW_USER: 'new_user',
    NICKNAME: 'nickname',
    EXISTING_USERS: 'existing_users',
    USER_LEFT: 'user_left',
    OFFER: 'offer',
    ANSWER: 'answer',
    CANDIDATE: 'candidate',
    
    // 文件传输消息
    FILE_START: 'file-start',
    FILE_DONE: 'file-done',
    CANCEL_TRANSFER: 'cancel-transfer',
    CANCEL_TRANSFER_BY_RECEIVER: 'cancel-transfer-by-receiver',
    
    // 聊天消息
    TEXT: 'text',
    FILE: 'file',
    
    // 音视频通话消息
    CALL_REQUEST: 'call-request',
    CALL_ACCEPT: 'call-accept',
    CALL_REJECT: 'call-reject',
    CALL_END: 'call-end',
    CALL_BUSY: 'call-busy',
    TOGGLE_VIDEO: 'toggle-video',
    TOGGLE_AUDIO: 'toggle-audio',
    SCREEN_SHARE_START: 'screen-share-start',
    SCREEN_SHARE_STOP: 'screen-share-stop'
};

/**
 * 聊天模式
 */
export const CHAT_MODES = {
    BROADCAST: 'broadcast',  // 全局聊天
    PRIVATE: 'private'       // 私聊
};

/**
 * 随机昵称配置
 */
export const NICKNAME_CONFIG = {
    adjectives: [
        '可爱', '清新', '阳光', '活泼', '优雅', '聪明', '勇敢', '温柔',
        '美丽', '帅气', '快乐', '天真', '纯真', '迷人', '时尚', '独特',
        '神秘', '梦幻', '精致', '舒适', '温暖', '宁静', '自然', '甜美',
        '俏皮', '酷炫', '智慧', '善良', '真诚', '热情', '开朗', '幽默',
        '害羞', '冷静', '乐观', '自信', '谦虚', '好奇', '好学', '认真', '随意',
        '勤奋', '专注', '耐心', '平和', '激动', '沉着', '坚强', '柔韧', '可靠', '细心',
        '周到', '勤快', '节约', '节俭', '奢华', '高雅', '自然', '纯朴', '真实', '单纯',
        '朴实', '诚恳', '直率', '和蔼', '慈祥', '威严', '严肃', '时尚', '古典', '现代',
        '传统', '创新', '开放', '独立', '自由', '放松', '幸福', '满足',
        '渴望', '感激', '宽容', '体贴', '坦率', '积极', '主动', '进取',
        '冒险', '谨慎', '大胆', '果敢', '坚定', '素雅', '素净', '简朴',
        '简练', '简洁', '明快', '明朗', '豁达', '大方', '得体', '合宜', '恰当', '适宜',
        '适度', '完美', '绝妙', '精妙', '巧妙', '奇巧', '工巧', '别致', '新颖', '独到',
        '特殊', '奇特', '异样', '非凡', '卓越', '杰出', '优秀', '优异', '优良', '优质',
        '上乘', '精品', '上等', '中等', '高级', '中级', '初级', '顶级', '超凡',
        '脱俗', '超群', '出众', '拔尖', '领先', '先进', '前沿', '尖端',
        '平价', '实惠', '经济', '实用', '耐用', '坚固', '牢靠', '稳妥', '安全', '安心',
        '放心', '贴心'
    ],
    
    fruitsAndVegetables: [
        '苹果', '香蕉', '橙子', '葡萄', '草莓', '西瓜', '蜜瓜', '桃子', '李子', '杏子',
        '樱桃', '蓝莓', '黑莓', '柚子', '柠檬', '青柠', '柿子', '石榴', '橄榄', '荔枝',
        '龙眼', '山竹', '木瓜', '椰子', '芒果', '菠萝', '梨子', '枣子', '柿子', '杏儿',
        '梅子', '桑葚', '无花果', '猕猴桃', '火龙果', '百香果', '杨梅', '提子', '桂圆', '青梅',
        '橘子', '金桔', '山楂', '枇杷', '杨桃', '柠檬', '柚子', '樱桃', '苹果', '梨子',
        '桃子', '杏子', '李子', '枣子', '柿子', '栗子', '核桃', '花生', '瓜子', '杏仁',
        '西瓜', '哈密瓜', '香瓜', '甜瓜', '脆瓜', '黄瓜', '南瓜', '冬瓜', '丝瓜', '苦瓜',
        '茄子', '番茄', '辣椒', '洋葱', '大蒜', '生姜', '萝卜', '白菜', '菠菜', '韭菜',
        '芹菜', '莴苣', '生菜', '卷心菜', '花椰菜', '西兰花', '胡萝卜', '土豆', '红薯', '山药',
        '莲藕', '茨菇', '荸荠', '菱角', '茭白', '竹笋', '芦笋', '豆芽', '豌豆', '毛豆',
        '四季豆', '豇豆', '扁豆', '荷兰豆', '秋葵', '玉米', '豌豆', '蚕豆', '青豆', '黄豆',
        '绿豆', '红豆', '黑豆', '小米', '大米', '小麦', '燕麦', '荞麦', '薏米', '糯米',
        '芝麻', '葵花籽', '南瓜籽', '花生', '腰果', '开心果', '松子', '榛子', '碧根果', '夏威夷果',
        '榴莲', '牛油果', '释迦', '莲雾', '红毛丹', '人参果', '黄皮', '人心果', '嘉宝果', '刺梨',
        '沙棘', '枸杞', '蓝靛果', '醋栗', '树莓', '无花果', '蛇果', '红心柚', '脐橙', '血橙',
        '柚子', '香橙', '血橙', '脐橙', '蜜橘', '砂糖橘', '皇帝柑', '沃柑', '茂谷柑', '椪柑',
        '芦柑', '金桔', '佛手', '香橼', '杨梅', '青梅', '李子', '杏子', '桃子', '樱桃',
        '蓝莓', '草莓', '树莓', '黑莓', '桑葚', '葡萄', '提子', '石榴', '柿子', '无花果',
        '橄榄', '莲子', '芡实', '菱角', '荸荠', '茨菰', '莼菜', '紫菜', '海带', '裙带菜'
    ]
};
