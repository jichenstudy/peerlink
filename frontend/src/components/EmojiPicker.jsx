import React, { useState } from 'react';
import { Smile } from 'lucide-react';
import { Button } from './ui/button';

const EmojiPicker = ({ onSelect, isOpen, onClose }) => {
  const emojiCount = 57; // 根据实际emoji数量
  
  // 表情描述信息映射
  const emojiDescriptions = [
    '憨笑', '媚眼', '开心', '坏笑', '可怜', '爱心', '笑哭', '拍手', '惊喜', '打气',
    '大哭', '流泪', '饥饿', '难受', '健身', '示爱', '色色', '眨眼', '暴怒', '惊恐',
    '思考', '头晕', '大吐', '酷笑', '翻滚', '享受', '鼻涕', '快乐', '雀跃', '微笑',
    '贪婪', '红心', '粉心', '星星', '大火', '眼睛', '音符', '叹号', '问号', '绿叶',
    '燃烧', '喇叭', '警告', '信封', '房子', '礼物', '点赞', '举手', '拍手', '点头',
    '摇头', '偷瞄', '庆祝', '疾跑', '打滚', '惊吓', '起跳'
  ];

  const renderEmojis = () => {
    const emojis = [];
    
    for (let i = 0; i < emojiCount; i++) {
      // 获取表情描述，如果不存在则使用默认值
      const description = i < emojiDescriptions.length ? emojiDescriptions[i] : `表情 ${i}`;
      const emojiSrc = new URL(`../assets/emoji/${i}.gif`, import.meta.url).href;
      
      emojis.push(
        <button
          key={i}
          onClick={() => onSelect(i)}
          className="w-12 h-12 p-2 hover:bg-gray-200 rounded cursor-pointer transition-colors flex items-center justify-center"
          title={description}
        >
          <img
            src={emojiSrc}
            alt={description}
            className="w-8 h-8 object-contain"
            onError={(e) => {
              e.target.style.display = 'none';
            }}
          />
        </button>
      );
    }

    return emojis;
  };



  if (!isOpen) return null;

  return (
    <div className="absolute bottom-full left-0 mb-2 w-72 bg-white border border-gray-200 rounded-lg shadow-lg z-50 p-3">
      <div className="grid grid-cols-6 gap-2 mb-2 max-h-64 overflow-y-auto overflow-x-hidden p-1 pr-1">
        {renderEmojis()}
      </div>
      
    </div>
  );
};

export default EmojiPicker;