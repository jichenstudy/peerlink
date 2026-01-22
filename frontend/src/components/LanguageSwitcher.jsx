import React, { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Globe, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const LanguageSwitcher = () => {
  const { i18n, t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [currentLangDisplay, setCurrentLangDisplay] = useState('简体中文'); // 默认值

  useEffect(() => {
    // 同步当前语言显示，考虑语言变种（如zh-CN也视为中文）
    const baseLang = i18n.language.split('-')[0];
    const langDisplay = baseLang === 'zh' ? '简体中文' : 'English';
    setCurrentLangDisplay(langDisplay);
  }, [i18n.language]);

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(!isOpen)}
        className="h-8 text-xs px-3 flex items-center gap-1 min-w-[86px]"
      >
        <Globe className="w-3 h-3" />
        <span className="flex-1 text-center">{currentLangDisplay}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </Button>
      
      {isOpen && (
        <div className="absolute right-0 mt-1 bg-white border rounded-md shadow-lg z-50 overflow-hidden min-w-[86px]">
          <button
            className={`w-full text-center px-3 py-2 text-xs hover:bg-gray-100 ${i18n.language.split('-')[0] === 'zh' ? 'text-gray-400 cursor-default bg-gray-50' : 'cursor-pointer'}`}
            onClick={() => changeLanguage('zh')}
            disabled={i18n.language.split('-')[0] === 'zh'}
          >
            简体中文
          </button>
          <button
            className={`w-full text-center px-3 py-2 text-xs hover:bg-gray-100 ${i18n.language.split('-')[0] === 'en' ? 'text-gray-400 cursor-default bg-gray-50' : 'cursor-pointer'}`}
            onClick={() => changeLanguage('en')}
            disabled={i18n.language.split('-')[0] === 'en'}
          >
            English
          </button>
        </div>
      )}
    </div>
  );
};

export default LanguageSwitcher;