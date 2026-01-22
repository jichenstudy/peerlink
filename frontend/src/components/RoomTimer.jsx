import React, { useState, useEffect } from 'react';
import { Clock, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const RoomTimer = ({ roomCreatedAt }) => {
  const { t } = useTranslation();
  const [timeDiff, setTimeDiff] = useState(0);
  const [isWarning, setIsWarning] = useState(false);
  
  useEffect(() => {
    if (!roomCreatedAt) return;
    
    const updateTimer = () => {
      const now = new Date();
      const created = new Date(roomCreatedAt);
      const diffInMs = now - created;
      const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
      
      setTimeDiff(diffInMinutes);
      
      // 当房间存在时间超过或等于5分钟时显示警告
      setIsWarning(diffInMinutes >= 5);
    };
    
    // 立即更新一次
    updateTimer();
    
    // 每分钟更新一次
    const interval = setInterval(updateTimer, 60000);
    
    return () => clearInterval(interval);
  }, [roomCreatedAt]);

  if (!roomCreatedAt) {
    return null;
  }

  const getTooltipText = () => {
    if (timeDiff < 0) return '';
    if (timeDiff < 5) {
      // 5分钟以内显示简单时间
      return t('Room has existed for {{minutes}} minutes.', '房间已存在 {{minutes}} 分钟。').replace('{{minutes}}', timeDiff);
    } else {
      // 5分钟及以上显示包含自动销毁信息的文本
      return t('Room has existed for {{minutes}} minutes, will be automatically destroyed if no members in room.', '房间已存在 {{minutes}} 分钟，若房间内无成员将自动清理并销毁。').replace('{{minutes}}', timeDiff);
    }
  };

  return (
    <div className="flex items-center gap-1">
      <div className={`flex items-center gap-1 ${isWarning ? 'text-orange-500' : 'text-gray-500'}`}>
        {isWarning ? (
          <AlertCircle className="w-4 h-4" />
        ) : (
          <Clock className="w-4 h-4" />
        )}
        <span className="text-xs">
          {getTooltipText()}
        </span>
      </div>
    </div>
  );
};

export default RoomTimer;