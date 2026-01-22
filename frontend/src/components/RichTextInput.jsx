import React, { useRef, useEffect, forwardRef, useLayoutEffect } from 'react';
import { cn } from '../utils/cnUtils';

const RichTextInput = forwardRef(({ value = '', onChange, onPaste, onKeyDown, onCompositionStart, onCompositionEnd, placeholder, ...props }, ref) => {
  const contentEditableRef = useRef(null);

  // 将文本内容转换为HTML字符串，用于设置innerHTML
  const convertTextToHtmlWithEmojis = (text) => {
    if (!text) return '';
    
    // 匹配 [数字] 格式的表情码
    const parts = text.split(/(\[\d+\])/g);
    
    return parts.map((part, index) => {
      if (part.match(/^\[\d+\]$/)) {
        // 提取数字部分
        const emojiIndex = part.slice(1, -1);
        const emojiSrc = new URL(`../assets/emoji/${emojiIndex}.gif`, import.meta.url).href;
        return `<img src="${emojiSrc}" alt="表情 ${emojiIndex}" class="inline-block w-6 h-6 align-text-top mx-0.5" draggable="false" data-emoji-index="${emojiIndex}" style="user-select: none; vertical-align: top; margin: 0; padding: 0;" onerror="this.style.display='none';" />`;
      }
      // 转义HTML特殊字符
      return part
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br>')
        .replace(/ /g, '&nbsp;');
    }).join('');
  };

  // 将内容转换为纯文本
  const getContentAsText = () => {
    if (!contentEditableRef.current) return '';
    
    const childNodes = Array.from(contentEditableRef.current.childNodes);
    let text = '';
    
    childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) {
        text += node.textContent.replace(/\u00A0/g, ' '); // 将&nbsp;转换为空格
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        // 检查是否为换行符
        if (node.tagName === 'BR') {
          text += '\n';
        } else if (node.tagName === 'IMG') {
          const emojiIndex = node.getAttribute('data-emoji-index');
          if (emojiIndex) {
            text += `[${emojiIndex}]`;
          }
        } else if (node.tagName === 'DIV' || node.tagName === 'P') {
          // 处理块级元素产生的换行
          const blockContent = node.textContent.replace(/\u00A0/g, ' ');
          if (text && !text.endsWith('\n')) {
            text += '\n';
          }
          text += blockContent;
        } else {
          text += node.textContent.replace(/\u00A0/g, ' ');
        }
      }
    });
    
    return text;
  };

  // 更新内容时同步到父组件
  const syncContent = () => {
    const text = getContentAsText();
    if (onChange && text !== value) {
      onChange({ target: { value: text } });
    }
  };

  // 处理输入事件
  const handleInput = () => {
    // 如果内容被清空（只剩下一些空的 HTML 标签），强制同步
    if (contentEditableRef.current && contentEditableRef.current.textContent.trim() === '' && !contentEditableRef.current.querySelector('img')) {
        contentEditableRef.current.innerHTML = '';
    }
    syncContent();
  };

  // 处理粘贴事件
  const handlePaste = (e) => {
    if (onPaste) {
      onPaste(e); // 直接调用传入的onPaste处理函数
    }
  };

  // 处理键盘事件
  const handleKeyDown = (e) => {
    // 处理 Ctrl+Enter 换行
    if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault();
      document.execCommand('insertLineBreak', false, null);
      syncContent();
      return;
    }
    
    if (onKeyDown) {
      onKeyDown(e);
    }
  };

  const isComposingRef = useRef(false);

  // 处理组合输入开始事件
  const handleCompositionStart = (e) => {
    isComposingRef.current = true;
    if (onCompositionStart) {
      onCompositionStart(e);
    }
  };

  // 处理组合输入结束事件
  const handleCompositionEnd = (e) => {
    isComposingRef.current = false;
    if (onCompositionEnd) {
      onCompositionEnd(e);
    }
    // 组合结束时同步内容
    syncContent();
  };

  // 当外部值改变时更新内容
  useLayoutEffect(() => {
    if (contentEditableRef.current) {
      // 避免在组合输入期间强制更新内容，防止打断输入法
      if (isComposingRef.current) return;

      const text = getContentAsText();
      
      // 只有当内部文本真正与外部值不一致时才重写 innerHTML
      // 这极大地减少了不必要的重绘，解决了打字顺序错乱的问题
      if (text !== value) {
        contentEditableRef.current.innerHTML = convertTextToHtmlWithEmojis(value);
      }
    }
  }, [value]);

  // 当placeholder改变时更新（实际上现在由CSS处理，但为了保险保留此逻辑）
  useEffect(() => {
    // 强制同步一次
  }, [placeholder]);

  // 处理焦点事件
  const handleFocus = (e) => {
    if (props.onFocus) props.onFocus(e);
    // 确保元素获得焦点状态
    if (contentEditableRef.current) {
        contentEditableRef.current.focus();
    }
  };

  const handleBlur = (e) => {
    if (props.onBlur) props.onBlur(e);
  };

  const { className: passedClassName, style: styleProp, ...otherProps } = props;
  const showPlaceholder = !value || value.trim() === '';

  // 样式微调
  const containerStyle = {
    ...styleProp,
    wordWrap: 'break-word', 
    whiteSpace: 'pre-wrap', 
    display: 'block', 
    fontFamily: 'inherit', 
    fontSize: 'inherit', 
    fontWeight: 'inherit', 
    minHeight: '24px', 
    lineHeight: '1.5',
    position: 'relative'
  };

  return (
    <>
      <style>{`
        .rich-text-input-container {
          position: relative;
        }
        .rich-text-input-container::before {
          content: attr(data-placeholder);
          color: #9ca3af;
          opacity: 0.6;
          position: absolute;
          /* 这里的坐标需配合内边距 px-3.5 (14px) 和 py-2 (8px) */
          left: 14px;
          top: 8px;
          pointer-events: none;
          display: none;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          width: calc(100% - 28px);
          z-index: 1;
        }
        .rich-text-input-container.show-placeholder::before {
          display: block;
        }
      `}</style>
      <div
        ref={contentEditableRef}
        contentEditable
        onInput={handleInput}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        className={cn(
            "rich-text-input-container",
            showPlaceholder && "show-placeholder",
            passedClassName
        )}
        data-placeholder={placeholder}
        suppressContentEditableWarning={true}
        style={containerStyle}
        {...otherProps}
      />
    </>
  );
});

RichTextInput.displayName = 'RichTextInput';

export default RichTextInput;